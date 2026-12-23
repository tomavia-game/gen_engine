import { Flag, VEHICLE, WRECK_CLASS_OF, damageStage, type DamageStage, type EntityView } from "@gen/spec";

export type VehStage = DamageStage;

export function vehicleStage(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehStage {
  if (e.anim === "dead" && !(e.flags & Flag.Wrecking)) return "wreck";
  return damageStage(e);
}

export const burns = (kind: string): boolean => kind !== "mount";
export const stageOf = (kind: string, e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehStage => (burns(kind) ? vehicleStage(e) : "intact");
export const mountDown = (kind: string, e: Pick<EntityView, "flags" | "anim">): boolean =>
  !burns(kind) && (e.anim === "dead" || (e.flags & (Flag.Wrecking | Flag.Wrecked)) !== 0);

const DENTED = VEHICLE.stage.dented, SMOKING = VEHICLE.stage.smoking;

export function stageDepth(stage: VehStage, hpFrac: number): number {
  const c = (v: number) => Math.max(0, Math.min(1, v));
  if (stage === "dented") return c((DENTED - hpFrac) / (DENTED - SMOKING));
  if (stage === "smoking") return c((SMOKING - hpFrac) / SMOKING);
  return 0;
}

export const SMOKE_LIGHT = 0xb4b2ae;
export const SMOKE_DARK = 0x2e2b2a;
export const FULL_FX_VEHICLES = 4;

function mixc(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function smokeTint(hpFrac: number): number {
  const t = Math.max(0, Math.min(1, (DENTED - hpFrac) / (DENTED - SMOKING)));
  return mixc(SMOKE_LIGHT, SMOKE_DARK, t);
}

export const WRECK_SMOKE_S = 20;

export interface StageFx {
  smoke: number;
  smokeColor: number;
  smokeSize: number;
  smokeRise: number;
  smokeLife: number;
  smokeAlpha: number;
  flames: number;
  flameSize: number;
  sparks: number;
  light: number;
  soot: number;
  charred: boolean;
  crumpled: boolean;
  lamps: boolean;
  scorch: number;
}

const NONE: StageFx = { smoke: 0, smokeColor: 0, smokeSize: 0, smokeRise: 0, smokeLife: 0, smokeAlpha: 0, flames: 0, flameSize: 0, sparks: 0, light: 0, soot: 0, charred: false, crumpled: false, lamps: true, scorch: 0 };

export function stageFx(stage: VehStage, depth: number, age: number, quality: "low" | "high", hpFrac = 1): StageFx {
  const q = quality === "low" ? 0.5 : 1;
  const qWarn = quality === "low" ? 0.8 : 1;
  switch (stage) {
    case "intact":
      return NONE;
    case "dented":
      return { ...NONE, soot: 0.3 + depth * 0.15, smoke: (8 + depth * 5) * qWarn, smokeColor: smokeTint(hpFrac), smokeSize: 0.7 + depth * 0.35, smokeRise: 0.9, smokeLife: 1.8 + depth * 0.4, smokeAlpha: 0.75 + depth * 0.15 };
    case "smoking":
      return { ...NONE, soot: 0.6 + depth * 0.15, smoke: (12 + depth * 5) * qWarn, smokeColor: SMOKE_DARK, smokeSize: 1.05 + depth * 0.25, smokeRise: 1.2, smokeLife: 2.2, smokeAlpha: 0.85, flames: (2 + depth * 2) * q, flameSize: 0.22 + depth * 0.06, sparks: 1.2 * q, scorch: 0 };
    case "burning":
      return { ...NONE, smoke: 20 * q, smokeColor: SMOKE_DARK, smokeSize: 1.2, smokeRise: 1.5, smokeLife: 2.8, smokeAlpha: 1, flames: 45 * q, flameSize: 1.5, sparks: 1.6 * q, light: 6.5, charred: true, lamps: false, scorch: 0.6 };
    case "wreck": {
      const left = Math.max(0, 1 - age / WRECK_SMOKE_S);
      const embers = Math.max(0, 1 - age / 4);
      const sm = smoulder(age);
      const smoke = Math.max(6 * left * q, sm.wisp);
      const wisp = sm.wisp > 0 && smoke === sm.wisp;
      return {
        ...NONE, smoke, smokeColor: wisp ? SMOULDER.wispColor : 0x4a4644, smokeSize: wisp ? SMOULDER.wispSize : 0.8 + 0.4 * left, smokeRise: 1.4, smokeLife: 2.2,
        smokeAlpha: wisp ? SMOULDER.wispAlpha : 0.35 + 0.3 * left,
        flames: Math.max(8 * embers * q, sm.embers), flameSize: embers > 0 ? 0.45 : SMOULDER.emberSize, light: embers > 0 ? 4 * embers : 0, charred: true, crumpled: true, lamps: false, scorch: 0.75,
      };
    }
  }
}

export const SMOULDER = {
  s: 120,
  wisp0: 2.2,
  wisp1: 0.8,
  wispColor: 0x8a8682,
  wispSize: 0.55,
  wispAlpha: 0.4,
  embers0: 3,
  emberSize: 0.18,
  emberFlames: 2,
  emberH: 0.24,
  glow: 0.16,
} as const;

export function smoulder(age: number): { wisp: number; embers: number; flames: number; glow: number } {
  if (age < 4 || age >= SMOULDER.s) return { wisp: 0, embers: 0, flames: 0, glow: 0 };
  const u = (age - 4) / (SMOULDER.s - 4);
  const fin = Math.min(1, age - 4);
  const k = fin * (1 - u);
  return {
    wisp: (SMOULDER.wisp0 + (SMOULDER.wisp1 - SMOULDER.wisp0) * u) * fin,
    embers: SMOULDER.embers0 * k,
    flames: k > 0.35 ? SMOULDER.emberFlames : k > 0 ? 1 : 0,
    glow: SMOULDER.glow * k,
  };
}

export const NIGHT_READ = {
  smokeFloor: 0x9aa0ac,
  smokeLift: 0.5,
  fireLit: 0xd07a40,
  fireShare: 0.35,
  huskLift: 5,
  huskLiftDerived: 6.5,
} as const;

export function nightSmoke(color: number, night: number, fire: boolean): number {
  const n = Math.max(0, Math.min(1, night));
  if (n <= 0) return color;
  const lifted = mixc(color, NIGHT_READ.smokeFloor, NIGHT_READ.smokeLift * n);
  const out = fire ? mixc(lifted, NIGHT_READ.fireLit, NIGHT_READ.fireShare * n) : lifted;
  const ch = (s: number) => Math.max((color >> s) & 255, (out >> s) & 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function huskTint(night: number, age = 4, lift: number = NIGHT_READ.huskLift): number {
  return 1 + (lift - 1) * Math.max(0, Math.min(1, night)) * Math.max(0, Math.min(1, age / 4));
}

export const HUSK_RIM = { floor: 0.25, from: 0.6, full: 0.32, gain: 0.75, base: 0.45, toward: 0.04, warm: [1.45, 1.08, 0.66] } as const;

export function groundLight(night: number, lamp: number): number {
  const n = Math.max(0, Math.min(1, night)), l = Math.max(0, Math.min(1, lamp));
  return 1 - n + n * (HUSK_RIM.floor + (1 - HUSK_RIM.floor) * l);
}

export function rimStrength(ground: number): number {
  return Math.max(0, Math.min(1, (HUSK_RIM.from - ground) / (HUSK_RIM.from - HUSK_RIM.full)));
}

export function rimTint(strength: number): number {
  return HUSK_RIM.base + (HUSK_RIM.gain - HUSK_RIM.base) * Math.max(0, Math.min(1, strength));
}

export function lampLight(lamps: Iterable<{ readonly lamps: readonly { x: number; y: number; r: number }[] }>, x: number, y: number, on: number): number {
  if (on <= 0) return 0;
  let best = 0;
  for (const c of lamps)
    for (const l of c.lamps) {
      const R = l.r * 1.25;
      const dx = l.x - x, dy = l.y - y;
      if (dx * dx + dy * dy >= R * R) continue;
      best = Math.max(best, 1 - Math.sqrt(dx * dx + dy * dy) / R);
    }
  return Math.min(1, best * on);
}

export interface DebrisBit {
  along: number;
  across: number;
  size: number;
  u: number;
  v: number;
  du: number;
  dv: number;
  flip: boolean;
}

export const WRECK_DEBRIS = { pieces: 6, min: 0.22, max: 0.4, inner: 0.62, outer: 0.95, ash: 2 } as const;

export function debrisLayout(id: number, len: number, wid: number): DebrisBit[] {
  const out: DebrisBit[] = [];
  const R = Math.max(len, wid) * 0.6;
  const n = WRECK_DEBRIS.pieces;
  for (let i = 0; i < n; i++) {
    const a = ((i + h01(id * 97 + i * 13) * 0.7) / n) * Math.PI * 2;
    const rr = R * (WRECK_DEBRIS.inner + (WRECK_DEBRIS.outer - WRECK_DEBRIS.inner) * h01(id * 61 + i * 7));
    let along = Math.cos(a) * Math.max(rr, len * 0.56 + 0.1), across = Math.sin(a) * Math.max(rr * 0.8, wid * 0.62 + 0.1);
    along = Math.max(-R, Math.min(R, along));
    across = Math.max(-R, Math.min(R, across));
    if (Math.abs(along) <= len / 2 && Math.abs(across) <= wid / 2) across = (across < 0 ? -1 : 1) * Math.min(R, wid / 2 + 0.12);
    const size = WRECK_DEBRIS.min + (WRECK_DEBRIS.max - WRECK_DEBRIS.min) * h01(id * 29 + i * 3);
    const u = 0.22 + 0.42 * h01(id * 41 + i * 17), v = 0.44 + 0.18 * h01(id * 43 + i * 19);
    out.push({ along, across, size, u, v, du: 0.12 + 0.08 * h01(id * 47 + i), dv: 0.1 + 0.06 * h01(id * 53 + i), flip: h01(id * 59 + i) > 0.5 });
  }
  return out;
}

export const bakeAhead = (kind: string, stage: VehStage): boolean => burns(kind) && (stage === "smoking" || stage === "burning" || stage === "wreck");

export interface BurntHeld {
  epoch: number;
  ver: number;
  wait: boolean;
  check: number;
}

export function burntHold(h: BurntHeld, epoch: number, version: number): "keep" | "again" | "drop" {
  if (h.epoch !== epoch) return "drop";
  if (h.wait) return h.ver === version ? "keep" : "again";
  return h.check > 0 ? "keep" : "again";
}

export type WreckSource =
  | "own"
  | "class"
  | "derived"
  | "single"
  | "model";

export type SlotLayout = "dir" | "single" | null;

export function wreckArt(ref: string, kind: string, ownDir: boolean, probe: (key: string) => SlotLayout, ownSingle = false): { source: WreckSource; key?: string } {
  const own = `vehicle:${ref}#wreck`;
  if (probe(own) === "dir") return { source: "own", key: own };
  const cls = WRECK_CLASS_OF[kind];
  if (cls) {
    for (const c of cls.cls === cls.legacy ? [cls.cls] : [cls.cls, cls.legacy]) {
      const key = `vehicle:_wreck_${c}`;
      if (probe(key) === "dir") return { source: "class", key };
    }
  }
  if (ownDir) return { source: "derived" };
  if (!ownSingle) return { source: "model" };
  if (probe(own) === "single") return { source: "single", key: own };
  if (cls) {
    const key = `vehicle:_wreck_${cls.legacy}`;
    if (probe(key) === "single") return { source: "single", key };
  }
  return { source: "model" };
}

export function emitOnTime(acc: number, rate: number, dt: number): { n: number; acc: number } {
  if (rate <= 0) return { n: 0, acc: 0 };
  const a = acc + rate * dt;
  const n = Math.min(32, Math.floor(a));
  return { n, acc: a - Math.floor(a) };
}

export function fullFxSet(cands: readonly { id: number; d: number }[], cap = FULL_FX_VEHICLES): Set<number> {
  return new Set([...cands].sort((a, b) => a.d - b.d || a.id - b.id).slice(0, cap).map((c) => c.id));
}

export const FIRE_ART = {
  fps: 12,
  smokeValue: 0.7,
  wobble: 0.09,
  burning: 1.55,
  smoking: 0.42,
  wreck: 0.75,
} as const;

export function flameCount(len: number, quality: "low" | "high"): number {
  const n = Math.max(3, Math.min(6, Math.round(1 + len * 1.4)));
  return quality === "low" ? Math.max(2, n - 1) : n;
}

export interface FlameSlot {
  along: number;
  side: number;
  h: number;
  phase: number;
}

function h01(n: number): number {
  let x = (n * 0x9e3779b1) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function flamePlan(stage: VehStage, depth: number, age: number, len: number, quality: "low" | "high", seed: number): FlameSlot[] {
  const out: FlameSlot[] = [];
  if (stage === "smoking") {
    out.push({ along: 0.3, side: 0, h: FIRE_ART.smoking * (0.8 + 0.4 * depth), phase: h01(seed) });
    return out;
  }
  let n = 0, h = 0;
  if (stage === "burning") (n = flameCount(len, quality)), (h = FIRE_ART.burning);
  else if (stage === "wreck") {
    const embers = Math.max(0, 1 - age / 4);
    if (embers <= 0) {
      const n2 = smoulder(age).flames;
      for (let i = 0; i < n2; i++) out.push({ along: i ? 0.22 : -0.15, side: i ? -0.12 : 0.1, h: SMOULDER.emberH * (0.85 + 0.3 * h01(seed * 13 + i)), phase: h01(seed * 17 + i) });
      return out;
    }
    n = Math.max(embers > 0.25 ? 2 : 1, Math.round(flameCount(len, quality) * 0.6 * embers + 0.4));
    h = FIRE_ART.wreck * (0.5 + 0.5 * embers);
  } else return out;
  for (let i = 0; i < n; i++) {
    const r = h01(seed * 31 + i);
    const along = n === 1 ? 0 : -0.38 + (0.76 * i) / (n - 1) + (r - 0.5) * 0.08;
    const mid = 1 - Math.abs(along) * 0.6;
    out.push({ along, side: (i % 2 ? 0.18 : -0.18) * (0.6 + r * 0.6), h: h * mid * (0.85 + 0.3 * h01(seed * 7 + i)), phase: r });
  }
  return out;
}

export function farFlames(slots: readonly FlameSlot[]): FlameSlot[] {
  if (slots.length <= 1) return [...slots];
  const keep = new Set([...slots.keys()].sort((a, b) => slots[b]!.h - slots[a]!.h || a - b).slice(0, Math.ceil(slots.length / 2)));
  return slots.filter((_, i) => keep.has(i));
}

export function insideFlames(slots: readonly FlameSlot[]): FlameSlot[] {
  let ahead = slots.filter((f) => f.along > 0.05);
  if (!ahead.length && slots.length) ahead = [slots.reduce((a, b) => (b.along > a.along ? b : a))];
  return ahead.map((f) => ({ ...f, along: Math.max(f.along, INSIDE_FX.bonnet), h: f.h * INSIDE_FX.height }));
}

export const INSIDE_FX = { flames: 0.35, glow: 0.4, bonnet: 0.42, height: 0.65 } as const;

export function loopFrame(n: number, t: number, phase: number, fps: number = FIRE_ART.fps): number {
  if (n <= 0) return 0;
  const k = Math.floor(t * fps + phase * n);
  return ((k % n) + n) % n;
}

export function seqFrame(n: number, age: number, life: number): number {
  if (n <= 0 || life <= 0) return 0;
  return Math.max(0, Math.min(n - 1, Math.floor((age / life) * n)));
}

export function flameWobble(t: number, phase: number): number {
  return 1 + FIRE_ART.wobble * Math.sin(t * 7.3 + phase * 6.283) * Math.sin(t * 2.9 + phase * 3.1);
}

export function smokeArtTint(color: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((color >> s) & 255) / FIRE_ART.smokeValue));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

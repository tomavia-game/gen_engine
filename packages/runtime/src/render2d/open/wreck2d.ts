import { WRECK_CLASS_OF, type EntityView } from "@gen/spec";
import { stageDepth, stageFx, stageOf, type StageFx, type VehStage } from "../../render3d/open/wreckPlan";

export { burns, emitOnTime, fullFxSet, mountDown, smokeTint, stageDepth, stageFx, stageOf, vehicleStage, FULL_FX_VEHICLES, SMOKE_DARK, SMOKE_LIGHT, WRECK_SMOKE_S } from "../../render3d/open/wreckPlan";
export type { StageFx, VehStage } from "../../render3d/open/wreckPlan";

export type Wreck2Source =
  | "own"
  | "class"
  | "derived"
  | "single"
  | "drawn";

export type TopLayout = "top" | "single" | null;

export function wreckArt2d(ref: string, kind: string, ownTop: boolean, probe: (key: string) => TopLayout, ownSingle = false): { source: Wreck2Source; key?: string } {
  const own = `vehicle:${ref}#wreck`;
  if (probe(own) === "top") return { source: "own", key: own };
  const cls = WRECK_CLASS_OF[kind];
  const names = cls ? (cls.cls === cls.legacy ? [cls.cls] : [cls.cls, cls.legacy]) : [];
  for (const c of names) {
    const key = `vehicle:_wreck_${c}`;
    if (probe(key) === "top") return { source: "class", key };
  }
  if (ownTop) return { source: "derived" };
  if (!ownSingle) return { source: "drawn" };
  if (probe(own) === "single") return { source: "single", key: own };
  for (const c of names) {
    const key = `vehicle:_wreck_${c}`;
    if (probe(key) === "single") return { source: "single", key };
  }
  return { source: "drawn" };
}

export type BodyMode = "paint" | "charred" | "wreck";

export function bodyMode(stage: VehStage): BodyMode {
  return stage === "wreck" ? "wreck" : stage === "burning" ? "charred" : "paint";
}

export const WRECK_SHRINK = 0.92;

export function bodyTint(stage: VehStage, depth: number, baked: boolean): number {
  if (stage === "burning" || stage === "wreck") return baked ? 0xffffff : 0x4a3c36;
  if (stage === "smoking") return 0xb4aea6;
  if (stage === "dented") return depth > 0.5 ? 0xd4d0ca : 0xe4e0da;
  return 0xffffff;
}

export interface VehLook {
  stage: VehStage;
  mode: BodyMode;
  fx: StageFx;
  tint: number;
}

export function vehLook(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">, wreckAge: number, quality: "low" | "high", baked = true, kind = "car"): VehLook {
  const stage = stageOf(kind, e);
  const frac = e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1;
  const depth = stageDepth(stage, frac);
  return { stage, mode: bodyMode(stage), fx: stageFx(stage, depth, wreckAge, quality, frac), tint: bodyTint(stage, depth, baked) };
}

export const GONE_FADE_S = 1;

export const BLAST2D = {
  flash: 0.6,
  flashDecay: 45,
  fireballPuffs: 14,
  fireballLife: 0.75,
  ringTo: 1.5,
  ringLife: 0.45,
  sparks: 30,
  debrisMin: 6,
  debrisMax: 10,
  debrisFly: 0.9,
  debrisRest: 8,
  debrisFade: 1.2,
  smokePuffs: 16,
  smokeFor: 1.4,
  lightR: 4,
  lightLife: 0.7,
  shake: 0.6,
  flipHold: [40, 50, 60, 70, 75, 80, 90, 95] as readonly number[],
  flipSize: 2.2,
  scorch: 0.7,
} as const;

export function debrisCount(r: number): number {
  return BLAST2D.debrisMin + Math.min(BLAST2D.debrisMax - BLAST2D.debrisMin, Math.floor(r * (BLAST2D.debrisMax - BLAST2D.debrisMin + 1)));
}

export function debrisAt(vx: number, vy: number, up: number, t: number): [number, number, number] {
  const T = BLAST2D.debrisFly;
  const k = Math.min(t, T) / T;
  const s = T * (1 - (1 - k) * (1 - k)) * 0.5;
  const first = 0.62;
  let hop = 0;
  if (k < first) {
    const u = k / first;
    hop = up * 4 * u * (1 - u);
  } else if (k < 1) {
    const u = (k - first) / (1 - first);
    hop = up * 0.3 * 4 * u * (1 - u);
  }
  return [vx * s, vy * s, hop];
}

export function debrisAlpha(t: number): number {
  const end = BLAST2D.debrisFly + BLAST2D.debrisRest;
  if (t <= end) return 1;
  return Math.max(0, 1 - (t - end) / BLAST2D.debrisFade);
}

export function flipFrame(holdMs: readonly number[], ms: number): number {
  let t = 0;
  for (let i = 0; i < holdMs.length; i++) {
    t += holdMs[i]!;
    if (ms < t) return i;
  }
  return -1;
}

export const MIN_FLIP = 4;

export function crashFx(speed: number): { sparks: number; sparkSpeed: number; dust: number; spread: number; shake: number } {
  const k = Math.max(0, Math.min(1, speed / 20));
  return { sparks: 4 + Math.round(k * 12), sparkSpeed: 4 + k * 6, dust: 3 + Math.round(k * 7), spread: 0.6 + k, shake: k > 0.35 ? k * 1.6 : 0 };
}

export function rearWheels(x: number, y: number, dir: number, len: number, wid: number): [number, number, number, number] {
  const fx = Math.cos(dir), fy = Math.sin(dir);
  const bx = x - fx * len * 0.32, by = y - fy * len * 0.32;
  const s = wid * 0.36;
  return [bx - fy * s, by + fx * s, bx + fy * s, by - fx * s];
}

export const DECALS = {
  scorch: { cap: { high: 24, low: 12 }, hold: 60, fade: 20 },
  skid: { cap: { high: 48, low: 24 }, hold: 8, fade: 6 },
} as const;

export interface DecalSlot {
  on: boolean;
  x: number;
  y: number;
  len: number;
  wid: number;
  rot: number;
  frame: number;
  age: number;
  strength: number;
}

export class DecalPool {
  readonly slots: DecalSlot[] = [];
  private placed = 0;

  constructor(readonly cap: number, readonly hold: number, readonly fade: number) {}

  place(x: number, y: number, len: number, wid: number, rot: number, frame: number, strength = 1): number {
    let i = this.slots.findIndex((s) => !s.on);
    if (i < 0 && this.slots.length < this.cap) {
      this.slots.push({ on: false, x: 0, y: 0, len: 0, wid: 0, rot: 0, frame: 0, age: 0, strength: 1 });
      i = this.slots.length - 1;
    }
    if (i < 0) {
      i = 0;
      for (let k = 1; k < this.slots.length; k++) if (this.slots[k]!.age > this.slots[i]!.age) i = k;
    }
    const s = this.slots[i]!;
    s.on = true;
    s.x = x;
    s.y = y;
    s.len = len;
    s.wid = wid;
    s.rot = rot;
    s.frame = frame;
    s.age = 0;
    s.strength = strength;
    this.placed++;
    return i;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.on) continue;
      s.age += dt;
      if (s.age >= this.hold + this.fade) s.on = false;
    }
  }

  alpha(i: number): number {
    const s = this.slots[i];
    if (!s?.on) return 0;
    const k = s.age <= this.hold ? 1 : Math.max(0, 1 - (s.age - this.hold) / this.fade);
    return k * s.strength;
  }

  get live(): number {
    let n = 0;
    for (const s of this.slots) if (s.on) n++;
    return n;
  }

  get total(): number {
    return this.placed;
  }

  clear(): void {
    for (const s of this.slots) s.on = false;
  }
}

export class BlastClaims {
  private recent: { id: number; x: number; y: number; t: number }[] = [];

  claimed(x: number, y: number, id?: number): boolean {
    return this.recent.some((r) => (id !== undefined && r.id === id) || (r.x - x) ** 2 + (r.y - y) ** 2 < 1);
  }

  remember(x: number, y: number, id = -1): void {
    this.recent.push({ id, x, y, t: 0.5 });
  }

  update(dt: number): void {
    for (let i = this.recent.length - 1; i >= 0; i--) if ((this.recent[i]!.t -= dt) <= 0) this.recent.splice(i, 1);
  }
}

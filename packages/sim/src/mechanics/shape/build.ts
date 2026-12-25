import { BUILD_COST, BUILD_TUNING, COST_PAYS_MORE, HOLD, holdOf, type BuildKind, type HoldShape } from "@gen/spec";
import { Team, setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import { damage } from "../../combat/damage";
import { spawnShot } from "../../combat/projectiles";
import { OBJECT_IMPLS } from "../../objects";
import { mechData } from "../systems";

export type Build = HoldShape["builds"][number];

export interface PadData {
  build: string;
  hp: number;
  entity: number;
}

export interface HoldData {
  reached?: boolean;
  round: number;
  state: "build" | "attack" | "done";
  left: number;
  heartHp: number;
  heartMax: number;
  pads: Record<string, PadData>;
  queue: { ref: string; at: number }[];
  alive: { id: number; ref: string; at: number }[];
  spawnT: number;
  started: boolean;
  told: boolean;
  fell?: boolean;
  menu: string;
}

const PAD = "build_pad";
const variantOf = (kind: BuildKind) => `build_${kind}`;

export const holdData = (g: Game): HoldData =>
  mechData(g, "hold", () => ({ round: 1, state: "build", left: 0, heartHp: 0, heartMax: 0, pads: {}, queue: [], alive: [], spawnT: 0, started: false, told: false, menu: "" }));

export const buildOf = (g: Game, id: string): Build | undefined => holdOf(g.spec)!.builds.find((b) => b.id === id);
export const costOf = (b: Build): number => BUILD_COST[b.cost as 1 | 2 | 3 | 4 | 5];
export const worth = (b: Build): number => 1 + (b.cost - 1) * COST_PAYS_MORE;
export const maxHpOf = (b: Build): number => Math.round(BUILD_TUNING[b.kind].hp * worth(b));

export function repairCost(b: Build, hp: number): number {
  const missing = 1 - hp / maxHpOf(b);
  return missing <= 0.02 ? 0 : Math.max(1, Math.ceil(costOf(b) * HOLD.repair * missing));
}

export function standing(g: Game): { pad: string; build: Build; e: Entity }[] {
  const out: { pad: string; build: Build; e: Entity }[] = [];
  for (const [pad, d] of Object.entries(holdData(g).pads)) {
    const e = d.build ? g.get(d.entity) : undefined;
    const build = d.build ? buildOf(g, d.build) : undefined;
    if (e && build) out.push({ pad, build, e });
  }
  return out;
}

export function placePad(g: Game, pad: { id: string; x: number; y: number }): void {
  const d = (holdData(g).pads[pad.id] ??= { build: "", hp: 0, entity: 0 });
  const old = g.get(d.entity);
  if (old) g.remove(old);
  const b = d.build ? buildOf(g, d.build) : undefined;
  const t = b ? BUILD_TUNING[b.kind] : { w: 1, h: g.side ? 0.3 : 1 };
  const e = g.newEntity("object", b ? b.id : pad.id, pad.x, pad.y, t.w, g.side ? t.h : t.w);
  e.variant = b ? variantOf(b.kind) : PAD;
  e.team = Team.Neutral;
  e.collide = false;
  e.uid = `hold:${pad.id}`;
  e.obj = { type: e.variant, gate: null, item: "", flag: "", text: "", name: b?.name ?? "", pad: pad.id, every: 0, always: true };
  e.light = b?.kind === "lamp" ? BUILD_TUNING.lamp.range : b?.kind === "lure" ? 3 : 0;
  if (b) {
    e.maxHp = maxHpOf(b);
    e.hp = d.hp;
  }
  setAnim(e, "on");
  d.entity = e.id;
}

const foes = (g: Game) => (g.d.state.entities as Entity[]).filter((e) => e.alive && !e.gone && e.kind === "enemy" && e.team === Team.Hostile && e.spawnT <= 0);
const cy = (g: Game, e: Entity) => (g.side ? e.y - e.h / 2 : e.y);
const gapTo = (g: Game, a: Entity, b: Entity) => Math.hypot(a.x - b.x, cy(g, a) - cy(g, b));

function shoot(g: Game, e: Entity, b: Build): boolean {
  const t = BUILD_TUNING.turret;
  const y = cy(g, e) - (g.side ? 0.3 : 0);
  let best: Entity | undefined;
  let bd = t.range;
  for (const x of foes(g)) {
    const d = gapTo(g, e, x);
    if (d < bd && g.grid.los(e.x, y, x.x, cy(g, x), 2 | 4 | 1)) (best = x), (bd = d);
  }
  if (!best) return false;
  const dir = Math.atan2(cy(g, best) - y, best.x - e.x);
  spawnShot(g, { owner: e.id, team: Team.Player, variant: "bolt", x: e.x, y, dir, speed: 14, range: t.range + 1.5, dmg: t.power * worth(b), element: "none", kb: 1 });
  e.dir = dir;
  e.facing = best.x >= e.x ? 1 : -1;
  return true;
}

function bite(g: Game, e: Entity, b: Build): boolean {
  let hit = false;
  for (const x of foes(g)) {
    if (gapTo(g, e, x) > BUILD_TUNING.trap.range || (x.mask && !x.gravity && g.side)) continue;
    damage(g, x, BUILD_TUNING.trap.power * worth(b), { source: e.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "status" });
    x.chillT = Math.max(x.chillT, 0.6);
    hit = true;
  }
  if (hit) hurtBuild(g, e, HOLD.trapWear);
  return hit;
}

function dazzle(g: Game, e: Entity): boolean {
  for (const x of foes(g)) if (gapTo(g, e, x) <= BUILD_TUNING.lamp.range) x.chillT = Math.max(x.chillT, 0.6);
  return true;
}

function mend(g: Game, e: Entity, b: Build): boolean {
  const n = BUILD_TUNING.mender.power * worth(b);
  const d = holdData(g);
  for (const s of standing(g)) if (gapTo(g, e, s.e) <= BUILD_TUNING.mender.range && s.e.hp < s.e.maxHp) s.e.hp = Math.min(s.e.maxHp, s.e.hp + n);
  const heart = heartOf(g);
  if (heart && gapTo(g, e, heart) <= BUILD_TUNING.mender.range) heart.hp = d.heartHp = Math.min(d.heartMax, d.heartHp + n / 2);
  return true;
}

export const heartOf = (g: Game): Entity | undefined => {
  const id = holdOf(g.spec)!.heart;
  return (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && e.ref === id && !e.gone);
};

const WORK: Partial<Record<BuildKind, (g: Game, e: Entity, b: Build) => boolean>> = { turret: shoot, trap: bite, lamp: dazzle, mender: mend };

export function runBuilds(g: Game): void {
  const d = holdData(g);
  for (const { pad, build, e } of standing(g)) {
    const work = WORK[build.kind];
    if (work && (e.obj!.every -= g.dt) <= 0 && work(g, e, build)) e.obj!.every = BUILD_TUNING[build.kind].every;
    if (d.pads[pad]) d.pads[pad]!.hp = e.hp;
  }
}

export function hurtBuild(g: Game, e: Entity, n: number): void {
  e.hp -= Math.max(1, Math.round(n));
  e.hurtT = 0;
  if (e.hp > 0) return;
  const pad = e.obj!.pad as string;
  const d = holdData(g).pads[pad];
  const b = d ? buildOf(g, d.build) : undefined;
  if (!d || !b) return;
  d.build = "";
  d.hp = 0;
  g.emit({ t: "shape", what: "razed", id: pad, text: `${b.name} was broken.` });
  const at = g.area.pads?.find((p) => p.id === pad);
  if (at) placePad(g, at);
}

let openMenu: (g: Game, pad: string) => void = () => {};
export const onPadUsed = (fn: typeof openMenu): void => void (openMenu = fn);

for (const kind of ["pad", ...Object.keys(BUILD_TUNING)]) {
  OBJECT_IMPLS[`build_${kind}`] = { init: () => {}, canUse: () => true, use: (g, e) => openMenu(g, e.obj!.pad as string) };
}

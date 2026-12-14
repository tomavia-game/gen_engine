/**
 * What the 2D fallback draws for the fleshed-out open-world systems (docs/FLESHOUT.md),
 * read from the sim state once per frame. Pure: the Pixi layer (layer.ts) draws the plan,
 * the presentation probes and unit tests read it.
 *
 * - Speech bubbles over entities with a `say` line (L1), nearest the player first.
 * - Badges: a green ring and chevron over companions and allies, a red cross over a downed
 *   companion (L1), a heart over a tamed animal (V1).
 * - Sight cones of watchers, warming from amber to red with their notice, and a "?" or "!"
 *   over a watcher that has noticed or spotted the player (M1); a marker over a tail target.
 * - The street event's beacon (L1).
 * - The fishing line from the player to the bobber, red on a bite (V1).
 * - Crops near the player by growth stage (V1), straight from `needs.crops`.
 *
 * The plan's arrays keep their objects between frames (`n` counts the live ones), so
 * planning allocates nothing in steady state.
 */
import { Flag, type EntityView, type SimState } from "@gen/spec";
import { liftOf } from "./look";

/** At most this many bubbles, badges and cones are drawn. */
export const MAX_BUBBLES = 6;
export const MAX_BADGES = 12;
export const MAX_CONES = 12;
/** Bubbles further than this from the player (tiles) are not drawn. */
export const BUBBLE_RANGE = 22;
/** A watcher's notice from which it shows "?" and "!". */
export const NOTICED = 0.5;
export const SPOTTED = 0.98;

export type BadgeKind = "ally" | "down" | "tame";

export interface Bubble { id: number; x: number; y: number; text: string }
export interface Badge { id: number; x: number; y: number; head: number; kind: BadgeKind }
export interface Cone { x: number; y: number; dir: number; range: number; cone: number; notice: number; head: number; alert: "" | "noticed" | "spotted" }

export interface FleshPlan {
  bubbles: Bubble[];
  nBubbles: number;
  badges: Badge[];
  nBadges: number;
  cones: Cone[];
  nCones: number;
  /** The street event in progress, or none. */
  beacon: { on: boolean; x: number; y: number };
  /** The tail target's marker: `warn` when too close or falling behind. */
  tail: { on: boolean; x: number; y: number; warn: boolean };
  /** The fishing line: rod tip to bobber. */
  line: { on: boolean; x0: number; y0: number; x1: number; y1: number; bite: boolean };
  /** Flat [x, y, stage, stages] per crop (the sim's own array, not copied). */
  crops: readonly number[];
}

export function emptyPlan(): FleshPlan {
  return {
    bubbles: [], nBubbles: 0, badges: [], nBadges: 0, cones: [], nCones: 0,
    beacon: { on: false, x: 0, y: 0 }, tail: { on: false, x: 0, y: 0, warn: false },
    line: { on: false, x0: 0, y0: 0, x1: 0, y1: 0, bite: false }, crops: [],
  };
}

/** Height (tiles) of the top of an entity's head over its feet, as the entity layer draws it. */
export function headOf(e: Pick<EntityView, "kind" | "scale" | "flags" | "z">): number {
  const body = e.kind === "creature" ? 1.0 : e.kind === "vehicle" ? 1.2 : 1.6;
  return body * (e.scale || 1) + liftOf(e.flags, e.z);
}

const at = <T>(arr: T[], i: number, make: () => T): T => arr[i] ?? (arr[i] = make());

/** Entities ordered by distance to the player, kept between frames. */
const talkers: EntityView[] = [];

/** `sky`: open sky between islands (assets/skyFloor.ts skyTest): the sim's water there is nothing to fish on, so no line. */
export function planFlesh(state: SimState, plan: FleshPlan, sky: ((x: number, y: number) => boolean) | null = null): FleshPlan {
  const o = state.open;
  const ents = state.entities;
  const me = ents.find((e) => e.id === state.player.entity);
  const px = me?.x ?? state.camera.x, py = me?.y ?? state.camera.y;

  // Bubbles.
  talkers.length = 0;
  for (const e of ents) {
    if (!e.say || e.flags & Flag.Hidden || e.anim === "hidden") continue;
    if (e.kind === "player" && e.flags & Flag.Driving) continue;
    if ((e.x - px) ** 2 + (e.y - py) ** 2 > BUBBLE_RANGE * BUBBLE_RANGE) continue;
    talkers.push(e);
  }
  if (talkers.length > 1) talkers.sort((a, b) => (a.x - px) ** 2 + (a.y - py) ** 2 - ((b.x - px) ** 2 + (b.y - py) ** 2));
  plan.nBubbles = Math.min(MAX_BUBBLES, talkers.length);
  for (let i = 0; i < plan.nBubbles; i++) {
    const e = talkers[i]!;
    const b = at(plan.bubbles, i, () => ({ id: 0, x: 0, y: 0, text: "" }));
    b.id = e.id;
    b.x = e.x;
    // Over the badge of a companion or a pet, under it for everyone else.
    b.y = e.y - headOf(e) - (e.flags & (Flag.Ally | Flag.Tame) ? 0.75 : 0.15);
    b.text = e.say!;
  }

  // Badges: companions (down or not), other allies, tamed animals.
  let n = 0;
  const comps = o?.companions ?? [];
  for (const e of ents) {
    if (n >= MAX_BADGES) break;
    if (e.id === state.player.entity || e.flags & Flag.Hidden || e.kind === "vehicle") continue;
    let kind: BadgeKind | null = null;
    const c = comps.length ? comps.find((x) => x.entity === e.id) : undefined;
    if (c) kind = c.state === "down" ? "down" : "ally";
    else if (e.flags & Flag.Tame) kind = "tame";
    else if (e.flags & Flag.Ally) kind = "ally";
    if (!kind) continue;
    const b = at(plan.badges, n++, () => ({ id: 0, x: 0, y: 0, head: 0, kind: "ally" as BadgeKind }));
    b.id = e.id;
    b.x = e.x;
    b.y = e.y;
    b.head = headOf(e);
    b.kind = kind;
  }
  plan.nBadges = n;

  // Sight cones and the tail target.
  const s = o?.stealth ?? null;
  const ws = s?.watchers ?? [];
  plan.nCones = Math.min(MAX_CONES, ws.length);
  for (let i = 0; i < plan.nCones; i++) {
    const w = ws[i]!;
    const c = at(plan.cones, i, () => ({ x: 0, y: 0, dir: 0, range: 0, cone: 0, notice: 0, head: 0, alert: "" as Cone["alert"] }));
    c.x = w.x;
    c.y = w.y;
    c.dir = w.dir;
    c.range = w.range;
    c.cone = w.cone;
    c.notice = Math.max(0, Math.min(1, w.notice));
    const we = ents.find((e) => e.id === w.entity);
    c.head = we ? headOf(we) : 1.6;
    c.alert = c.notice >= SPOTTED ? "spotted" : c.notice >= NOTICED ? "noticed" : "";
  }
  const te = s && s.tail !== undefined && s.target !== undefined ? ents.find((e) => e.id === s.target) : undefined;
  plan.tail.on = !!te;
  if (te) {
    plan.tail.x = te.x;
    plan.tail.y = te.y - headOf(te) - 0.35;
    plan.tail.warn = !!s!.tail;
  }

  // Street event.
  const ev = o?.event ?? null;
  plan.beacon.on = !!ev;
  if (ev) {
    plan.beacon.x = ev.x;
    plan.beacon.y = ev.y;
  }

  // Fishing line.
  const f = o?.needs?.fishing ?? null;
  plan.line.on = !!f && !!me && !sky?.(f.x, f.y);
  if (f && me && plan.line.on) {
    // The rod tip: a little up and toward the bobber from the player's hands.
    const dx = f.x - me.x, dy = f.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    plan.line.x0 = me.x + (dx / d) * 0.45;
    plan.line.y0 = me.y - 1.05 - liftOf(me.flags, me.z) + (dy / d) * 0.2;
    plan.line.x1 = f.x;
    plan.line.y1 = f.y;
    plan.line.bite = f.state === "bite";
  }

  plan.crops = o?.needs?.crops ?? [];
  return plan;
}

/** Points of a flat fan (apex at 0,0, centred on +x), in tiles, as [x0, y0, x1, y1, ...]. */
export function fanPoints(range: number, coneDeg: number, out: number[] = []): number[] {
  const a = (Math.min(359, Math.max(1, coneDeg)) * Math.PI) / 180;
  const steps = Math.max(4, Math.round(coneDeg / 10));
  out.length = 0;
  out.push(0, 0);
  for (let i = 0; i <= steps; i++) {
    const t = -a / 2 + (a * i) / steps;
    out.push(Math.cos(t) * range, Math.sin(t) * range);
  }
  return out;
}

/** Crop stalks for a growth stage: height in tiles, whether heads show, and whether it is ripe. */
export function cropLook(stage: number, stages: number): { h: number; heads: boolean; ripe: boolean } {
  const f = Math.max(0, Math.min(1, stage / Math.max(1, stages)));
  return { h: 0.15 + 0.6 * f, heads: f > 0.5, ripe: stage >= stages };
}

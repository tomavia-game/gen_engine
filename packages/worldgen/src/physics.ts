/**
 * A conservative model of a side-view jump, shared by the generators (to size
 * gaps and ledges) and the reachability checker (to prove them).
 *
 * The model scales the player's real envelope (`sideEnvelope`) to `scale`
 * (0.8 by default): 80% of the jump height and 80% of the run speed, with the
 * same timing. Double jump fires at the apex, dash fires at the top of the arc,
 * glide caps the fall speed. The real controller can always do at least this.
 */
import { SIDE, sideEnvelope, type Player, type SideEnvelope } from "@gen/spec";

export const SAFE = 0.8;

export interface Jumper {
  env: SideEnvelope;
  has: (a: string) => boolean;
  abilities: readonly string[];
  scale: number;
  /** Scaled numbers used by the arc. */
  H: number;
  v0: number;
  g: number;
  run: number;
  dash: number;
  /** Lazily computed arcs for every option, see `arcsOf`. */
  _arcs?: { o: ArcOpts; pts: { x: number; h: number }[] }[];
}

export function jumper(player: Pick<Player, "speed" | "jump">, abilities: readonly string[], scale = SAFE): Jumper {
  const env = sideEnvelope(player, abilities);
  const H = env.jumpHeight * scale;
  const ta = SIDE.jumpApexTime;
  return {
    env,
    abilities,
    has: (a) => abilities.includes(a),
    scale,
    H,
    v0: (2 * H) / ta,
    g: (2 * H) / (ta * ta),
    run: env.runSpeed * scale,
    dash: env.dashDistance * scale,
  };
}

export interface ArcOpts {
  /** Fraction of run speed held during the jump. */
  vx: number;
  double: boolean;
  dash: boolean;
  glide: boolean;
  /** Seconds after take-off before moving sideways (jump up, then steer onto a ledge). */
  delay: number;
  /** Fraction of full jump height when jump is released early (short hop). */
  cut?: number;
  /** Fire the dash this many seconds after take-off instead of at the apex (a low dash). */
  dashAt?: number;
}

/** Points along an arc as (dx, rise) pairs, sampled about every `step` tiles of travel, until `maxT` seconds. */
export function arc(j: Jumper, o: ArcOpts, maxT = 1.6, step = 0.2): { x: number; h: number }[] {
  const pts: { x: number; h: number }[] = [];
  const v = o.vx * j.run;
  const dt = Math.min(1 / 60, step / Math.max(1, v, j.v0));
  let t = 0, x = 0, h = 0, vy = j.v0 * Math.sqrt(o.cut ?? 1);
  let phase: "rise" | "rise2" | "dash" | "fall" = "rise";
  let dashLeft = o.dash && j.has("dash") ? j.dash : 0;
  let doubleLeft = o.double && j.has("double_jump");
  const fallG = j.g * SIDE.fallGravityMul;
  const glide = o.glide && j.has("glide") ? SIDE.glideFallSpeed / j.scale : Infinity;
  let lastX = -1, lastH = -1;
  while (t < maxT) {
    if (phase === "rise" && dashLeft > 0 && o.dashAt !== undefined && t >= o.dashAt) { phase = "dash"; vy = 0; }
    if (phase === "rise" || phase === "rise2") {
      vy -= j.g * dt;
      if (vy <= 0) {
        if (doubleLeft) { doubleLeft = false; vy = Math.sqrt(2 * j.g * j.H * SIDE.doubleJumpMul); phase = "rise2"; }
        else if (dashLeft > 0) { phase = "dash"; vy = 0; }
        else { phase = "fall"; vy = 0; }
      }
    } else if (phase === "dash") {
      const d = Math.min(dashLeft, (SIDE.dashSpeed * j.scale) * dt);
      dashLeft -= d;
      x += d;
      if (dashLeft <= 1e-6) phase = "fall";
    } else {
      vy -= fallG * dt;
      vy = Math.max(vy, -Math.min(SIDE.maxFallSpeed, glide));
    }
    if (phase !== "dash" && t >= o.delay) x += v * dt;
    h += vy * dt;
    t += dt;
    if (Math.abs(x - lastX) + Math.abs(h - lastH) >= step) {
      pts.push({ x, h });
      lastX = x; lastH = h;
    }
    if (h < -30) break;
  }
  return pts;
}

/** Every combination worth trying for a given ability set. */
export function arcOptions(j: Jumper): ArcOpts[] {
  const out: ArcOpts[] = [];
  const dbl = j.has("double_jump") ? [false, true] : [false];
  const dsh = j.has("dash") ? [false, true] : [false];
  const gl = j.has("glide") ? [false, true] : [false];
  for (const vx of [1, 0.85, 0.7, 0.55, 0.45, 0.35, 0.25, 0.15, 0])
    for (const d of dbl) for (const s of dsh) for (const g of gl) out.push({ vx, double: d, dash: s, glide: g, delay: 0 });
  // Rise first, then steer: how a player climbs onto a ledge right in front of them.
  for (const delay of [0.15, 0.3, 0.45])
    for (const vx of [1, 0.6, 0.35]) for (const d of dbl) out.push({ vx, double: d, dash: false, glide: false, delay });
  // Double jump to the top of the arc, then drift onto a ledge or through a doorway.
  if (j.has("double_jump")) for (const delay of [0.65, 0.8, 0.95]) for (const vx of [1, 0.6]) out.push({ vx, double: true, dash: false, glide: false, delay });
  // A low dash through a doorway.
  if (j.has("dash")) for (const dashAt of [0.06, 0.12, 0.2]) for (const vx of [1, 0.7]) out.push({ vx, double: false, dash: true, glide: false, delay: 0, dashAt });
  // Short hops under low ceilings.
  for (const cut of [0.8, 0.6, 0.45, 0.3]) for (const vx of [1, 0.8, 0.6, 0.4]) out.push({ vx, double: false, dash: false, glide: false, delay: 0, cut });
  return out;
}

/**
 * Ignoring obstacles: can the player get from a take-off point to a landing
 * point `dx` tiles away horizontally and `rise` tiles higher (negative = lower)?
 */
export function canJump(j: Jumper, dx: number, rise: number): boolean {
  dx = Math.abs(dx);
  for (const a of arcsOf(j)) if (reaches(a.pts, dx, rise)) return true;
  return false;
}

export function arcsOf(j: Jumper): { o: ArcOpts; pts: { x: number; h: number }[] }[] {
  if (!j._arcs) j._arcs = arcOptions(j).map((o) => ({ o, pts: arc(j, o) }));
  return j._arcs;
}

/** Index of the first arc point that is over the landing cell at or above the landing height, or -1. */
export function landingIndex(pts: { x: number; h: number }[], dx: number, rise: number): number {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    if (p.x > dx + 0.3) return -1;
    // Descending (or level) over the landing cell, high enough to land on it.
    if (p.x >= dx - 0.3 && p.h >= rise && (i === 0 || p.h <= pts[i - 1]!.h + 1e-9)) return i;
  }
  return -1;
}

/** The arc passes over the landing cell at or above the landing height while coming down. */
export function reaches(pts: { x: number; h: number }[], dx: number, rise: number): boolean {
  return landingIndex(pts, dx, rise) >= 0;
}

/** Largest required gap (centre to centre, whole tiles) at a given rise. */
export function maxGapAt(j: Jumper, rise: number): number {
  let best = 0;
  for (let d = 1; d <= 30; d++) if (canJump(j, d, rise)) best = d;
  return best;
}

/** Largest required climb (whole tiles) straight up a ledge with a short run-up of `dx`. */
export function maxRise(j: Jumper, dx = 1): number {
  let best = 0;
  for (let r = 1; r <= 20; r++) if (canJump(j, dx, r)) best = r;
  return best;
}

/** What the player could do at full envelope (no safety margin): used to prove a gate really needs its ability. */
export function fullJumper(player: Pick<Player, "speed" | "jump">, abilities: readonly string[]): Jumper {
  return jumper(player, abilities, 1.0);
}

/**
 * Motion as the player sees it (pure helpers, tested in smooth.test.ts; measured in the browser
 * by scripts/motion-check.mjs):
 *
 * - Interpolation between sim steps. A renderer draws a pose between the previous sim tick and
 *   the current one (`alpha`). It only sees the state after the last step of a frame, so when a
 *   frame ran two steps (a 50 Hz display, any dropped or late frame) the "previous" pose it kept
 *   is two ticks old; drawing from it at the frame's alpha showed nearly the same place twice and
 *   then jumped (a stutter of the whole picture, the camera included, since it follows the drawn
 *   pose). `prevPose` and `prevAngle` estimate the pose one tick back on the line from the last
 *   pose drawn from, so every frame advances by the time it covers.
 * - The camera's follow of a vehicle's heading (`followAngle`): critically damped, so it eases in
 *   and out of a turn with a short, steady lag and never overshoots or swings back.
 * - Directional sprite views with hysteresis (`dirView`): a vehicle seen near the boundary of two of
 *   its eight 45-degree views keeps the one it shows until it is clearly into the next, so a car
 *   held on the line does not flick between two views each frame.
 *
 * The numbers are in MOTION: rendering only, never read by the sim.
 */

export const MOTION = {
  /**
   * How far behind a steady turn the camera's heading sits, in seconds of the turn (the smooth
   * time of the critically damped follow): first person sits in the seat and turns with the car
   * almost at once; the chase camera trails a little so a turn reads; the overhead camera trails
   * more, as it always did. At the Heat Run sedan's 80 degrees a second this is about 5, 13 and 24
   * degrees.
   */
  follow: { first: 0.03, chase: 0.08, overhead: 0.15 },
  /**
   * The overhead camera uses the damped follow too (with `follow.overhead`). Off: in the round's blind judging
   * two of three judges preferred the old, looser trail from above, so the overhead view keeps it until a
   * second judging round with more captures says otherwise. Chase and first person always use the follow.
   */
  overheadFollow: false as boolean,
  /** Smooth time of the chase camera swinging round to look back while reversing (and forward again). */
  reverse: 0.45,
  /**
   * Fastest the vehicle cameras turn on their own, degrees per second: the follow never whips
   * round (a swing back from looking behind, a car spun by a crash) faster than this. Steering,
   * even with the handbrake, turns a car slower, so the follow of a turn is untouched.
   */
  maxCamTurn: 300,
  /** Below this speed (tiles per second) the overhead camera's follow fades out, so a parked car being shoved does not swing the view. */
  followSpeed: 3,
  /** Degrees past a boundary between two directional views before the view changes. */
  viewBand: 8,
  /** A drawn move longer than this many tiles in one sim tick is a teleport and snaps instead of sliding. */
  snapPerTick: 4,
  /**
   * Fastest a vehicle's drawn heading turns, degrees per second. The sim swings a car along a wall it
   * glances off by up to 30 degrees in one tick (easing out over the next three); drawn at once that
   * reads as the car being rotated in place. Steering, even with the handbrake, stays far below this
   * (about 80 to 200 degrees a second), so it never lags a turn the driver makes.
   */
  maxDrawnTurn: 540,
} as const;

/**
 * The drawn heading moved toward `target` by at most `maxStep` radians, the short way round; a
 * teleport (`snap`) or a first frame (`drawn` undefined) takes the target as it is.
 */
export function limitTurn(drawn: number | undefined, target: number, maxStep: number, snap = false): number {
  if (drawn === undefined || snap || !Number.isFinite(drawn)) return target;
  const d = wrapAngle(target - drawn);
  return Math.abs(d) <= maxStep ? target : drawn + Math.sign(d) * maxStep;
}

const TAU = Math.PI * 2;
/** Angle wrapped into -pi..pi. */
export const wrapAngle = (a: number): number => a - TAU * Math.floor((a + Math.PI) / TAU);

/** Sim ticks between the last tick a renderer drew from and the current one (at least 1). */
export const ticksSince = (last: number, tick: number): number => Math.max(1, tick - last);

/**
 * The pose one tick before the current one, for interpolating this frame: the last pose drawn
 * from when one step ran, else a point on the line from it toward the current pose.
 */
export const prevPose = (last: number, cur: number, ticks: number): number => cur - (cur - last) / Math.max(1, ticks);

/** `prevPose` for a heading, the short way round. */
export const prevAngle = (last: number, cur: number, ticks: number): number => cur - wrapAngle(cur - last) / Math.max(1, ticks);

/** True when a move of `dist` tiles over `ticks` steps is a teleport (spawn, respawn, area change). */
export const isJump = (dist: number, ticks: number, perTick: number = MOTION.snapPerTick): boolean => dist / Math.max(1, ticks) > perTick;

/** State of a critically damped angle follow: the value and its rate (radians per second). */
export interface Follow {
  v: number;
  rate: number;
}

/**
 * Move `f` toward `target` (radians, either way round) over `dt` seconds with smooth time `t`:
 * critically damped (the closed form of "SmoothDamp"), frame-rate independent, no overshoot of a
 * step and none after a turn ends. Returns the new value.
 */
export function followAngle(f: Follow, target: number, dt: number, t: number, maxRate = Infinity): number {
  if (dt <= 0) return f.v;
  if (t <= 1e-4) {
    f.rate = 0;
    return (f.v = f.v + wrapAngle(target - f.v));
  }
  const w = 2 / t;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const err = -wrapAngle(target - f.v);
  const tmp = (f.rate + w * err) * dt;
  f.rate = (f.rate - w * tmp) * e;
  const to = f.v - err;
  let out = to + (err + tmp) * e;
  // Never past the target in one step (a large dt against a short smooth time).
  if (to - f.v > 0 === out > to) {
    out = to;
    f.rate = 0;
  }
  // Never faster than maxRate (radians per second).
  if (Math.abs(out - f.v) > maxRate * dt) {
    out = f.v + Math.sign(out - f.v) * maxRate * dt;
    f.rate = Math.sign(f.rate) * Math.min(Math.abs(f.rate), maxRate);
  }
  f.v = out;
  return f.v;
}

/** A directional view: index 0..4 into `frames.dir` (toward the viewer .. away) and whether it is mirrored. */
export interface DirView {
  i: number;
  flip: boolean;
}

/**
 * The heading as the camera sees it, radians: 0 toward the viewer, positive turning to screen
 * right, +-pi away. Headings are sim radians (0 east, pi/2 south); `camYaw` is the rig's yaw.
 */
export function viewAngle(heading: number, camYaw: number): number {
  const fx = Math.sin(camYaw), fy = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), ry = Math.sin(camYaw);
  const hx = Math.cos(heading), hy = Math.sin(heading);
  return Math.atan2(hx * rx + hy * ry, -(hx * fx + hy * fy));
}

/** The view for an apparent angle: eight 45-degree sectors, three of them mirrored. */
export function sectorView(a: number): DirView {
  const sector = Math.round(Math.abs(a) / (Math.PI / 4));
  return { i: Math.min(4, sector), flip: a < 0 && sector > 0 && sector < 4 };
}

/** The signed centre angle of a view. */
export const viewCentre = (v: DirView): number => (v.flip ? -1 : 1) * v.i * (Math.PI / 4);

/**
 * The view for an apparent angle, keeping `prev` while the angle stays within half a sector plus
 * `band` of its centre (hysteresis), so a vehicle held near a boundary does not flick between two.
 */
export function dirView(a: number, prev: DirView | null | undefined, band: number = (MOTION.viewBand * Math.PI) / 180): DirView {
  const next = sectorView(a);
  if (!prev || (next.i === prev.i && next.flip === prev.flip)) return next;
  // Views 0 and 4 are the same either side (never mirrored); compare by the nearest centre.
  const off = Math.abs(wrapAngle(a - viewCentre(prev)));
  return off <= Math.PI / 8 + band ? prev : next;
}

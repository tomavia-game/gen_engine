/**
 * The open world's camera rig (F1, docs/FLESHOUT.md): three modes on one camera.
 *
 * - `overhead`: exactly the orbit camera of R1 (`OrbitCam`, which this extends): raised,
 *   pitched 50 degrees on foot and 40 driving, cutaway of buildings in the way.
 * - `chase`: behind the player's right shoulder, turned by mouse look, the right stick,
 *   a touch drag or Z and X, tilted within CAMERA.pitch.chaseMin..chaseMax; behind the
 *   vehicle when driving (it swings back behind the heading CAMERA.recentre seconds after
 *   the last look input). It never looks through a wall: the boom from the pivot to the
 *   camera stops CAMERA.wallGap short of the first building, block or rise in the way.
 * - `first`: at eye height (CAMERA.eye.foot) on foot, in the seat (CAMERA.eye.drive)
 *   driving, tilted within CAMERA.pitch.min..max.
 *
 * Driving, chase and first person keep the look as an offset from a follow of the vehicle's
 * drawn heading (critically damped, MOTION.follow: first person turns with the seat almost at
 * once, chase trails a little, neither swings past the heading when a turn ends); the offset is
 * what the player looked round by, and it eases back to zero CAMERA.recentre seconds after
 * the last look input. The chase camera swings round to look back while reversing
 * (MOTION.reverse); first person stays facing out of the windscreen.
 *
 * `yaw` keeps the orbit camera's convention in every mode (0 looks north, -y; increasing
 * turns clockwise on screen), so the input layer's camera-relative movement and the
 * minimap need nothing new. The look heading the sim reads is `lookHeading(yaw)`.
 * A change of mode, and getting in or out of a vehicle, blends position, rotation and
 * field of view over CAMERA.blend seconds (`snapRule`). The first frame, an area change and a
 * jump (a respawn, a teleport) start at the settled pose instead (#252), and a chase camera
 * starts at a heading whose boom is free (`startYaw`), never pressed against a wall with the
 * hero a sliver at the bottom edge. When a new game opens, chase and first person turn once to the
 * guide's first target when it is near (`faceYaw`; when: startFace.ts, #348).
 *
 * Pure pose math (`chasePose`, `firstPose`, `boom`) is exported for tests; the class only
 * smooths and applies it.
 */
import * as THREE from "three";
import { CAMERA, type CameraMode } from "@gen/spec";
import type { Bounds } from "../camera";
import { OrbitCam, yawFor } from "./orbitCam";
import { MOTION, followAngle, wrapAngle } from "./smooth";

/** The heading the sim reads (`InputFrame.look`, sim radians: 0 east, pi/2 south) for a camera yaw. */
export const lookHeading = (yaw: number): number => {
  const h = yaw - Math.PI / 2;
  return Math.atan2(Math.sin(h), Math.cos(h));
};

const DEG = Math.PI / 180;
/**
 * One look move larger than this (radians, yaw and pitch together) is a browser's pointer-lock
 * glitch, not a hand: Chrome and Firefox can report the cursor's jump to or from the window's
 * centre as one movement when the lock starts or ends. A real flick moves a few tenths of a
 * radian per tick at most (CAMERA.look.mouse is radians per pixel; this is about 375 pixels).
 */
export const LOOK_SPIKE = 0.9;
export const lookSpike = (dyaw: number, dpitch: number): boolean => Math.hypot(dyaw, dpitch) > LOOK_SPIKE;

/** Seconds over which the vehicle recentre eases in after the player stops looking. */
export const RECENTRE_EASE = 0.8;
/** Fastest the vehicle camera swings back, radians per second. */
export const RECENTRE_MAX = 2.2;

/**
 * How far the chase camera turns toward the vehicle's heading this frame: exponential with the
 * speed (a parked car does not pull the view), capped so a half-turn swings round smoothly, and
 * scaled by `ease` (0 to 1) as the recentre starts. Frame-rate independent. Pure, for tests.
 */
export function recentreStep(off: number, dt: number, speed: number, ease: number): number {
  if (dt <= 0 || !off) return 0;
  const k = Math.min(1, Math.abs(speed) / 3) * 2.4 * ease;
  const step = off * (1 - Math.exp(-dt * k));
  const cap = RECENTRE_MAX * ease * dt;
  return Math.max(-cap, Math.min(cap, step));
}

/** Default tilt when a mode starts or a vehicle camera recentres, radians (negative looks down). */
export const REST_PITCH: Record<"chase" | "first", number> = { chase: -0.2, first: -0.06 };
/** Field of view of the overhead camera: R1's orbit camera, unchanged. */
const OVERHEAD_FOV = 46;

/** Camera forward in three's axes (x, up, z = sim y) for a yaw and pitch. */
export function forward(yaw: number, pitch: number): [number, number, number] {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}

/** Pitch limits of a mode, radians. */
export function pitchLimits(mode: "chase" | "first"): [number, number] {
  const p = CAMERA.pitch;
  return mode === "chase" ? [p.chaseMin * DEG, p.chaseMax * DEG] : [p.min * DEG, p.max * DEG];
}

/**
 * How far the boom from `pivot` toward `want` can reach before something blocks it, as a
 * fraction 0..1 of its length: samples every quarter tile, stops CAMERA.wallGap short of
 * the first blocked one. `blocked(x, h, z)` is true inside a building or below the ground.
 */
export function boom(pivot: readonly [number, number, number], want: readonly [number, number, number], blocked: (x: number, h: number, z: number) => boolean): number {
  const dx = want[0] - pivot[0], dy = want[1] - pivot[1], dz = want[2] - pivot[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return 1;
  const steps = Math.max(2, Math.ceil(len / 0.25));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (blocked(pivot[0] + dx * t, pivot[1] + dy * t, pivot[2] + dz * t)) return Math.max(0, t - CAMERA.wallGap / len - 1 / steps);
  }
  return 1;
}

export interface PoseIn {
  /** Player (or vehicle) position in sim tiles and the height it stands at. */
  x: number;
  y: number;
  h: number;
  yaw: number;
  pitch: number;
  driving: boolean;
  /** Vehicle speed, tiles per second (pulls the chase camera back). */
  speed: number;
}

export interface Pose {
  pos: [number, number, number];
  /** The point the camera looks at. */
  at: [number, number, number];
  /** The camera's pivot (chase: over the shoulder) and the boom length before collision. */
  pivot: [number, number, number];
}

/** The chase camera before collision: over the right shoulder on foot, high behind the vehicle driving. */
export function chasePose(i: PoseIn): Pose {
  const c = CAMERA.chase;
  const back = i.driving ? c.backDrive + Math.min(4, Math.abs(i.speed) * 0.15) : c.back;
  const ph = i.driving ? c.upDrive * 0.55 : c.up * 0.75;
  const side = i.driving ? 0 : CAMERA.shoulder;
  const rx = Math.cos(i.yaw), rz = Math.sin(i.yaw);
  const pivot: [number, number, number] = [i.x + rx * side, i.h + ph, i.y + rz * side];
  const f = forward(i.yaw, i.pitch);
  const pos: [number, number, number] = [pivot[0] - f[0] * back, pivot[1] - f[1] * back, pivot[2] - f[2] * back];
  const at: [number, number, number] = [pivot[0] + f[0] * 8, pivot[1] + f[1] * 8, pivot[2] + f[2] * 8];
  return { pos, at, pivot };
}

/** First person: the eye, or the seat. */
export function firstPose(i: PoseIn): Pose {
  const eye = i.driving ? CAMERA.eye.drive : CAMERA.eye.foot;
  const pos: [number, number, number] = [i.x, i.h + eye, i.y];
  const f = forward(i.yaw, i.pitch);
  return { pos, at: [pos[0] + f[0] * 8, pos[1] + f[1] * 8, pos[2] + f[2] * 8], pivot: pos };
}

const ease = (t: number) => (t >= 1 ? 1 : t * t * (3 - 2 * t));

/** The shortest the chase boom gets, as a share of its length: the camera never sits inside the player. */
export const MIN_BOOM = 0.12;

/** A chase pose with its boom cut to `k` of its length (collision): the camera slides in toward the pivot. */
export function boomed(p: Pose, k: number): Pose {
  const kk = Math.max(MIN_BOOM, k);
  const pos: [number, number, number] = [p.pivot[0] + (p.pos[0] - p.pivot[0]) * kk, p.pivot[1] + (p.pos[1] - p.pivot[1]) * kk, p.pivot[2] + (p.pos[2] - p.pivot[2]) * kk];
  return { ...p, pos };
}

/**
 * #252: the chase camera's settled pose, the one it holds once nothing moves: `chasePose` with the
 * boom collision applied at once. The first frame and every snap start here, never from a default
 * or a spring at zero.
 */
export function settledChase(i: PoseIn, blocked: (x: number, h: number, z: number) => boolean): Pose & { boom: number } {
  const p = chasePose(i);
  const k = boom(p.pivot, p.pos, blocked);
  return { ...boomed(p, k), boom: k };
}

/**
 * Below this share of its length the chase boom is pressed against a wall: the camera sits over the
 * player's head looking past them and the hero is a sliver of hair at the bottom edge (#252). A
 * snap never starts there when another heading is free.
 */
export const FREE_BOOM = 0.9;

/**
 * #252: the heading a chase camera starts at after a snap. `cands` in order of preference (the one the
 * camera wants first); the first whose boom is free (`boomAt(yaw) >= FREE_BOOM`) wins, else the one
 * with the longest boom (the earliest on a tie). Pure.
 */
export function startYaw(cands: readonly number[], boomAt: (yaw: number) => number): number {
  let best = cands[0] ?? 0, bk = -1;
  for (const y of cands) {
    const k = boomAt(y);
    if (k >= FREE_BOOM) return y;
    if (k > bk + 1e-9) (bk = k), (best = y);
  }
  return best;
}

/** Headings to try from `yaw`, nearest first: itself, then each eighth of a turn either way, then behind. */
export function nearYaws(yaw: number): number[] {
  const out = [yaw];
  for (let k = 1; k < 4; k++) out.push(yaw + (k * Math.PI) / 4, yaw - (k * Math.PI) / 4);
  out.push(yaw + Math.PI);
  return out;
}

export const FACE_NEAR = 16;
const FACE_OFFS = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6];

export const yawTo = (from: { x: number; y: number }, to: { x: number; y: number }): number => Math.atan2(to.x - from.x, from.y - to.y);

export function faceYaw(now: number, i: Omit<PoseIn, "yaw" | "driving" | "speed">, target: { x: number; y: number; h: number }, mode: "chase" | "first", aspect: number, blocked: (x: number, h: number, z: number) => boolean): number | null {
  const far = Math.hypot(target.x - i.x, target.y - i.y);
  if (far < 0.3 || far > FACE_NEAR) return null;
  const eye: [number, number, number] = [target.x, target.h + HERO_H * 0.75, target.y];
  const shows = (yaw: number): boolean => {
    const input: PoseIn = { ...i, yaw, driving: false, speed: 0 };
    const p = mode === "chase" ? settledChase(input, blocked) : { ...firstPose(input), boom: 1 };
    if (p.boom < FREE_BOOM || boom(p.pos, eye, blocked) < 1) return false;
    const fov = CAMERA.fov[mode];
    const t = heroOnScreen(p, [target.x, target.h, target.y], fov, aspect);
    if (t.behind || t.feetX < 0.2 || t.feetX > 0.8 || t.headY < 0 || t.headY > 0.9) return false;
    if (mode === "first") return true;
    const me = heroOnScreen(p, [i.x, i.h, i.y], fov, aspect);
    const tile = 1 / (2 * CAMERA.chase.back * Math.tan((fov * DEG) / 2) * aspect);
    return Math.abs(t.feetX - me.feetX) > 0.8 * tile;
  };
  const to = yawTo(i, target);
  for (const yaw of mode === "chase" ? [now, ...FACE_OFFS.map((o) => to + o)] : [to]) if (shows(yaw)) return yaw;
  return null;
}

/** Dev switch (harness `chasesettle=0`): off starts the chase camera as before #252, for before shots. */
export const CHASE_SETTLE = { on: true };

/** A move of the followed point farther than this in one frame, beyond what its speed explains, is a teleport. */
export const JUMP_TILES = 4;

export interface CamFrame {
  /** The area on screen (an interior is another area). */
  area: string;
  x: number;
  y: number;
  mode: CameraMode;
  driving: boolean;
}

/**
 * #252: how the camera gets from last frame's state to this one's. Pure.
 * - `snap`: start at the settled pose at once: the first frame, an area change (a door, a load), or a
 *   jump farther than JUMP_TILES plus twice what `speed` (tiles per second) covers in `dt` (a
 *   respawn, a teleport, a loaded save in the same area);
 * - `blend`: the player switched the camera or got in or out of a vehicle: ease over CAMERA.blend from
 *   where the camera is to the settled pose of the new mode (and a chase camera that would start
 *   pressed against a wall turns to the nearest free heading first);
 * - `follow`: an ordinary frame.
 */
export function snapRule(prev: CamFrame | null, next: CamFrame, dt = 0, speed = 0): "snap" | "blend" | "follow" {
  if (!prev || prev.area !== next.area) return "snap";
  if (Math.hypot(next.x - prev.x, next.y - prev.y) > JUMP_TILES + 2 * Math.abs(speed) * Math.max(0, dt)) return "snap";
  if (prev.mode !== next.mode || prev.driving !== next.driving) return "blend";
  return "follow";
}

/** Height of the hero's card in tiles (measured in the shell's screenshots; rig.test.ts #29). */
export const HERO_H = 1.2;

/**
 * Where a pose puts the hero on screen (#252): the feet and the top of the head as shares of the view
 * from the top (0 top, 1 bottom) and the feet from the left, for a camera of `fov` degrees and `aspect`.
 * Pure: plain look-at projection, no renderer.
 */
export function heroOnScreen(p: Pose, feet: readonly [number, number, number], fov: number, aspect: number): { feetY: number; headY: number; feetX: number; behind: boolean } {
  const f = [p.at[0] - p.pos[0], p.at[1] - p.pos[1], p.at[2] - p.pos[2]];
  const fl = Math.hypot(f[0]!, f[1]!, f[2]!) || 1;
  const fz: [number, number, number] = [f[0]! / fl, f[1]! / fl, f[2]! / fl];
  // Right = forward x up (three's axes, y up); up = right x forward.
  let r: [number, number, number] = [-fz[2], 0, fz[0]];
  const rl = Math.hypot(r[0], r[2]) || 1;
  r = [r[0] / rl, 0, r[2] / rl];
  const u: [number, number, number] = [r[1] * fz[2] - r[2] * fz[1], r[2] * fz[0] - r[0] * fz[2], r[0] * fz[1] - r[1] * fz[0]];
  const t = Math.tan((fov * Math.PI) / 360);
  const proj = (q: readonly [number, number, number]) => {
    const d = [q[0] - p.pos[0], q[1] - p.pos[1], q[2] - p.pos[2]];
    const z = d[0]! * fz[0] + d[1]! * fz[1] + d[2]! * fz[2];
    const x = d[0]! * r[0] + d[1]! * r[1] + d[2]! * r[2];
    const y = d[0]! * u[0] + d[1]! * u[1] + d[2]! * u[2];
    return { sx: 0.5 + x / (z * t * aspect) / 2, sy: 0.5 - y / (z * t) / 2, behind: z <= 0 };
  };
  const a = proj(feet), b = proj([feet[0], feet[1] + HERO_H, feet[2]]);
  return { feetY: a.sy, headY: b.sy, feetX: a.sx, behind: a.behind || b.behind };
}

/**
 * D2: extra tilt while the player climbs or drops, radians (added to the look pitch for
 * the drawn view only, never to `InputFrame.look`): first person looks up the ladder on
 * the way up and down at the street on a drop; the chase camera tilts half as much. Zero
 * on level ground, on a zip line (mostly sideways) and when the player looked around
 * within the last second (`idle`).
 *
 * `rise` is the player's vertical speed in tiles per second, `run` the horizontal one.
 */
export function climbTilt(mode: "chase" | "first", rise: number, run: number, idle: number): number {
  if (idle < 1 || Math.abs(rise) < 0.6 || Math.abs(rise) < run * 0.5) return 0;
  const k = mode === "first" ? 1 : 0.5;
  return (rise > 0 ? 0.5 : -0.45) * k;
}

/**
 * D2: follow the player's height above the ground. First person follows it closely (the
 * eye rides the ladder), the chase camera a little softer; a jump of more than two tiles
 * at once (a teleport, a level change through a door) snaps.
 */
export function followLift(cur: number, want: number, dt: number, mode: "chase" | "first"): number {
  if (dt <= 0 || Math.abs(want - cur) > 6) return want;
  return cur + (want - cur) * (1 - Math.exp(-dt * (mode === "first" ? 25 : 9)));
}

export class CameraRig extends OrbitCam {
  mode: CameraMode = "overhead";
  /** Tilt in chase and first person, radians, positive up. */
  lookPitch = REST_PITCH.chase;
  /** True inside a building, a cave block or under the ground (chase collision); set by the open world. */
  blocked: (x: number, h: number, z: number) => boolean = () => false;
  /** Seconds left of a blend from the previous pose. */
  private blendT = 0;
  private from = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: OVERHEAD_FOV };
  private wasDriving = false;
  /** Smoothed chase boom fraction: pulls in at once, lets out gently. */
  private boomK = 1;
  /** Held look rates, radians per second (stick, keys). */
  private rateYaw = 0;
  private ratePitch = 0;
  /** Seconds since the last look input, for the vehicle camera's recentring. */
  private idle = 99;
  private px = 0;
  private py = 0;
  private ph = 0;
  /** Smoothed ground under the player and the smoothed lift above it (roof, ladder, jump). */
  private pg = 0;
  private liftS = 0;
  private liftPrev = 0;
  /** Extra tilt while climbing (climbTilt), smoothed. */
  private tiltS = 0;
  private bob = 0;
  private walk = 0;
  private fovNow = OVERHEAD_FOV;
  private aspectRig = 16 / 9;
  /** The player's distance from the camera this frame (0 in first person). */
  get boomLength(): number {
    return this.mode === "first" ? 0 : this.dist;
  }

  /** Switch modes; the camera blends from where it is now. */
  setMode(mode: CameraMode): void {
    if (mode === this.mode) return;
    this.capture();
    // The look offset carries over; the follow restarts from the heading the camera faces.
    this.follow.rate = 0;
    if (this.mode === "overhead" && mode !== "overhead") this.lookPitch = REST_PITCH[mode];
    else if (mode !== "overhead") this.lookPitch = Math.max(pitchLimits(mode)[0], Math.min(pitchLimits(mode)[1], this.lookPitch));
    this.mode = mode;
    this.boomK = 1;
    // #252: a chase camera never starts pressed against a wall over the hero's head: the nearest free heading.
    if (CHASE_SETTLE.on && mode === "chase" && !this.drive) this.yaw = startYaw(nearYaws(this.yaw), (y) => this.boomAt(y));
  }

  /** The chase boom's free share at a heading, where the player stands now (rest tilt, on foot). */
  private boomAt(yaw: number): number {
    const [lo, hi] = pitchLimits("chase");
    const h = this.ground(this.px, this.py) + this.lift;
    const pitch = Math.max(lo, Math.min(hi, this.lookPitch));
    return settledChase({ x: this.px, y: this.py, h, yaw, pitch, driving: false, speed: 0 }, this.blocked).boom;
  }

  looked = false;

  face(target: { x: number; y: number }, cut: boolean): boolean {
    if (this.mode === "overhead" || this.drive) return false;
    const h = this.ground(this.px, this.py) + this.lift;
    const yaw = faceYaw(this.yaw, { x: this.px, y: this.py, h, pitch: this.lookPitch }, { ...target, h: this.ground(target.x, target.y) }, this.mode, this.aspectRig, this.blocked);
    if (yaw === null) return false;
    if (Math.abs(wrapAngle(yaw - this.yaw)) < 1e-6) return true;
    if (!cut) this.capture();
    this.yaw = yaw;
    this.follow.v = yaw;
    this.boomK = 1;
    if (cut) this.settle(this.px, this.py);
    return true;
  }

  /** Mouse look or a touch drag: turn and tilt by radians now. Overhead ignores the tilt. */
  lookBy(dyaw: number, dpitch: number): void {
    if (!dyaw && !dpitch) return;
    this.looked = true;
    // A browser can report one huge mouse move as pointer lock starts or ends: never a jump.
    if (lookSpike(dyaw, dpitch)) return;
    if (this.mode === "overhead") return this.turn(dyaw);
    this.yaw += dyaw;
    this.tilt(dpitch);
    this.idle = 0;
  }

  /** Held look rates in radians per second (stick, keys); overhead turns by the yaw rate only. */
  setLookRate(yawRate: number, pitchRate: number): void {
    if (yawRate || pitchRate) this.looked = true;
    this.rateYaw = yawRate || 0;
    this.ratePitch = pitchRate || 0;
  }

  private tilt(d: number): void {
    if (this.mode === "overhead") return;
    const [lo, hi] = pitchLimits(this.mode);
    this.lookPitch = Math.max(lo, Math.min(hi, this.lookPitch + d));
  }

  private capture(): void {
    this.from.pos.copy(this.cam.position);
    this.from.q.copy(this.cam.quaternion);
    this.from.fov = this.cam.fov;
    this.blendT = CAMERA.blend;
  }

  override resize(w: number, h: number): void {
    this.aspectRig = w / Math.max(1, h);
    super.resize(w, h);
  }

  /** Set when the renderer carries the yaw over from the previous area: a snap keeps it. */
  carried = false;

  override snap(x: number, y: number, b: Bounds, locked: boolean): void {
    const y0 = this.yaw;
    super.snap(x, y, b, locked);
    this.px = x;
    this.py = y;
    if (this.mode !== "overhead") this.lookPitch = REST_PITCH[this.mode];
    if (this.mode !== "overhead" && !this.drive) {
      const pick = this.yaw;
      if (this.mode === "first" || !CHASE_SETTLE.on) {
        // First person keeps a heading carried over from the last area; at the start it looks
        // away from the building the overhead camera would look at (the street ahead).
        if (this.carried) this.yaw = y0;
        else if (pick !== y0) this.yaw += Math.PI;
      } else {
        // #252: the chase camera faces where the overhead camera's pick faces (the door the player
        // starts at), or the nearest heading to it whose boom is free: never pressed against the
        // building over the hero's head. A heading carried from the last area is kept when free.
        const cands = nearYaws(this.carried ? y0 : pick);
        this.yaw = startYaw(cands, (yy) => this.boomAt(yy));
      }
    }
    this.carried = false;
    this.wasDriving = !!this.drive;
    if (this.mode !== "overhead") this.settle(x, y);
    this.blendT = 0;
  }

  /** Start at the settled pose where the player is now: no smoothing, no blend, the boom at its length. */
  private settle(x: number, y: number): void {
    this.px = x;
    this.py = y;
    this.pg = this.ground(x, y);
    this.liftS = this.liftPrev = this.lift;
    this.tiltS = 0;
    this.ph = this.pg + this.liftS;
    this.blendT = 0;
    this.placeRig(0);
  }

  override update(dt: number, px: number, py: number, vx: number, vy: number, b: Bounds, locked: boolean): void {
    const driving = !!this.drive;
    if (driving !== this.wasDriving) {
      this.wasDriving = driving;
      if (this.mode !== "overhead") {
        this.capture();
        // Getting in faces the road; getting out keeps the view.
        if (driving) this.yaw = yawFor(this.drive!.heading);
        this.follow.v = this.yaw;
        this.follow.rate = 0;
        this.lookPitch = REST_PITCH[this.mode];
      }
    }
    if (this.mode === "overhead") {
      this.px = px;
      this.py = py;
      if (this.rateYaw) this.turn(this.rateYaw * dt);
      super.update(dt, px, py, vx, vy, b, locked);
      this.blendApply(dt);
      return;
    }
    // #252: a respawn or a teleport in the same area starts at the settled pose there, not a blend
    // or a boom easing out from where the player was.
    const sp0 = driving ? Math.abs(this.drive!.speed) : Math.hypot(vx, vy);
    const here: CamFrame = { area: "", x: this.px, y: this.py, mode: this.mode, driving };
    if (CHASE_SETTLE.on && snapRule(here, { ...here, x: px, y: py }, dt, sp0) === "snap") {
      this.px = px;
      this.py = py;
      if (this.mode === "chase" && !driving) this.yaw = startYaw(nearYaws(this.yaw), (y) => this.boomAt(y));
      if (driving) this.follow.v = this.yaw;
      this.settle(px, py);
    }
    this.idle += dt;
    if (this.rateYaw || this.ratePitch) {
      this.yaw += this.rateYaw * dt;
      this.tilt(this.ratePitch * dt);
      this.idle = 0;
    }
    const d = this.drive;
    if (d) {
      // The look offset: what the player turned the view by, this frame's look input included.
      let off = wrapAngle(this.yaw - this.follow.v);
      const back = this.mode === "chase" && d.speed < -0.5;
      const want = yawFor(back ? d.heading + Math.PI : d.heading);
      const t = Math.abs(wrapAngle(want - this.follow.v)) > Math.PI / 2 ? MOTION.reverse : MOTION.follow[this.mode];
      followAngle(this.follow, want, dt, t, (MOTION.maxCamTurn * Math.PI) / 180);
      if (this.idle > CAMERA.recentre) {
        // Swing back behind the vehicle once the player stops looking around: eased in, never a whip.
        const ease = Math.min(1, (this.idle - CAMERA.recentre) / RECENTRE_EASE);
        off += recentreStep(-off, dt, d.speed, ease);
        this.lookPitch += (REST_PITCH[this.mode] - this.lookPitch) * (1 - Math.exp(-dt * 1.5 * ease));
      }
      this.yaw = this.follow.v + off;
    }
    this.px = px;
    this.py = py;
    // Height follows the ground, smoothed so steps do not jolt the eye, plus the player's
    // own height above it (D2: a roof, a ladder, a zip line), followed more closely.
    const gz = this.ground(px, py);
    this.pg = Math.abs(gz - this.pg) > 3 ? gz : this.pg + (gz - this.pg) * (1 - Math.exp(-dt * 12));
    const lift = d ? 0 : this.lift;
    const mode = this.mode as "chase" | "first";
    this.liftS = followLift(this.liftS, lift, dt, mode);
    this.ph = this.pg + this.liftS;
    const rise = dt > 0 ? (lift - this.liftPrev) / dt : 0;
    this.liftPrev = lift;
    const sp = d ? 0 : Math.hypot(vx, vy);
    const tilt = climbTilt(mode, rise, sp, this.idle);
    this.tiltS += (tilt - this.tiltS) * (1 - Math.exp(-dt * (tilt ? 3 : 2)));
    this.walk += dt * sp * 1.6;
    this.bob = this.mode === "first" && sp > 0.5 ? Math.sin(this.walk * Math.PI) * 0.035 : this.bob * Math.exp(-dt * 8);
    this.fx = px;
    this.fy = py;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.placeRig(dt);
    this.blendApply(dt);
  }

  /** The pose for the current mode, collision and the lens applied (no blend). */
  private placeRig(dt: number): void {
    const mode = this.mode as "chase" | "first";
    const [lo, hi] = pitchLimits(mode);
    const pitch = Math.max(lo, Math.min(hi, this.lookPitch + this.tiltS));
    const input: PoseIn = { x: this.px, y: this.py, h: this.ph, yaw: this.yaw, pitch, driving: !!this.drive, speed: this.drive?.speed ?? 0 };
    let pose: Pose;
    if (mode === "chase") {
      pose = chasePose(input);
      const k = boom(pose.pivot, pose.pos, this.blocked);
      // Pull in at once when something comes between, let out over a fraction of a second.
      this.boomK = k < this.boomK || dt === 0 ? k : this.boomK + (k - this.boomK) * (1 - Math.exp(-dt * 5));
      pose = boomed(pose, this.boomK);
      this.dist = Math.hypot(pose.pos[0] - this.px, pose.pos[2] - this.py);
    } else {
      pose = firstPose(input);
      pose.pos[1] += this.bob;
      pose.at[1] += this.bob;
      this.dist = 0;
    }
    const s = this.trauma * this.trauma;
    const t = performance.now() / 1000;
    const shake = s * (mode === "first" ? 0.06 : 0.25);
    this.cam.position.set(pose.pos[0] + Math.sin(t * 61) * shake, pose.pos[1] + Math.sin(t * 53 + 1) * shake, pose.pos[2]);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(pose.at[0], pose.at[1], pose.at[2]);
    this.lens(mode);
  }

  /** Field of view and near plane by mode. */
  private lens(mode: CameraMode): void {
    const fov = mode === "overhead" ? OVERHEAD_FOV : CAMERA.fov[mode];
    const near = mode === "first" ? CAMERA.near : mode === "chase" ? 0.15 : 0.5;
    this.fovNow = fov;
    let dirty = false;
    if (this.cam.near !== near) {
      this.cam.near = near;
      dirty = true;
    }
    if (this.blendT <= 0 && this.cam.fov !== fov) {
      this.cam.fov = fov;
      dirty = true;
    }
    if (this.cam.aspect !== this.aspectRig) {
      this.cam.aspect = this.aspectRig;
      dirty = true;
    }
    if (dirty) this.cam.updateProjectionMatrix();
  }

  /** Blend from the captured pose toward the one just placed. */
  private blendApply(dt: number): void {
    if (this.mode === "overhead") this.lens("overhead");
    if (this.blendT <= 0) {
      this.cam.updateMatrixWorld();
      return;
    }
    this.blendT = Math.max(0, this.blendT - dt);
    const k = ease(1 - this.blendT / CAMERA.blend);
    this.cam.position.lerpVectors(this.from.pos, this.cam.position, k);
    this.cam.quaternion.slerpQuaternions(this.from.q, this.cam.quaternion.clone(), k);
    this.cam.fov = this.from.fov + (this.fovNow - this.from.fov) * k;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }

  /** The tilt to report through `Renderer.view()`: 0 overhead (the orbit pitch is fixed). */
  get viewPitch(): number {
    return this.mode === "overhead" ? 0 : this.lookPitch;
  }
}

import * as THREE from "three";
import { CAMERA, type CameraMode, type FeelView, type Handling, type SimEvent } from "@gen/spec";
import type { Bounds } from "../camera";
import { OrbitCam, yawFor } from "./orbitCam";
import { MOTION, followAngle, wrapAngle } from "./smooth";
import { FeelCam, type FeelCamOut } from "./feelCam";

export const lookHeading = (yaw: number): number => {
  const h = yaw - Math.PI / 2;
  return Math.atan2(Math.sin(h), Math.cos(h));
};

const DEG = Math.PI / 180;
export const LOOK_SPIKE = 0.9;
export const lookSpike = (dyaw: number, dpitch: number): boolean => Math.hypot(dyaw, dpitch) > LOOK_SPIKE;

export const RECENTRE_EASE = 0.8;
export const RECENTRE_MAX = 2.2;

export function recentreStep(off: number, dt: number, speed: number, ease: number): number {
  if (dt <= 0 || !off) return 0;
  const k = Math.min(1, Math.abs(speed) / 3) * 2.4 * ease;
  const step = off * (1 - Math.exp(-dt * k));
  const cap = RECENTRE_MAX * ease * dt;
  return Math.max(-cap, Math.min(cap, step));
}

export const REST_PITCH: Record<"chase" | "first", number> = { chase: -0.2, first: -0.06 };
const OVERHEAD_FOV = 46;

export function forward(yaw: number, pitch: number): [number, number, number] {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}

export function pitchLimits(mode: "chase" | "first"): [number, number] {
  const p = CAMERA.pitch;
  return mode === "chase" ? [p.chaseMin * DEG, p.chaseMax * DEG] : [p.min * DEG, p.max * DEG];
}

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
  x: number;
  y: number;
  h: number;
  yaw: number;
  pitch: number;
  driving: boolean;
  speed: number;
  eye?: number;
  back?: number;
  up?: number;
  side?: number;
}

export interface Pose {
  pos: [number, number, number];
  at: [number, number, number];
  pivot: [number, number, number];
}

export function chasePose(i: PoseIn): Pose {
  const c = CAMERA.chase;
  const back = i.driving ? c.backDrive + Math.min(4, Math.abs(i.speed) * 0.15) : i.back ?? c.back;
  const ph = i.driving ? c.upDrive * 0.55 : (i.up ?? c.up) * 0.75;
  const side = i.driving ? 0 : i.side ?? CAMERA.shoulder;
  const rx = Math.cos(i.yaw), rz = Math.sin(i.yaw);
  const pivot: [number, number, number] = [i.x + rx * side, i.h + ph, i.y + rz * side];
  const f = forward(i.yaw, i.pitch);
  const pos: [number, number, number] = [pivot[0] - f[0] * back, pivot[1] - f[1] * back, pivot[2] - f[2] * back];
  const at: [number, number, number] = [pivot[0] + f[0] * 8, pivot[1] + f[1] * 8, pivot[2] + f[2] * 8];
  return { pos, at, pivot };
}

export function firstPose(i: PoseIn): Pose {
  const eye = i.driving ? CAMERA.eye.drive : i.eye ?? CAMERA.eye.foot;
  const pos: [number, number, number] = [i.x, i.h + eye, i.y];
  const f = forward(i.yaw, i.pitch);
  return { pos, at: [pos[0] + f[0] * 8, pos[1] + f[1] * 8, pos[2] + f[2] * 8], pivot: pos };
}

const ease = (t: number) => (t >= 1 ? 1 : t * t * (3 - 2 * t));

export const MIN_BOOM = 0.12;

export function boomed(p: Pose, k: number): Pose {
  const kk = Math.max(MIN_BOOM, k);
  const pos: [number, number, number] = [p.pivot[0] + (p.pos[0] - p.pivot[0]) * kk, p.pivot[1] + (p.pos[1] - p.pivot[1]) * kk, p.pivot[2] + (p.pos[2] - p.pivot[2]) * kk];
  return { ...p, pos };
}

export function settledChase(i: PoseIn, blocked: (x: number, h: number, z: number) => boolean): Pose & { boom: number } {
  const p = chasePose(i);
  const k = boom(p.pivot, p.pos, blocked);
  return { ...boomed(p, k), boom: k };
}

export const FREE_BOOM = 0.9;

export function startYaw(cands: readonly number[], boomAt: (yaw: number) => number): number {
  let best = cands[0] ?? 0, bk = -1;
  for (const y of cands) {
    const k = boomAt(y);
    if (k >= FREE_BOOM) return y;
    if (k > bk + 1e-9) (bk = k), (best = y);
  }
  return best;
}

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

export const CHASE_SETTLE = { on: true };

export const JUMP_TILES = 4;

export interface CamFrame {
  area: string;
  x: number;
  y: number;
  mode: CameraMode;
  driving: boolean;
}

export function snapRule(prev: CamFrame | null, next: CamFrame, dt = 0, speed = 0): "snap" | "blend" | "follow" {
  if (!prev || prev.area !== next.area) return "snap";
  if (Math.hypot(next.x - prev.x, next.y - prev.y) > JUMP_TILES + 2 * Math.abs(speed) * Math.max(0, dt)) return "snap";
  if (prev.mode !== next.mode || prev.driving !== next.driving) return "blend";
  return "follow";
}

export const HERO_H = 1.2;

export function heroOnScreen(p: Pose, feet: readonly [number, number, number], fov: number, aspect: number): { feetY: number; headY: number; feetX: number; behind: boolean } {
  const f = [p.at[0] - p.pos[0], p.at[1] - p.pos[1], p.at[2] - p.pos[2]];
  const fl = Math.hypot(f[0]!, f[1]!, f[2]!) || 1;
  const fz: [number, number, number] = [f[0]! / fl, f[1]! / fl, f[2]! / fl];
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

export function climbTilt(mode: "chase" | "first", rise: number, run: number, idle: number): number {
  if (idle < 1 || Math.abs(rise) < 0.6 || Math.abs(rise) < run * 0.5) return 0;
  const k = mode === "first" ? 1 : 0.5;
  return (rise > 0 ? 0.5 : -0.45) * k;
}

export function followLift(cur: number, want: number, dt: number, mode: "chase" | "first"): number {
  if (dt <= 0 || Math.abs(want - cur) > 6) return want;
  return cur + (want - cur) * (1 - Math.exp(-dt * (mode === "first" ? 25 : 9)));
}

export class CameraRig extends OrbitCam {
  mode: CameraMode = "overhead";
  lookPitch = REST_PITCH.chase;
  blocked: (x: number, h: number, z: number) => boolean = () => false;
  private blendT = 0;
  private from = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: OVERHEAD_FOV };
  private wasDriving = false;
  private boomK = 1;
  private rateYaw = 0;
  private ratePitch = 0;
  private idle = 99;
  private px = 0;
  private py = 0;
  private ph = 0;
  private pg = 0;
  private liftS = 0;
  private liftPrev = 0;
  private tiltS = 0;
  private bob = 0;
  private walk = 0;
  private fovNow = OVERHEAD_FOV;
  private aspectRig = 16 / 9;
  private feel: FeelCam | null = null;
  private fo: FeelCamOut | null = null;
  private fview: FeelView | undefined;
  private walk0 = 0;
  private yawWas = 0;
  private cx = 0;
  private cy = 0;
  private pitchWas = 0;
  private me = 0;
  yawSpeed = 0;
  pitchSpeed = 0;

  setFeel(h: Handling | null, walk: number): void {
    this.feel = h ? new FeelCam(h) : null;
    this.fo = this.feel ? this.feel.out : null;
    this.walk0 = walk;
    this.zoomMul = this.fo ? this.fo.zoom : 1;
    this.leadMul = this.fo ? this.fo.lead : 1;
  }

  feed(view: FeelView | undefined, events: readonly SimEvent[], me = 0): void {
    this.fview = view;
    this.me = me;
    if (!this.feel) return;
    for (const e of events) {
      if (e.t === "feel" && e.fx === "kick") this.feel.kick(e.n ?? 0);
      else if (e.t === "player_hurt") this.feel.hurt();
      else if (e.t === "hit" && e.source === this.me && e.target !== this.me) this.feel.hit(e.killed);
    }
  }

  private feelStep(dt: number, vx: number, vy: number, driving: boolean): void {
    if (!this.feel) return;
    const rate = dt > 0 ? wrapAngle(this.yaw - this.yawWas) / dt : 0;
    this.yawWas = this.yaw;
    this.yawSpeed = rate;
    this.pitchSpeed = dt > 0 ? (this.lookPitch - this.pitchWas) / dt : 0;
    this.pitchWas = this.lookPitch;
    this.fo = this.feel.step({ dt, view: this.fview, vx, vy, walk: this.walk0, heading: lookHeading(this.yaw), yawRate: rate, driving });
    this.zoomMul = driving ? 1 : this.fo.zoom;
    this.leadMul = driving ? 1 : this.fo.lead;
  }

  get boomLength(): number {
    return this.mode === "first" ? 0 : this.dist;
  }

  setMode(mode: CameraMode): void {
    if (mode === this.mode) return;
    this.capture();
    this.follow.rate = 0;
    if (this.mode === "overhead" && mode !== "overhead") this.lookPitch = REST_PITCH[mode];
    else if (mode !== "overhead") this.lookPitch = Math.max(pitchLimits(mode)[0], Math.min(pitchLimits(mode)[1], this.lookPitch));
    this.mode = mode;
    this.boomK = 1;
    if (CHASE_SETTLE.on && mode === "chase" && !this.drive) this.yaw = startYaw(nearYaws(this.yaw), (y) => this.boomAt(y));
  }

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

  lookBy(dyaw: number, dpitch: number): void {
    if (!dyaw && !dpitch) return;
    this.looked = true;
    if (lookSpike(dyaw, dpitch)) return;
    if (this.mode === "overhead") return this.turn(dyaw);
    this.yaw += dyaw;
    this.tilt(dpitch);
    this.idle = 0;
  }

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
        if (this.carried) this.yaw = y0;
        else if (pick !== y0) this.yaw += Math.PI;
      } else {
        const cands = nearYaws(this.carried ? y0 : pick);
        this.yaw = startYaw(cands, (yy) => this.boomAt(yy));
      }
    }
    this.carried = false;
    this.wasDriving = !!this.drive;
    if (this.mode !== "overhead") this.settle(x, y);
    this.blendT = 0;
  }

  private settle(x: number, y: number): void {
    this.px = x;
    this.py = y;
    this.pg = this.ground(x, y);
    this.cx = x;
    this.cy = y;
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
        if (driving) this.yaw = yawFor(this.drive!.heading);
        this.follow.v = this.yaw;
        this.follow.rate = 0;
        this.lookPitch = REST_PITCH[this.mode];
      }
    }
    if (this.mode === "overhead") {
      this.px = px;
      this.py = py;
      this.feelStep(dt, vx, vy, driving);
      if (this.rateYaw) this.turn(this.rateYaw * dt);
      super.update(dt, px, py, vx, vy, b, locked);
      this.blendApply(dt);
      return;
    }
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
      let off = wrapAngle(this.yaw - this.follow.v);
      const back = this.mode === "chase" && d.speed < -0.5;
      const want = yawFor(back ? d.heading + Math.PI : d.heading);
      const t = Math.abs(wrapAngle(want - this.follow.v)) > Math.PI / 2 ? MOTION.reverse : MOTION.follow[this.mode];
      followAngle(this.follow, want, dt, t, (MOTION.maxCamTurn * Math.PI) / 180);
      if (this.idle > CAMERA.recentre) {
        const ease = Math.min(1, (this.idle - CAMERA.recentre) / RECENTRE_EASE);
        off += recentreStep(-off, dt, d.speed, ease);
        this.lookPitch += (REST_PITCH[this.mode] - this.lookPitch) * (1 - Math.exp(-dt * 1.5 * ease));
      }
      this.yaw = this.follow.v + off;
    }
    this.px = px;
    this.py = py;
    const gz = this.ground(px, py);
    this.pg = Math.abs(gz - this.pg) > 3 ? gz : this.pg + (gz - this.pg) * (1 - Math.exp(-dt * 12));
    const lift = d ? 0 : this.lift;
    const mode = this.mode as "chase" | "first";
    this.liftS = followLift(this.liftS, lift, dt, mode);
    this.ph = this.pg + this.liftS;
    const rise = dt > 0 ? (lift - this.liftPrev) / dt : 0;
    this.liftPrev = lift;
    const sp = d ? 0 : Math.hypot(vx, vy);
    this.feelStep(dt, vx, vy, driving);
    const fo = d ? null : this.fo;
    const tilt = fo?.airborne ? 0 : climbTilt(mode, rise, sp, this.idle);
    this.tiltS += (tilt - this.tiltS) * (1 - Math.exp(-dt * (tilt ? 3 : 2)));
    this.walk += dt * sp * 1.6;
    if (fo) this.bob = 0;
    else this.bob = this.mode === "first" && sp > 0.5 ? Math.sin(this.walk * Math.PI) * 0.035 : this.bob * Math.exp(-dt * 8);
    const lag = fo && this.mode === "chase" ? fo.lag : 0;
    const follow = lag > 0 && dt > 0 ? 1 - Math.exp(-dt / lag) : 1;
    this.cx += (px - this.cx) * follow;
    this.cy += (py - this.cy) * follow;
    this.fx = px;
    this.fy = py;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.placeRig(dt);
    this.blendApply(dt);
  }

  private placeRig(dt: number): void {
    const mode = this.mode as "chase" | "first";
    const [lo, hi] = pitchLimits(mode);
    const fo = this.drive ? null : this.fo;
    const pitch = Math.max(lo, Math.min(hi, this.lookPitch + this.tiltS + (fo ? fo.pitch : 0)));
    const input: PoseIn = fo
      ? {
          x: mode === "chase" ? this.cx : this.px, y: mode === "chase" ? this.cy : this.py, h: this.ph, yaw: this.yaw + fo.yaw, pitch, driving: false, speed: 0,
          eye: fo.eye, back: fo.chaseBack, up: fo.chaseUp, side: fo.shoulder,
        }
      : { x: this.px, y: this.py, h: this.ph, yaw: this.yaw, pitch, driving: !!this.drive, speed: this.drive?.speed ?? 0 };
    let pose: Pose;
    if (mode === "chase") {
      pose = chasePose(input);
      const k = boom(pose.pivot, pose.pos, this.blocked);
      this.boomK = k < this.boomK || dt === 0 ? k : this.boomK + (k - this.boomK) * (1 - Math.exp(-dt * 5));
      pose = boomed(pose, this.boomK);
      this.dist = Math.hypot(pose.pos[0] - this.px, pose.pos[2] - this.py);
    } else {
      pose = firstPose(input);
      pose.pos[1] += this.bob;
      pose.at[1] += this.bob;
      if (fo) {
        const f = forward(input.yaw, pitch);
        const rx = Math.cos(input.yaw), rz = Math.sin(input.yaw);
        const dx = rx * fo.bobX - f[0] * fo.back, dy = fo.bobY - f[1] * fo.back, dz = rz * fo.bobX - f[2] * fo.back;
        pose.pos[0] += dx;
        pose.pos[1] += dy;
        pose.pos[2] += dz;
        pose.at[0] += dx;
        pose.at[1] += dy;
        pose.at[2] += dz;
      }
      this.dist = 0;
    }
    const s = this.trauma * this.trauma;
    const t = performance.now() / 1000;
    const shake = s * (mode === "first" ? 0.06 : 0.25) * (this.fo ? this.fo.shake : 1);
    this.cam.position.set(pose.pos[0] + Math.sin(t * 61) * shake, pose.pos[1] + Math.sin(t * 53 + 1) * shake, pose.pos[2]);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(pose.at[0], pose.at[1], pose.at[2]);
    if (fo && fo.roll) this.cam.rotateZ(mode === "first" ? -fo.roll : -fo.roll * 0.35);
    this.lens(mode);
  }

  private lens(mode: CameraMode): void {
    const fo = this.drive ? null : this.fo;
    const fov = mode === "overhead" ? OVERHEAD_FOV : fo ? (mode === "first" ? fo.fovFirst : fo.fovChase) : CAMERA.fov[mode];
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

  get viewPitch(): number {
    return this.mode === "overhead" ? 0 : this.lookPitch;
  }
}

/**
 * Third-person orbit camera for open worlds. It keeps the diorama camera's
 * interface (the renderer drives it the same way) but turns around the player:
 *
 * - `yaw` is the camera heading, 0 when "up" on screen is north (-y); `view()`
 *   reports it so input can be camera-relative.
 * - On foot the yaw follows manual turns (`turn`), and when the player walks
 *   mostly away from the camera it slowly recentres behind them.
 * - In a vehicle it trails the heading with lag, pitches lower, pulls back with
 *   speed and looks ahead along the road.
 * - Height follows the ground under the focus, smoothed, so hills do not jolt.
 */
import { Cam3, type Bounds } from "../camera";
import { noise1 } from "../../assets/hash";

/** Pitch below horizontal in degrees (docs/OPENWORLD.md "Camera"). */
export const PITCH_FOOT = 50;
export const PITCH_DRIVE = 40;

export interface DriveInfo {
  /** Vehicle heading in sim radians (0 east, pi/2 south). */
  heading: number;
  /** Tiles per second. */
  speed: number;
}

/** Shortest signed angle from a to b. */
export const angleTo = (a: number, b: number): number => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Camera yaw that looks along a sim heading. */
export const yawFor = (heading: number): number => heading + Math.PI / 2;

export class OrbitCam extends Cam3 {
  yaw = 0;
  /** Ground height lookup; the renderer sets it. */
  ground: (x: number, y: number) => number = () => 0;
  /** Set each frame by the renderer: the vehicle the player drives, or null on foot. */
  drive: DriveInfo | null = null;
  private fz = 0;
  private manualT = 0;
  private driveMix = 0;
  private aheadX = 0;
  private aheadY = 0;
  private t = 0;
  private aspectNow = 16 / 9;
  private baseDist = 17;

  constructor() {
    super();
    this.fov = 46;
    this.pitch = PITCH_FOOT;
    this.dist = this.baseDist;
    this.cam.fov = this.fov;
    this.cam.far = 1200;
    this.cam.updateProjectionMatrix();
  }

  override resize(w: number, h: number): void {
    this.aspectNow = w / Math.max(1, h);
    this.baseDist = this.aspectNow < 1 ? 17 / Math.max(0.6, this.aspectNow) : 17;
    this.cam.aspect = this.aspectNow;
    this.cam.updateProjectionMatrix();
  }

  /** Turn the camera by radians (keys, mouse drag or a right stick). */
  turn(d: number): void {
    this.yaw += d;
    this.manualT = 2;
  }

  override snap(x: number, y: number, _b: Bounds, _locked: boolean): void {
    this.fx = x;
    this.fy = y;
    this.fz = this.ground(x, y);
    this.aheadX = this.aheadY = 0;
    if (this.drive) this.yaw = yawFor(this.drive.heading);
    this.driveMix = this.drive ? 1 : 0;
    this.place();
  }

  override update(dt: number, px: number, py: number, vx: number, vy: number, _b: Bounds, _locked: boolean): void {
    this.t += dt;
    this.manualT = Math.max(0, this.manualT - dt);
    const d = this.drive;
    this.driveMix += ((d ? 1 : 0) - this.driveMix) * (1 - Math.exp(-dt * 2.5));
    let ax = 0, ay = 0;
    if (d) {
      // Trail the heading; faster when moving, never while the player is turning the camera.
      const want = yawFor(d.speed < -0.5 ? d.heading + Math.PI : d.heading);
      const k = this.manualT > 0 ? 0 : Math.min(1, Math.abs(d.speed) / 3) * 2.6;
      this.yaw += angleTo(this.yaw, want) * (1 - Math.exp(-dt * k));
      const look = Math.min(6, Math.abs(d.speed) * 0.32);
      ax = Math.cos(d.heading) * look * Math.sign(d.speed || 1);
      ay = Math.sin(d.heading) * look * Math.sign(d.speed || 1);
    } else {
      const sp = Math.hypot(vx, vy);
      if (sp > 1 && this.manualT <= 0) {
        // Recentre behind the walker only when they walk mostly away from the camera, so
        // strafing and walking toward the camera never spin it.
        const want = yawFor(Math.atan2(vy, vx));
        const off = angleTo(this.yaw, want);
        if (Math.abs(off) < 1.7) this.yaw += off * (1 - Math.exp(-dt * 0.55));
      }
      const look = Math.min(1.6, sp * 0.22);
      if (sp > 0.2) (ax = (vx / sp) * look), (ay = (vy / sp) * look);
    }
    const lk = 1 - Math.exp(-dt * 2.4);
    this.aheadX += (ax - this.aheadX) * lk;
    this.aheadY += (ay - this.aheadY) * lk;
    const k = 1 - Math.exp(-dt * (d ? 8 : 7));
    this.fx += (px + this.aheadX - this.fx) * k;
    this.fy += (py + this.aheadY - this.fy) * k;
    const gz = this.ground(px, py);
    this.fz += (gz - this.fz) * (1 - Math.exp(-dt * 5));
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const speed = d ? Math.abs(d.speed) : 0;
    this.pitch = PITCH_FOOT + (PITCH_DRIVE - PITCH_FOOT) * this.driveMix;
    this.dist = this.baseDist + this.driveMix * (4 + Math.min(9, speed * 0.42));
    this.place();
  }

  override place(): void {
    const pr = (this.pitch * Math.PI) / 180;
    const s = this.trauma * this.trauma;
    const sx = noise1(this.t * 18, 1) * s * 0.5, sy = noise1(this.t * 18, 2) * s * 0.4, rz = noise1(this.t * 14, 3) * s * 0.03;
    const back = this.dist * Math.cos(pr), up = this.dist * Math.sin(pr);
    // Camera behind the focus: yaw 0 puts it south (+z) looking north.
    const bx = -Math.sin(this.yaw) * back, bz = Math.cos(this.yaw) * back;
    this.cam.position.set(this.fx + bx + sx, this.fz + up + sy, this.fy + bz);
    this.cam.lookAt(this.fx + sx, this.fz + 0.9, this.fy);
    this.cam.rotateZ(rz);
    this.cam.updateMatrixWorld();
  }
}

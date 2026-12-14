/**
 * Third-person orbit camera for open worlds. It keeps the diorama camera's
 * interface (the renderer drives it the same way) but turns around the player:
 *
 * - `yaw` is the camera heading, 0 when "up" on screen is north (-y); `view()`
 *   reports it so input can be camera-relative.
 * - On foot the yaw follows manual turns (`turn`), and when the player walks
 *   mostly away from the camera it slowly recentres behind them.
 * - In a vehicle it trails the heading (critically damped, MOTION.follow.overhead:
 *   a short steady lag in a turn, no swing past the heading after it), pitches lower,
 *   pulls back with speed and looks ahead along the road.
 * - Height follows the ground under the focus, smoothed, so hills do not jolt.
 */
import { Cam3, type Bounds } from "../camera";
import { noise1 } from "../../assets/hash";
import { MOTION, followAngle, wrapAngle, type Follow } from "./smooth";

/** Pitch below horizontal in degrees (docs/OPENWORLD.md "Camera"). */
export const PITCH_FOOT = 50;
export const PITCH_DRIVE = 40;
/** Camera turn speed for a full key or stick deflection, radians per second (about a half turn in 1.4 s). */
export const TURN_SPEED = 2.2;

export interface DriveInfo {
  /** Vehicle heading in sim radians (0 east, pi/2 south). */
  heading: number;
  /** Tiles per second. */
  speed: number;
}

/** Height the camera keeps above the ground beneath it, tiles. */
const CLEARANCE = 2.5;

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
  /**
   * D2: how high the player stands above the ground under them, tiles: a walkable roof, a
   * ladder half climbed, a zip line, a jump (set each frame by the renderer from the
   * player's drawn height; 0 in a vehicle). The focus, the chase pivot and the eye follow it.
   */
  lift = 0;
  /** Chooses the heading when the camera snaps on foot (start, area changes); null keeps the current yaw. */
  pickYaw: ((x: number, y: number) => number | null) | null = null;
  private fz = 0;
  /** The camera's heading follow behind a vehicle (smooth.ts); its value is a yaw. */
  protected follow: Follow = { v: 0, rate: 0 };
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

  /** Held turn input, -1..1 (keys or a stick), applied at TURN_SPEED in `update`. */
  private turnRate = 0;

  /** Turn the camera by radians now (mouse drag, a harness). */
  turn(d: number): void {
    if (!d) return;
    this.yaw += d;
    this.manualT = 2;
  }

  /** Held turn input this tick, -1 (left) .. 1 (right); 0 when released. */
  setTurn(rate: number): void {
    this.turnRate = Math.max(-1, Math.min(1, rate || 0));
    if (this.turnRate) this.manualT = 2;
  }

  override snap(x: number, y: number, _b: Bounds, _locked: boolean): void {
    this.fx = x;
    this.fy = y;
    this.fz = this.ground(x, y) + this.lift;
    this.aheadX = this.aheadY = 0;
    if (this.drive) this.yaw = yawFor(this.drive.heading);
    else {
      // A heading the player (or a harness) already chose is kept.
      const y0 = this.manualT > 0 ? null : this.pickYaw?.(x, y);
      if (y0 !== null && y0 !== undefined) this.yaw = y0;
    }
    this.driveMix = this.drive ? 1 : 0;
    this.follow.v = this.yaw;
    this.follow.rate = 0;
    this.place();
  }

  override update(dt: number, px: number, py: number, vx: number, vy: number, _b: Bounds, _locked: boolean): void {
    this.t += dt;
    if (this.turnRate) {
      this.yaw += this.turnRate * TURN_SPEED * dt;
      this.manualT = 2;
    }
    this.manualT = Math.max(0, this.manualT - dt);
    const d = this.drive;
    this.driveMix += ((d ? 1 : 0) - this.driveMix) * (1 - Math.exp(-dt * 2.5));
    let ax = 0, ay = 0;
    if (d) {
      // Trail the heading, never while the player is turning the camera; a parked car being
      // shoved barely turns it (the follow fades out under MOTION.followSpeed).
      const want = yawFor(d.speed < -0.5 ? d.heading + Math.PI : d.heading);
      this.follow.v = this.yaw;
      if (!MOTION.overheadFollow) {
        // The view from above trails the heading as it always did (faster when moving): blind judges preferred
        // this looser view to the damped follow (docs/feedback/streams/c-mechanics/motion-judging.md).
        const k = this.manualT > 0 ? 0 : Math.min(1, Math.abs(d.speed) / 3) * 2.6;
        this.yaw += angleTo(this.yaw, want) * (1 - Math.exp(-dt * k));
        this.follow.rate = 0;
      } else if (this.manualT > 0) this.follow.rate = 0;
      else {
        const gate = Math.min(1, Math.abs(d.speed) / MOTION.followSpeed);
        const err = Math.abs(wrapAngle(want - this.yaw));
        const t = err > Math.PI / 2 ? MOTION.reverse : MOTION.follow.overhead;
        this.yaw = followAngle(this.follow, want, dt, t / Math.max(0.05, gate), (MOTION.maxCamTurn * Math.PI) / 180);
      }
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
    const gz = this.ground(px, py) + this.lift;
    // A drop from a roof or a climb moves the focus faster than a hill does.
    this.fz += (gz - this.fz) * (1 - Math.exp(-dt * (Math.abs(gz - this.fz) > 1.5 ? 9 : 5)));
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const speed = d ? Math.abs(d.speed) : 0;
    this.pitch = PITCH_FOOT + (PITCH_DRIVE - PITCH_FOOT) * this.driveMix;
    this.dist = this.baseDist + this.driveMix * (4 + Math.min(9, speed * 0.42));
    this.place();
  }

  /** Where the camera would sit for a heading and focus, without shake (three axes: x, height, sim y). */
  eye(yaw: number, fx: number, fy: number, fz: number, dist = this.dist, pitch = this.pitch): [number, number, number] {
    const pr = (pitch * Math.PI) / 180;
    const back = dist * Math.cos(pr), up = dist * Math.sin(pr);
    return [fx - Math.sin(yaw) * back, fz + up, fy + Math.cos(yaw) * back];
  }

  override place(): void {
    const pr = (this.pitch * Math.PI) / 180;
    const s = this.trauma * this.trauma;
    const sx = noise1(this.t * 18, 1) * s * 0.5, sy = noise1(this.t * 18, 2) * s * 0.4, rz = noise1(this.t * 14, 3) * s * 0.03;
    const back = this.dist * Math.cos(pr), up = this.dist * Math.sin(pr);
    // Camera behind the focus: yaw 0 puts it south (+z) looking north.
    const bx = -Math.sin(this.yaw) * back, bz = Math.cos(this.yaw) * back;
    // Never under the ground behind a rise (buildings in the way are cut away instead, cutaway.ts).
    const cx = this.fx + bx, cz = this.fy + bz;
    const y = Math.max(this.fz + up, this.ground(cx, cz) + CLEARANCE);
    this.cam.position.set(cx + sx, y + sy, cz);
    this.cam.lookAt(this.fx + sx, this.fz + 0.9, this.fy);
    this.cam.rotateZ(rz);
    this.cam.updateMatrixWorld();
  }
}

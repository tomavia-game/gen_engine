/**
 * Third-person diorama camera: behind (south of) and above the player with a
 * fixed heading, so "up" on the stick is always north and the controls never
 * rotate under the player. Smoothed follow, look-ahead in the movement
 * direction, clamping to the sim's camera bounds in locked rooms (and to the
 * area otherwise), and trauma shake. Walls that would hide the player are
 * handled by the see-through hole in the materials rather than by moving
 * the camera, so the framing never jumps.
 */
import * as THREE from "three";
import { noise1 } from "../assets/hash";

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class Cam3 {
  readonly cam: THREE.PerspectiveCamera;
  /** Focus point on the ground, in sim tiles. */
  fx = 0;
  fy = 0;
  private lookX = 0;
  private lookY = 0;
  trauma = 0;
  private time = 0;
  /** Pitch below horizontal, degrees; distance from the focus, tiles. */
  pitch = 50;
  dist = 19;
  fov = 36;
  private aspect = 16 / 9;

  constructor() {
    this.cam = new THREE.PerspectiveCamera(this.fov, this.aspect, 0.5, 900);
  }

  resize(w: number, h: number): void {
    this.aspect = w / Math.max(1, h);
    // Portrait screens pull back so the player still sees around them.
    this.dist = this.aspect < 1 ? 19 / Math.max(0.6, this.aspect) : 19;
    this.cam.aspect = this.aspect;
    this.cam.updateProjectionMatrix();
  }

  /** Half the visible width and depth of the ground around the focus, in tiles. */
  private halfView(): { hw: number; hdN: number; hdS: number } {
    const t = Math.tan(((this.fov / 2) * Math.PI) / 180);
    const pr = (this.pitch * Math.PI) / 180;
    const hw = this.dist * t * this.aspect;
    // Ground distance from the focus to the top and bottom screen edges.
    const half = Math.atan(t);
    const h = this.dist * Math.sin(pr);
    const back = this.dist * Math.cos(pr);
    const far = h / Math.tan(Math.max(0.05, pr - half)) - back;
    const near = back - h / Math.tan(pr + half);
    return { hw, hdN: far, hdS: near };
  }

  private clamp(x: number, y: number, b: Bounds, locked: boolean): { x: number; y: number } {
    const { hw, hdN, hdS } = this.halfView();
    // Unlocked: keep the area mostly in frame but let a little of its surroundings show.
    const mx = locked ? hw * 0.92 : Math.min(hw * 0.55, b.w / 2);
    const mN = locked ? Math.min(hdN * 0.75, b.h / 2) : Math.min(hdN * 0.3, b.h / 2);
    const mS = locked ? Math.min(hdS * 0.9, b.h / 2) : Math.min(hdS * 0.15, b.h / 2);
    const cx = b.w <= 2 * mx ? b.x + b.w / 2 : Math.max(b.x + mx, Math.min(b.x + b.w - mx, x));
    const cy = b.h <= mN + mS ? b.y + b.h / 2 : Math.max(b.y + mN, Math.min(b.y + b.h - mS, y));
    return { x: cx, y: cy };
  }

  snap(x: number, y: number, b: Bounds, locked: boolean): void {
    const c = this.clamp(x, y, b, locked);
    this.fx = c.x;
    this.fy = c.y;
    this.lookX = this.lookY = 0;
  }

  update(dt: number, px: number, py: number, vx: number, vy: number, b: Bounds, locked: boolean): void {
    this.time += dt;
    // Look ahead toward where the player is going, eased so stops do not snap.
    const sp = Math.hypot(vx, vy);
    const ahead = Math.min(2.2, sp * 0.3);
    const tx = sp > 0.2 ? (vx / sp) * ahead : 0, ty = sp > 0.2 ? (vy / sp) * ahead * 0.8 : 0;
    const lk = 1 - Math.exp(-dt * 2.2);
    this.lookX += (tx - this.lookX) * lk;
    this.lookY += (ty - this.lookY) * lk;
    const want = this.clamp(px + this.lookX, py + this.lookY, b, locked);
    const k = 1 - Math.exp(-dt * 6);
    this.fx += (want.x - this.fx) * k;
    this.fy += (want.y - this.fy) * k;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.place();
  }

  place(): void {
    const pr = (this.pitch * Math.PI) / 180;
    const s = this.trauma * this.trauma;
    const sx = noise1(this.time * 18, 1) * s * 0.5, sy = noise1(this.time * 18, 2) * s * 0.4, rz = noise1(this.time * 14, 3) * s * 0.03;
    const back = this.dist * Math.cos(pr), up = this.dist * Math.sin(pr);
    this.cam.position.set(this.fx + sx, up + sy, this.fy + back);
    this.cam.lookAt(this.fx + sx, 0.6, this.fy);
    this.cam.rotateZ(rz);
    this.cam.updateMatrixWorld();
  }
}

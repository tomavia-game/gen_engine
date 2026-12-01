/**
 * Camera: smoothed follow with look-ahead and a dead zone, clamped to the
 * sim's camera bounds, sliding between locked rooms, plus trauma shake.
 * Works in tile units; the renderer converts with its pixels-per-tile.
 */
import { noise1 } from "../assets/hash";

export interface CamBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Camera {
  /** Centre of the view in tiles. */
  x = 0;
  y = 0;
  /** View size in tiles. */
  viewW = 26;
  viewH = 14.6;
  /** Pixels per tile on screen (CSS pixels). */
  ppt = 48;
  trauma = 0;
  /** Side view: 0..1, how much of the space under the player is solid ground (set each frame). */
  solidBelow = 1;
  /** Final offsets including shake, in tiles. */
  sx = 0;
  sy = 0;
  rot = 0;
  private lookX = 0;
  private lookY = 0;
  private slide: { fromX: number; fromY: number; t: number; dur: number } | null = null;
  private time = 0;
  private snapped = false;
  /** Open world: above 1 shows more of the world (pulled back while driving fast). */
  zoom = 1;
  private cssW = 960;
  private cssH = 540;

  constructor(private view: "side" | "top") {}

  setView(v: "side" | "top"): void {
    this.view = v;
  }

  /** Choose zoom: about 26 tiles across (side) or 24 (top) at 16:9, keeping visible area similar at other aspects. */
  resize(cssW: number, cssH: number): void {
    this.cssW = cssW;
    this.cssH = cssH;
    const base = this.view === "side" ? 26 : 24;
    const aspect = cssW / Math.max(1, cssH);
    let across = base * Math.sqrt(aspect / (16 / 9));
    across = Math.max(base * 0.62, Math.min(base * 1.35, across)) * this.zoom;
    this.ppt = cssW / across;
    this.viewW = across;
    this.viewH = cssH / this.ppt;
  }

  /** Change the zoom (1 = the usual framing) and refit the view. */
  setZoom(z: number): void {
    if (Math.abs(z - this.zoom) < 0.001) return;
    this.zoom = z;
    this.resize(this.cssW, this.cssH);
  }

  snap(x: number, y: number, bounds: CamBounds | null): void {
    const c = this.clamp(x, y, bounds);
    this.x = c.x;
    this.y = c.y;
    this.lookX = 0;
    this.lookY = 0;
    this.slide = null;
    this.snapped = true;
  }

  /** Start a slide to a new room (the target is applied on the next update). */
  roomChanged(): void {
    if (!this.snapped) return;
    this.slide = { fromX: this.x, fromY: this.y, t: 0, dur: 0.45 };
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number, target: { x: number; y: number }, vel: { x: number; y: number }, facing: number, grounded: boolean, bounds: CamBounds | null): void {
    this.time += dt;
    // Look-ahead leads in the direction of travel so the player sees what is coming.
    const side = this.view === "side";
    const leadX = side ? Math.max(-1, Math.min(1, vel.x / 8)) * 3.2 + facing * 0.8 : Math.max(-1, Math.min(1, vel.x / 6)) * 2;
    const leadY = side ? (vel.y > 10 ? Math.min(3, (vel.y - 10) * 0.25) : 0) : Math.max(-1, Math.min(1, vel.y / 6)) * 1.6;
    const kl = 1 - Math.exp(-dt * 2.5);
    this.lookX += (leadX - this.lookX) * kl;
    this.lookY += (leadY - this.lookY) * kl;
    // Side view frames the player a little below centre so more of the way ahead is visible.
    let wantX = target.x + this.lookX;
    // Side view puts the ground line about 72% down the frame, so sky, backdrops and the level above
    // fill the view; with open space below (a drop, a lower tier) it frames lower to show it.
    let wantY = target.y + this.lookY - (side ? this.viewH * (0.12 + 0.1 * this.solidBelow) : 0.4);
    // Dead zone: small moves around the centre don't move the camera.
    const dzX = side ? 1.2 : 0.9, dzY = side ? 1.6 : 0.9;
    const dx = wantX - this.x, dy = wantY - this.y;
    wantX = Math.abs(dx) > dzX ? wantX - Math.sign(dx) * dzX : this.x;
    wantY = Math.abs(dy) > dzY ? wantY - Math.sign(dy) * dzY : this.y;
    const c = this.clamp(wantX, wantY, bounds);
    if (this.slide) {
      this.slide.t += dt;
      const k = easeInOut(Math.min(1, this.slide.t / this.slide.dur));
      this.x = this.slide.fromX + (c.x - this.slide.fromX) * k;
      this.y = this.slide.fromY + (c.y - this.slide.fromY) * k;
      if (this.slide.t >= this.slide.dur) this.slide = null;
    } else {
      // Vertical follow is lazier in the air so jumps don't bounce the view.
      const kx = 1 - Math.exp(-dt * 6);
      const ky = 1 - Math.exp(-dt * (side && !grounded && target.y < this.y + 3 ? 2.2 : 6));
      this.x += (c.x - this.x) * kx;
      this.y += (c.y - this.y) * ky;
      const cc = this.clamp(this.x, this.y, bounds);
      this.x = cc.x;
      this.y = cc.y;
    }
    // Trauma shake: offset grows with trauma squared, decays over time.
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma;
    const t = this.time * 22;
    this.sx = noise1(t, 1) * s * 0.55;
    this.sy = noise1(t, 2) * s * 0.55;
    this.rot = noise1(t, 3) * s * 0.035;
  }

  clamp(x: number, y: number, b: CamBounds | null): { x: number; y: number } {
    if (!b) return { x, y };
    const hw = this.viewW / 2, hh = this.viewH / 2;
    const cx = b.w <= this.viewW ? b.x + b.w / 2 : Math.max(b.x + hw, Math.min(b.x + b.w - hw, x));
    const cy = b.h <= this.viewH ? b.y + b.h / 2 : Math.max(b.y + hh, Math.min(b.y + b.h - hh, y));
    return { x: cx, y: cy };
  }

  /** Left/top of the view in tiles, including shake. */
  get left(): number {
    return this.x + this.sx - this.viewW / 2;
  }
  get top(): number {
    return this.y + this.sy - this.viewH / 2;
  }
}

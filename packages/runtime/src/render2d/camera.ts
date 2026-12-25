import type { FlatCameraFeel } from "@gen/spec";
import { noise1 } from "../assets/hash";
import { FEEL_FX } from "./feel2d";

export interface CamBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FLOOR_MARGIN = 0.12;
export const SHORT_ROOM = 1.25;

export const FLOOR_FIX = { on: true };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Camera {
  x = 0;
  y = 0;
  viewW = 26;
  viewH = 14.6;
  ppt = 48;
  trauma = 0;
  solidBelow = 1;
  sx = 0;
  sy = 0;
  rot = 0;
  private lookX = 0;
  private lookY = 0;
  private slide: { fromX: number; fromY: number; t: number; dur: number } | null = null;
  private time = 0;
  private snapped = false;
  hudBottom = 0;
  limit: CamBounds | null = null;
  zoom = 1;
  weight = 1;
  roll = 0;
  feel: FlatCameraFeel | null = null;
  private dip = 0;
  private cssW = 960;
  private cssH = 540;

  constructor(private view: "side" | "top") {}

  setView(v: "side" | "top"): void {
    this.view = v;
  }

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

  roomChanged(): void {
    if (!this.snapped) return;
    this.slide = { fromX: this.x, fromY: this.y, t: 0, dur: 0.45 };
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  land(strength = 1): void {
    if (this.feel) this.dip = Math.min(FEEL_FX.dip.max, this.dip + this.feel.land * strength);
  }

  private follow(dt: number, target: { x: number; y: number }, vel: { x: number; y: number }, facing: number, grounded: boolean, bounds: CamBounds | null, F: FlatCameraFeel, dir: number): void {
    const side = this.view === "side";
    const unit = (v: number, top: number) => Math.max(-1, Math.min(1, v / top));
    const leadX = side ? unit(vel.x, 8) * F.lead.run + facing * F.lead.face : unit(vel.x, 6) * F.lead.run + Math.cos(dir) * F.lead.face;
    const leadY = side ? (vel.y > 10 ? Math.min(3, (vel.y - 10) * 0.25) : 0) : unit(vel.y, 6) * F.lead.run * 0.8 + Math.sin(dir) * F.lead.face * 0.8;
    const kl = 1 - Math.exp(-dt * F.lead.rate);
    this.lookX += (leadX - this.lookX) * kl;
    this.lookY += (leadY - this.lookY) * kl;
    let wantX = target.x + this.lookX;
    let wantY = target.y + this.lookY - (side ? this.viewH * (0.12 + 0.1 * this.solidBelow) * this.weight : 0.4);
    const dx = wantX - this.x, dy = wantY - this.y;
    wantX = Math.abs(dx) > F.dead.x ? wantX - Math.sign(dx) * F.dead.x : this.x;
    wantY = Math.abs(dy) > F.dead.y ? wantY - Math.sign(dy) * F.dead.y : this.y;
    const c = this.clamp(wantX, wantY, bounds);
    if (this.slide) {
      this.slide.t += dt;
      const k = easeInOut(Math.min(1, this.slide.t / this.slide.dur));
      this.x = this.slide.fromX + (c.x - this.slide.fromX) * k;
      this.y = this.slide.fromY + (c.y - this.slide.fromY) * k;
      if (this.slide.t >= this.slide.dur) this.slide = null;
    } else {
      const kx = 1 - Math.exp(-dt * F.follow.x);
      const ky = 1 - Math.exp(-dt * (side && !grounded && target.y < this.y + 3 ? F.follow.air : F.follow.y));
      this.x += (c.x - this.x) * kx;
      this.y += (c.y - this.y) * ky;
      const cc = this.clamp(this.x, this.y, bounds);
      this.x = cc.x;
      this.y = cc.y;
    }
    this.trauma = Math.max(0, this.trauma - dt * F.shake.decay);
    this.dip *= Math.exp(-dt * FEEL_FX.dip.decay);
    const s = this.trauma * this.trauma;
    const t = this.time * 22;
    this.sx = noise1(t, 1) * s * 0.55 * F.shake.amp;
    this.sy = noise1(t, 2) * s * 0.55 * F.shake.amp + this.dip;
    this.rot = noise1(t, 3) * s * 0.035 * F.shake.turn;
    if (this.roll) this.rot += this.roll;
  }

  update(dt: number, target: { x: number; y: number }, vel: { x: number; y: number }, facing: number, grounded: boolean, bounds: CamBounds | null, dir = 0): void {
    this.time += dt;
    if (this.feel) {
      this.follow(dt, target, vel, facing, grounded, bounds, this.feel, dir);
      return;
    }
    const side = this.view === "side";
    const leadX = side ? Math.max(-1, Math.min(1, vel.x / 8)) * 3.2 + facing * 0.8 : Math.max(-1, Math.min(1, vel.x / 6)) * 2;
    const leadY = side ? (vel.y > 10 ? Math.min(3, (vel.y - 10) * 0.25) : 0) : Math.max(-1, Math.min(1, vel.y / 6)) * 1.6;
    const kl = 1 - Math.exp(-dt * 2.5);
    this.lookX += (leadX - this.lookX) * kl;
    this.lookY += (leadY - this.lookY) * kl;
    let wantX = target.x + this.lookX;
    let wantY = target.y + this.lookY - (side ? this.viewH * (0.12 + 0.1 * this.solidBelow) * this.weight : 0.4);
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
      const kx = 1 - Math.exp(-dt * 6);
      const ky = 1 - Math.exp(-dt * (side && !grounded && target.y < this.y + 3 ? 2.2 : 6));
      this.x += (c.x - this.x) * kx;
      this.y += (c.y - this.y) * ky;
      const cc = this.clamp(this.x, this.y, bounds);
      this.x = cc.x;
      this.y = cc.y;
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma;
    const t = this.time * 22;
    this.sx = noise1(t, 1) * s * 0.55;
    this.sy = noise1(t, 2) * s * 0.55;
    this.rot = noise1(t, 3) * s * 0.035;
    if (this.roll) this.rot += this.roll;
  }

  floorPad(b: CamBounds): number {
    if (this.view !== "side" || b.h > this.viewH * SHORT_ROOM || !FLOOR_FIX.on) return 0;
    const want = this.viewH * FLOOR_MARGIN + Math.max(0, this.hudBottom) / this.ppt;
    const room = this.limit ? this.limit.y + this.limit.h - (b.y + b.h) : want;
    return Math.max(0, Math.min(want, room));
  }

  clamp(x: number, y: number, b0: CamBounds | null): { x: number; y: number } {
    if (!b0) return { x, y };
    const pad = this.floorPad(b0);
    const b = pad > 0 ? { x: b0.x, y: b0.y, w: b0.w, h: b0.h + pad } : b0;
    const hw = this.viewW / 2, hh = this.viewH / 2;
    const cx = b.w <= this.viewW ? b.x + b.w / 2 : Math.max(b.x + hw, Math.min(b.x + b.w - hw, x));
    let cy = b.h <= this.viewH ? b.y + b.h / 2 : Math.max(b.y + hh, Math.min(b.y + b.h - hh, y));
    if (pad > 0 && b.h <= this.viewH && this.limit) cy = Math.max(b0.y + b0.h / 2, Math.min(cy, this.limit.y + this.limit.h - hh));
    return { x: cx, y: cy };
  }

  get left(): number {
    return this.x + this.sx - this.viewW / 2;
  }
  get top(): number {
    return this.y + this.sy - this.viewH / 2;
  }
}

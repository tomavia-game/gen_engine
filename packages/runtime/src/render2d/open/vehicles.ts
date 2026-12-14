/**
 * Vehicles in the 2D open world: the library's straight top-down frame (`top`,
 * drawn facing right) rotated by the heading, or until the art exists a clean
 * top-down shape in the vehicle's paint (car, van, bike, boat, mount, hover
 * craft). A contact shadow, interpolation between ticks, headlights and tail lights
 * after dark, a flashing light bar while the siren is on, and a burning look while
 * wrecking. Drawn in the entity layer, sorted by y with everyone else.
 */
import { Container, Sprite, Texture } from "pixi.js";
import { Flag, VEHICLE, type EntityView, type GameSpec } from "@gen/spec";
import { css, darken, lighten, mix } from "../../assets/color";
import type { AssetLibrary } from "../../assets/library";
import { makeCanvas } from "../../assets/procedural";
import { T, type SharedTextures } from "../context";
import type { Camera } from "../camera";
import type { LightLayer } from "../lighting";
import { vehiclePaint, vehicleTrim } from "./looks";
import { MOTION, isJump, limitTurn, prevAngle, prevPose, ticksSince } from "../../render3d/open/smooth";

/** Pixels per tile of the fallback vehicle canvases. */
const PX = 56;

interface Gfx {
  root: Container;
  body: Sprite;
  shadow: Sprite;
  px: number;
  py: number;
  pd: number;
  cx: number;
  cy: number;
  cd: number;
  tick: number;
  key: string;
  seen: boolean;
  burn: number;
  /** Drawn upright from the wreck art (three-quarter view), not rotated. */
  upright: boolean;
  /** The heading drawn last frame; undefined snaps (a new vehicle, a teleport). */
  hd?: number;
}

export interface VehicleArt {
  tex: Texture;
  /** Length and width in tiles. */
  len: number;
  wid: number;
  placeholder: boolean;
}

export class VehicleLayer {
  private gfx = new Map<number, Gfx>();
  private time = 0;
  private kinds = new Map<string, { kind: string; tags: string; siren: boolean }>();

  constructor(private spec: GameSpec, private lib: AssetLibrary, private tex: SharedTextures, private layer: Container) {
    for (const v of spec.vehicles ?? []) this.kinds.set(v.id, { kind: v.kind, tags: v.look.tags, siren: v.siren });
  }

  /** Sync vehicle entities; `night` 0..1 turns lights on. Returns nothing; adds lights to `lights`. */
  sync(entities: readonly EntityView[], tick: number, alpha: number, dt: number, night: number, cam: Camera, lights: LightLayer): void {
    this.time += dt;
    for (const g of this.gfx.values()) g.seen = false;
    for (const e of entities) {
      if (e.kind !== "vehicle") continue;
      let g = this.gfx.get(e.id);
      if (!g) {
        g = this.make(e);
        this.gfx.set(e.id, g);
      }
      g.seen = true;
      if (tick !== g.tick) {
        // From the pose one tick back, even when this frame ran several steps (render3d/open/smooth.ts).
        const n = g.tick < 0 ? 1 : ticksSince(g.tick, tick);
        const jump = isJump(Math.hypot(e.x - g.cx, e.y - g.cy), n);
        g.px = jump ? e.x : prevPose(g.cx, e.x, n);
        g.py = jump ? e.y : prevPose(g.cy, e.y, n);
        g.pd = jump ? e.dir : prevAngle(g.cd, e.dir, n);
        if (jump) g.hd = undefined;
        g.cx = e.x;
        g.cy = e.y;
        g.cd = e.dir;
        g.tick = tick;
      }
      const key = this.artKey(e);
      if (key !== g.key) this.applyArt(g, e);
      const x = g.px + (g.cx - g.px) * alpha;
      const y = g.py + (g.cy - g.py) * alpha;
      // The drawn heading turns no faster than MOTION.maxDrawnTurn: a wall glance swings, never snaps.
      const d = (g.hd = limitTurn(g.hd, g.pd + angleDelta(g.pd, g.cd) * alpha, ((MOTION.maxDrawnTurn * Math.PI) / 180) * dt));
      g.root.position.set(x * T, y * T);
      g.root.zIndex = y * T + 1;
      g.body.rotation = g.upright ? 0 : d;
      g.shadow.rotation = g.upright ? 0 : d;
      const visible = x > cam.left - 4 && x < cam.left + cam.viewW + 4 && y > cam.top - 4 && y < cam.top + cam.viewH + 4;
      g.root.visible = visible;
      if (!visible) continue;
      this.effects(g, e, x, y, d, night, cam, lights, dt);
    }
    for (const [id, g] of this.gfx) {
      if (g.seen) continue;
      g.root.destroy({ children: true });
      this.gfx.delete(id);
    }
  }

  private make(e: EntityView): Gfx {
    const root = new Container();
    const shadow = new Sprite(this.tex.shadow);
    shadow.anchor.set(0.5);
    shadow.alpha = 0.55;
    shadow.tint = 0x000000;
    const body = new Sprite(Texture.EMPTY);
    body.anchor.set(0.5);
    root.addChild(shadow, body);
    this.layer.addChild(root);
    const g: Gfx = { root, body, shadow, px: e.x, py: e.y, pd: e.dir, cx: e.x, cy: e.y, cd: e.dir, tick: -1, key: "", seen: true, burn: 0, upright: false };
    this.applyArt(g, e);
    return g;
  }

  private artKey(e: EntityView): string {
    // Rider shown on bikes and mounts while someone drives; the library frame may load later.
    const wreck = e.hp <= 0 && e.maxHp > 0 ? (this.wreck(e.ref) ? "w" : "b") : "";
    return `${e.ref}|${e.flags & Flag.Driving ? 1 : 0}|${wreck}|${this.lib.has(`vehicle:${e.ref}`) ? this.lib.visual(`vehicle:${e.ref}`, "", () => emptyArt()).placeholder : "x"}`;
  }

  /** The burnt-out frame for a vehicle's size class (front three-quarter view, bottom pivot), or null. */
  private wreck(ref: string): { tex: Texture; ax: number; ay: number } | null {
    const kind = this.kinds.get(ref)?.kind ?? "car";
    const cls = kind === "heavy" || kind === "cart" ? "heavy" : kind === "bike" ? "bike" : "car";
    const key = `vehicle:_wreck_${cls}`;
    if (!this.lib.has(key)) return null;
    const v = this.lib.visual(key, `ph:wreck:${cls}`, () => emptyArt());
    if (v.placeholder) return null;
    return v.frames.wreck?.[0] ?? v.frames.idle?.[0] ?? null;
  }

  private applyArt(g: Gfx, e: EntityView): void {
    g.key = this.artKey(e);
    const info = this.kinds.get(e.ref);
    const size = VEHICLE.kind[(info?.kind ?? "car") as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const wreck = e.hp <= 0 && e.maxHp > 0 ? this.wreck(e.ref) : null;
    g.upright = !!wreck;
    if (wreck) {
      g.body.texture = wreck.tex;
      g.body.anchor.set(wreck.ax, wreck.ay);
      const k = (size.w * T) / wreck.tex.width;
      g.body.scale.set(k);
      g.body.position.set(0, size.h * 0.5 * T);
      g.shadow.scale.set(((size.w + 0.3) * T) / 128, ((size.h + 0.4) * T) / 128);
      g.shadow.position.set(0, size.h * 0.35 * T);
      return;
    }
    g.body.anchor.set(0.5);
    g.body.position.set(0, 0);
    const art = this.art(e.ref, (e.flags & Flag.Driving) !== 0);
    g.body.texture = art.tex;
    const k = (art.len * T) / art.tex.width;
    g.body.scale.set(k, (art.wid * T) / art.tex.height);
    g.shadow.scale.set(((art.len + 0.3) * T) / 128, ((art.wid + 0.25) * T) / 128);
    g.shadow.position.set(0.12 * T, 0.18 * T);
  }

  /** The library's top frame, or a drawn fallback, with its size in tiles. */
  art(ref: string, driven: boolean): VehicleArt {
    const info = this.kinds.get(ref) ?? { kind: "car", tags: ref, siren: false };
    const size = VEHICLE.kind[info.kind as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const v = this.lib.has(`vehicle:${ref}`) ? this.lib.visual(`vehicle:${ref}`, `ph:veh:${ref}`, () => emptyArt()) : null;
    const top = v && !v.placeholder ? v.frames.top?.[0] : undefined;
    if (top) return { tex: top.tex, len: size.w, wid: size.w * (top.tex.height / top.tex.width), placeholder: false };
    const rider = driven && (info.kind === "bike" || info.kind === "mount");
    const tex = this.lib.canvasTexture(`ow-veh:${ref}:${rider}`, () => vehicleCanvas(info.kind, vehiclePaint(info.tags, ref), vehicleTrim(info.tags), info.siren, size.w, size.h, rider));
    return { tex, len: size.w, wid: size.h, placeholder: true };
  }

  private effects(g: Gfx, e: EntityView, x: number, y: number, d: number, night: number, cam: Camera, lights: LightLayer, dt: number): void {
    const info = this.kinds.get(e.ref);
    const size = VEHICLE.kind[(info?.kind ?? "car") as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const fx = Math.cos(d), fy = Math.sin(d);
    const wrecking = (e.flags & Flag.Wrecking) !== 0;
    g.burn = wrecking ? Math.min(1, g.burn + dt) : Math.max(0, g.burn - dt);
    g.body.tint = wrecking && !g.upright ? mix(0xffffff, 0x3a2a26, 0.65) : 0xffffff;
    if (wrecking) {
      const f = 0.75 + 0.25 * Math.sin(this.time * 23 + e.id);
      lights.add(cam, x, y, 2.6 * f, 0xff7a2a, 0.9, 1, 1);
    }
    const engines = info?.kind !== "mount" && info?.kind !== "cart";
    if (night > 0.05 && engines && !wrecking && (e.flags & Flag.Driving || e.flags & Flag.Owned)) {
      const half = size.w / 2;
      // Headlights: a bright pair at the nose and a wide pool ahead.
      lights.add(cam, x + fx * (half + 0.3), y + fy * (half + 0.3), 1.6, 0xfff2cc, night, 0, 0.8);
      lights.add(cam, x + fx * (half + 3.4), y + fy * (half + 3.4), 4.4, 0xfff2cc, night, 0, 0.5);
      lights.add(cam, x + fx * (half + 1.6), y + fy * (half + 1.6), 2.4, 0xfff2cc, night, 0, 0.3);
      lights.add(cam, x - fx * (half + 0.1), y - fy * (half + 0.1), 0.9, 0xff3a2a, 0.8 * night, 0, 1);
    }
    if (e.flags & Flag.Siren) {
      const on = Math.floor(this.time * 6) % 2 === 0;
      lights.add(cam, x - fy * 0.3, y + fx * 0.3, 2.2, on ? 0xff3040 : 0x3060ff, 0.95, 0, 1.2);
    }
  }

  /** Where a vehicle was drawn last frame (tiles, radians), or null. */
  pose(id: number): { x: number; y: number; dir: number } | null {
    const g = this.gfx.get(id);
    return g ? { x: g.root.position.x / T, y: g.root.position.y / T, dir: g.body.rotation } : null;
  }

  get count(): number {
    return this.gfx.size;
  }

  clear(): void {
    for (const g of this.gfx.values()) if (!g.root.destroyed) g.root.destroy({ children: true });
    this.gfx.clear();
  }
}

function angleDelta(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function emptyArt() {
  const [c] = makeCanvas(2, 2);
  return { canvas: c, frames: { idle: [{ x: 0, y: 0, w: 2, h: 2, px: 1, py: 1 }] }, tiles: 1, facing: "none" as const };
}

/**
 * A top-down vehicle facing right (+x), `len` by `wid` tiles: body in the paint
 * colour with a darker outline, glass, roof, wheels; a stripe in the trim colour; a
 * light bar on siren vehicles. Boats get a hull, mounts a body and head, bikes a
 * narrow frame (with a rider while driven).
 */
export function vehicleCanvas(kind: string, paint: number, trim: number | null, siren: boolean, len: number, wid: number, rider: boolean): HTMLCanvasElement {
  const W = Math.round(len * PX), H = Math.round(wid * PX);
  const [c, g] = makeCanvas(W, H);
  const out = css(darken(paint, 0.6));
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  g.lineJoin = "round";
  if (kind === "boat") {
    g.beginPath();
    g.moveTo(W - 2, H / 2);
    g.quadraticCurveTo(W * 0.7, 2, W * 0.25, 3);
    g.lineTo(4, 6);
    g.lineTo(4, H - 6);
    g.lineTo(W * 0.25, H - 3);
    g.quadraticCurveTo(W * 0.7, H - 2, W - 2, H / 2);
    g.fillStyle = css(paint);
    g.fill();
    g.strokeStyle = out;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = css(lighten(paint, 0.55));
    rr(W * 0.18, H * 0.22, W * 0.45, H * 0.56, 6);
    g.fill();
    g.fillStyle = css(0x2a3a4a, 0.8);
    rr(W * 0.5, H * 0.3, W * 0.12, H * 0.4, 3);
    g.fill();
    return c;
  }
  if (kind === "mount") {
    g.fillStyle = css(paint);
    g.strokeStyle = out;
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(W * 0.45, H / 2, W * 0.32, H * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(W * 0.86, H / 2, W * 0.12, H * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = css(darken(paint, 0.4));
    g.fillRect(W * 0.05, H / 2 - 3, W * 0.12, 6);
    if (rider) riderDot(g, W * 0.45, H / 2, H * 0.32);
    return c;
  }
  if (kind === "bike") {
    g.fillStyle = "#1c1c20";
    rr(2, H * 0.36, W * 0.24, H * 0.28, 5);
    g.fill();
    rr(W - W * 0.26, H * 0.36, W * 0.24, H * 0.28, 5);
    g.fill();
    g.fillStyle = css(paint);
    g.strokeStyle = out;
    g.lineWidth = 3;
    rr(W * 0.16, H * 0.22, W * 0.66, H * 0.56, H * 0.2);
    g.fill();
    g.stroke();
    g.fillStyle = "#30323a";
    g.fillRect(W * 0.78, 3, 5, H - 6);
    if (rider) riderDot(g, W * 0.45, H / 2, H * 0.34);
    return c;
  }
  const hover = kind === "hover";
  // Wheels under the body.
  if (!hover) {
    g.fillStyle = "#18181c";
    for (const wx of [0.14, 0.7]) for (const wy of [0, 1]) rr(W * wx, wy ? H - H * 0.14 : 0, W * 0.17, H * 0.14, 3), g.fill();
  }
  // Body.
  const inset = hover ? H * 0.12 : H * 0.07;
  g.fillStyle = css(paint);
  g.strokeStyle = out;
  g.lineWidth = 4;
  rr(3, inset, W - 6, H - 2 * inset, H * 0.28);
  g.fill();
  g.stroke();
  // Highlight along the top edge (light from the north-west).
  g.fillStyle = css(0xffffff, 0.16);
  rr(8, inset + 3, W - 16, (H - 2 * inset) * 0.3, H * 0.2);
  g.fill();
  if (trim !== null) {
    g.fillStyle = css(trim);
    if (siren) {
      // Police: light doors.
      g.fillRect(W * 0.32, inset + 2, W * 0.32, H - 2 * inset - 4);
    } else {
      g.fillRect(6, H / 2 - H * 0.07, W - 12, H * 0.14);
    }
  }
  const heavy = kind === "heavy";
  const cabin = heavy ? [W * 0.62, W * 0.26] : [W * 0.26, W * 0.5];
  // Windscreen and rear window, then the roof.
  g.fillStyle = css(0x24303c, 0.92);
  rr(cabin[0]! + cabin[1]! - W * 0.02, inset + H * 0.1, W * 0.1, H - 2 * inset - H * 0.2, 4);
  g.fill();
  if (!heavy) {
    rr(cabin[0]! - W * 0.04, inset + H * 0.12, W * 0.07, H - 2 * inset - H * 0.24, 4);
    g.fill();
  }
  g.fillStyle = css(heavy ? lighten(paint, 0.12) : darken(paint, 0.08));
  rr(cabin[0]!, inset + H * 0.12, cabin[1]! - W * 0.03, H - 2 * inset - H * 0.24, 6);
  g.fill();
  if (heavy) {
    // Cargo box seams.
    g.strokeStyle = css(darken(paint, 0.25));
    g.lineWidth = 2;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(W * 0.06 + k * W * 0.13, inset + 4);
      g.lineTo(W * 0.06 + k * W * 0.13, H - inset - 4);
      g.stroke();
    }
  }
  if (siren) {
    const cx = cabin[0]! + cabin[1]! * 0.45;
    g.fillStyle = "#e8303a";
    g.fillRect(cx - 5, inset + H * 0.18, 10, (H - 2 * inset) * 0.32);
    g.fillStyle = "#3a6aff";
    g.fillRect(cx - 5, H / 2, 10, (H - 2 * inset) * 0.32);
  }
  // Head and tail lamps.
  g.fillStyle = "#fff6d0";
  for (const wy of [inset + 5, H - inset - 11]) g.fillRect(W - 9, wy, 5, 6);
  g.fillStyle = "#c8202a";
  for (const wy of [inset + 5, H - inset - 11]) g.fillRect(4, wy, 4, 6);
  if (hover) {
    g.strokeStyle = css(0x9ae0ff, 0.8);
    g.lineWidth = 3;
    rr(1, 1, W - 2, H - 2, H * 0.3);
    g.stroke();
  }
  return c;
}

function riderDot(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.fillStyle = "#3a3440";
  g.beginPath();
  g.ellipse(x, y, r * 0.9, r * 1.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e8e4dc";
  g.beginPath();
  g.arc(x + r * 0.35, y, r * 0.62, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#1a1820";
  g.lineWidth = 3;
  g.stroke();
}

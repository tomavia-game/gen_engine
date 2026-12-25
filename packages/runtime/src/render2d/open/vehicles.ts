import { Container, Sprite, Texture } from "pixi.js";
import { Flag, VEHICLE, type EntityView, type GameSpec } from "@gen/spec";
import type { Tones } from "@gen/design";
import { streetVehicle } from "../../drawn/streets";
import { css, darken, lighten } from "../../assets/color";
import { CharCache } from "../../assets/derive";
import { rng } from "../../assets/hash";
import type { AssetLibrary } from "../../assets/library";
import { makeCanvas } from "../../assets/procedural";
import { T, type SharedTextures } from "../context";
import type { Camera } from "../camera";
import type { LightLayer } from "../lighting";
import { vehiclePaint, vehicleTrim } from "./looks";
import type { VehInfo, VehSink } from "./vehfx";
import { FULL_FX_VEHICLES, GONE_FADE_S, WRECK_SHRINK, burns, emitOnTime, fullFxSet, mountDown, vehLook, wreckArt2d, type BodyMode, type TopLayout, type VehLook, type Wreck2Source } from "./wreck2d";
import { MOTION, isJump, limitTurn, prevAngle, prevPose, ticksSince } from "../../render3d/open/smooth";
import { bakeAhead, farFlames, flamePlan, smoulder, stageDepth } from "../../render3d/open/wreckPlan";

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
  upright: boolean;
  id: number;
  ref: string;
  kind: string;
  x: number;
  y: number;
  d: number;
  speed: number;
  len: number;
  wid: number;
  look: VehLook | null;
  mode: BodyMode;
  wreckAge: number;
  baked: boolean;
  charWait: number;
  prebaked: boolean;
  fade: number;
  acc: { smoke: number; flame: number; spark: number };
  hd?: number;
}

export interface VehicleArt {
  tex: Texture;
  len: number;
  wid: number;
  placeholder: boolean;
}

const rnd = rng(311);
const WRECK_SMOKE_2D = 0x8a8682;

const TRICKLE = 0.25;

export class VehicleLayer {
  private gfx = new Map<number, Gfx>();
  private time = 0;
  private kinds = new Map<string, { kind: string; tags: string; siren: boolean }>();
  private chars = new CharCache<Texture>((c) => Texture.from(c), (t) => t.destroy(true));
  private cands: { id: number; d: number }[] = [];
  private full = new Set<number>();
  private quality: "low" | "high";
  sky: ((x: number, y: number) => boolean) | null = null;
  drawn: { tones: Tones; paint(color: number): number } | null = null;

  constructor(private spec: GameSpec, private lib: AssetLibrary, private tex: SharedTextures, private layer: Container, private fx: VehSink | null = null, quality: "low" | "high" = "high") {
    for (const v of spec.vehicles ?? []) this.kinds.set(v.id, { kind: v.kind, tags: v.look.tags, siren: v.siren });
    this.quality = quality;
  }

  sync(entities: readonly EntityView[], tick: number, alpha: number, dt: number, night: number, cam: Camera, lights: LightLayer): void {
    this.time += dt;
    this.chars.pump();
    for (const g of this.gfx.values()) g.seen = false;
    this.cands.length = 0;
    for (const e of entities) {
      if (e.kind !== "vehicle") continue;
      let g = this.gfx.get(e.id);
      if (!g) {
        g = this.make(e);
        this.gfx.set(e.id, g);
      }
      g.seen = true;
      if (tick !== g.tick) {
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
      this.stage(g, e, dt);
      if (!g.prebaked && g.look && bakeAhead(g.kind, g.look.stage)) {
        g.prebaked = true;
        this.charredArt(e.ref, this.art(e.ref, (e.flags & Flag.Driving) !== 0));
      }
      const key = this.artKey(e, g.mode);
      if (key !== g.key || (g.charWait >= 0 && g.charWait !== this.chars.version)) this.applyArt(g, e);
      const x = g.px + (g.cx - g.px) * alpha;
      const y = g.py + (g.cy - g.py) * alpha;
      const d = (g.hd = limitTurn(g.hd, g.pd + angleDelta(g.pd, g.cd) * alpha, ((MOTION.maxDrawnTurn * Math.PI) / 180) * dt));
      g.root.position.set(x * T, y * T);
      g.root.zIndex = y * T + 1;
      g.body.rotation = g.upright ? 0 : d;
      g.shadow.rotation = g.upright ? 0 : d;
      g.shadow.visible = !this.sky?.(x, y);
      const visible = x > cam.left - 4 && x < cam.left + cam.viewW + 4 && y > cam.top - 4 && y < cam.top + cam.viewH + 4;
      g.root.visible = visible && !mountDown(g.kind, e);
      this.track(g, x, y, d, e);
      if (!visible) continue;
      const sfx = g.look!.fx;
      if (sfx.smoke > 0 || sfx.flames > 0 || sfx.sparks > 0) this.cands.push({ id: e.id, d: Math.hypot(x - (cam.left + cam.viewW / 2), y - (cam.top + cam.viewH / 2)) });
      this.effects(g, e, x, y, d, night, cam, lights, dt);
    }
    this.full = fullFxSet(this.cands, FULL_FX_VEHICLES);
    for (const [id, g] of this.gfx) {
      if (g.seen) continue;
      if (g.mode === "wreck" && g.fade < 0) g.fade = GONE_FADE_S;
      if (g.fade > 0) {
        g.fade -= dt;
        g.root.alpha = Math.max(0, g.fade / GONE_FADE_S);
        if (g.fade > 0) continue;
      }
      g.root.destroy({ children: true });
      this.gfx.delete(id);
    }
  }

  private stage(g: Gfx, e: EntityView, dt: number): void {
    const was = g.look?.stage;
    g.wreckAge = was === "wreck" ? g.wreckAge + dt : 0;
    g.look = vehLook(e, g.wreckAge, this.quality, g.baked, g.kind);
    g.mode = g.look.mode;
    if (g.look.stage === "wreck" && was === undefined) this.fx?.scorch(e.x, e.y, Math.max(g.len, 1.2) * 0.6);
  }

  private track(g: Gfx, x: number, y: number, d: number, e: EntityView): void {
    g.x = x;
    g.y = y;
    g.d = d;
    g.speed = Math.hypot(e.vx, e.vy);
  }

  info(id: number | undefined, x?: number, y?: number): VehInfo | null {
    let g = id !== undefined ? this.gfx.get(id) : undefined;
    if (!g && x !== undefined && y !== undefined) {
      let bd = 2.25;
      for (const c of this.gfx.values()) {
        if (c.look?.stage !== "burning") continue;
        const dd = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (dd < bd) (bd = dd), (g = c);
      }
    }
    return g ? { x: g.x, y: g.y, dir: g.d, len: g.len, wid: g.wid, speed: g.speed, animal: !burns(g.kind) } : null;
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
    const kind = this.kinds.get(e.ref)?.kind ?? "car";
    const g: Gfx = {
      root, body, shadow, px: e.x, py: e.y, pd: e.dir, cx: e.x, cy: e.y, cd: e.dir, tick: -1, key: "", seen: true, upright: false,
      id: e.id, ref: e.ref, kind, x: e.x, y: e.y, d: e.dir, speed: 0, len: 1.9, wid: 1, look: null, mode: "paint", wreckAge: 0, baked: true, charWait: -1, prebaked: false, fade: -1,
      acc: { smoke: 0, flame: 0, spark: 0 },
    };
    this.stage(g, e, 0);
    this.applyArt(g, e);
    return g;
  }

  private layout(key: string): TopLayout {
    if (!this.lib.has(key)) return null;
    const a = this.lib.pool(key)[0];
    if (!a) return null;
    return a.frames.top?.length ? "top" : "single";
  }

  private wreckPick(ref: string): { source: Wreck2Source; key?: string; loaded: boolean } {
    const kind = this.kinds.get(ref)?.kind ?? "car";
    const own = this.lib.has(`vehicle:${ref}`) ? this.lib.pool(`vehicle:${ref}`)[0] : undefined;
    const pick = wreckArt2d(ref, kind, !!own?.frames.top?.length, (k) => this.layout(k), !!own && !own.frames.top?.length);
    const loaded = pick.key ? !this.lib.visual(pick.key, `ph:wreck:${pick.key}`, () => emptyArt()).placeholder : true;
    return { ...pick, loaded };
  }

  private artKey(e: EntityView, mode: BodyMode): string {
    const w = mode === "wreck" ? this.wreckPick(e.ref) : null;
    const wk = w ? `${w.source}:${w.loaded ? 1 : 0}` : "";
    return `${e.ref}|${e.flags & Flag.Driving ? 1 : 0}|${mode}|${wk}|${this.lib.has(`vehicle:${e.ref}`) ? this.lib.visual(`vehicle:${e.ref}`, "", () => emptyArt()).placeholder : "x"}`;
  }

  private single(key: string): { tex: Texture; ax: number; ay: number } | null {
    const v = this.lib.visual(key, `ph:wreck:${key}`, () => emptyArt());
    if (v.placeholder) return null;
    return v.frames.wreck?.[0] ?? v.frames.idle?.[0] ?? null;
  }

  private charred(id: string, t: Texture): Texture | null {
    const img = t.source?.resource as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!img || !img.width) return null;
    const f = t.frame;
    const out = this.chars.want(id, img, { x: f.x, y: f.y, w: f.width, h: f.height });
    if (out === undefined) this.waiting = true;
    return out ?? null;
  }

  private waiting = false;

  private applyArt(g: Gfx, e: EntityView): void {
    g.key = this.artKey(e, g.mode);
    this.waiting = false;
    this.place(g, e);
    g.charWait = this.waiting ? this.chars.version : -1;
    if (this.waiting) g.baked = false;
  }

  private place(g: Gfx, e: EntityView): void {
    const info = this.kinds.get(e.ref);
    const size = VEHICLE.kind[(info?.kind ?? "car") as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const driven = (e.flags & Flag.Driving) !== 0;
    g.upright = false;
    g.baked = true;
    g.body.anchor.set(0.5);
    g.body.position.set(0, 0);
    let art = this.art(e.ref, driven);
    let shrink = 1;
    if (g.mode === "wreck") {
      shrink = WRECK_SHRINK;
      const w = this.wreckPick(e.ref);
      const single = w.source === "single" && w.key ? this.single(w.key) : null;
      if (single) {
        g.upright = true;
        g.body.texture = single.tex;
        g.body.anchor.set(single.ax, single.ay);
        g.body.scale.set((size.w * T) / single.tex.width);
        g.body.position.set(0, size.h * 0.5 * T);
        g.shadow.scale.set(((size.w + 0.3) * T) / 128, ((size.h + 0.4) * T) / 128);
        g.shadow.position.set(0, size.h * 0.35 * T);
        g.len = size.w;
        g.wid = size.h;
        return;
      }
      const top = (w.source === "own" || w.source === "class") && w.key ? this.lib.visual(w.key, `ph:wreck:${w.key}`, () => emptyArt()) : null;
      const f = top && !top.placeholder ? top.frames.top?.[0] : undefined;
      if (f) art = { tex: f.tex, len: size.w, wid: size.w * (f.tex.height / f.tex.width), placeholder: false };
      else art = this.charredArt(e.ref, art);
    } else if (g.mode === "charred") {
      art = this.charredArt(e.ref, art);
    }
    if (g.mode !== "paint" && art.placeholder) g.baked = false;
    g.body.texture = art.tex;
    g.body.scale.set((art.len * T * shrink) / art.tex.width, (art.wid * T * shrink) / art.tex.height);
    g.shadow.scale.set(((art.len * shrink + 0.3) * T) / 128, ((art.wid * shrink + 0.25) * T) / 128);
    g.shadow.position.set(0.12 * T, 0.18 * T);
    g.len = art.len;
    g.wid = art.wid;
  }

  private charredArt(ref: string, art: VehicleArt): VehicleArt {
    const v = !this.drawn && this.lib.has(`vehicle:${ref}`) ? this.lib.visual(`vehicle:${ref}`, `ph:veh:${ref}`, () => emptyArt()) : null;
    const id = art.placeholder ? `ow-veh:${ref}` : (v?.id ?? ref);
    const t = this.charred(id, art.tex);
    return t ? { ...art, tex: t, placeholder: false } : { ...art, placeholder: true };
  }

  art(ref: string, driven: boolean): VehicleArt {
    const info = this.kinds.get(ref) ?? { kind: "car", tags: ref, siren: false };
    const size = VEHICLE.kind[info.kind as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const v = this.drawn ? null : this.lib.has(`vehicle:${ref}`) ? this.lib.visual(`vehicle:${ref}`, `ph:veh:${ref}`, () => emptyArt()) : null;
    const top = v && !v.placeholder ? v.frames.top?.[0] : undefined;
    if (top) return { tex: top.tex, len: size.w, wid: size.w * (top.tex.height / top.tex.width), placeholder: false };
    const rider = driven && (info.kind === "bike" || info.kind === "mount");
    const tex = this.lib.canvasTexture(`ow-veh:${ref}:${rider}`, () => {
      const paint = vehiclePaint(info.tags, ref);
      return this.drawn ? streetVehicle(info.kind, css(this.drawn.paint(paint)), this.drawn.tones, info.siren, size.w, size.h, rider, PX) : vehicleCanvas(info.kind, paint, vehicleTrim(info.tags), info.siren, size.w, size.h, rider);
    });
    return { tex, len: size.w, wid: size.h, placeholder: true };
  }

  private effects(g: Gfx, e: EntityView, x: number, y: number, d: number, night: number, cam: Camera, lights: LightLayer, dt: number): void {
    const info = this.kinds.get(e.ref);
    const size = VEHICLE.kind[(info?.kind ?? "car") as keyof typeof VEHICLE.kind] ?? VEHICLE.kind.car;
    const fx = Math.cos(d), fy = Math.sin(d);
    const look = g.look!;
    const sfx = look.fx;
    g.body.tint = look.tint;
    this.night = night;
    this.damage(g, x, y, fx, fy, dt, cam, lights, stageDepth(look.stage, e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1));
    const engines = info?.kind !== "mount" && info?.kind !== "cart";
    if (night > 0.05 && engines && sfx.lamps && (e.flags & Flag.Driving || e.flags & Flag.Owned)) {
      const half = size.w / 2;
      lights.add(cam, x + fx * (half + 0.3), y + fy * (half + 0.3), 1.6, 0xfff2cc, night, 0, 0.8);
      lights.add(cam, x + fx * (half + 3.4), y + fy * (half + 3.4), 4.4, 0xfff2cc, night, 0, 0.5);
      lights.add(cam, x + fx * (half + 1.6), y + fy * (half + 1.6), 2.4, 0xfff2cc, night, 0, 0.3);
      lights.add(cam, x - fx * (half + 0.1), y - fy * (half + 0.1), 0.9, 0xff3a2a, 0.8 * night, 0, 1);
    }
    if (e.flags & Flag.Siren && sfx.lamps) {
      const on = Math.floor(this.time * 6) % 2 === 0;
      lights.add(cam, x - fy * 0.3, y + fx * 0.3, 2.2, on ? 0xff3040 : 0x3060ff, 0.95, 0, 1.2);
    }
  }

  private night = 0;

  private damage(g: Gfx, x: number, y: number, fx: number, fy: number, dt: number, cam: Camera, lights: LightLayer, depth: number): void {
    const s = g.look!.fx;
    const out = this.fx;
    if (s.light > 0) {
      const f = 0.8 + 0.2 * Math.sin(this.time * 23 + g.root.x) * Math.sin(this.time * 7.3);
      lights.add(cam, x, y, Math.min(4.5, s.light * 0.6) * f, 0xff7a2a, 0.9, 1, 1);
    }
    if (!out) return;
    const k = this.full.has(g.id) ? 1 : TRICKLE;
    const half = g.len * 0.5;
    const burning = s.flames > 20;
    const color = g.look!.stage === "wreck" ? WRECK_SMOKE_2D : s.smokeColor;
    const sg = g.look!.stage === "wreck" ? smoulder(g.wreckAge).glow : 0;
    if (sg > 0 && this.night > 0.05) lights.add(cam, x, y, Math.max(1.6, g.len * 0.9), 0xff8a40, Math.min(1, sg * 4) * this.night, 0.3, 1);
    const sm = emitOnTime(g.acc.smoke, s.smoke * k, dt);
    g.acc.smoke = sm.acc;
    for (let i = 0; i < sm.n; i++) {
      const along = burning ? (rnd() - 0.5) * g.len * 0.8 : half * 0.6;
      const vx = (rnd() - 0.5) * 0.4;
      if (!out.puffArt?.(x + fx * along, y + fy * along, color, s.smokeSize * 0.8, s.smokeSize * 1.9, s.smokeLife, s.smokeAlpha, vx, -s.smokeRise))
        out.puff(x + fx * along, y + fy * along, color, s.smokeSize * 0.8, s.smokeSize * 1.9, s.smokeLife, s.smokeAlpha, vx, -s.smokeRise);
    }
    let painted = false;
    if (s.flames > 0 && out.flameArt) {
      const plan = flamePlan(g.look!.stage, depth, g.wreckAge, g.len, this.quality, g.id);
      for (const f of k === 1 ? plan : farFlames(plan)) {
        painted = out.flameArt(x + fx * g.len * f.along - fy * g.wid * f.side, y + fy * g.len * f.along + fx * g.wid * f.side + g.wid * 0.15, f.h * 0.85, f.phase, 1) || painted;
        if (!painted) break;
      }
    }
    const fl = emitOnTime(g.acc.flame, s.flames * k * (painted ? 0.25 : 1), dt);
    g.acc.flame = fl.acc;
    for (let i = 0; i < fl.n; i++) {
      const along = burning ? (rnd() - 0.5) * g.len * 0.85 : half * 0.6;
      const side = (rnd() - 0.5) * g.wid * (burning ? 0.8 : 0.4);
      out.flame(x + fx * along - fy * side, y + fy * along + fx * side - (painted ? 0.4 : 0), s.flameSize * (burning ? 0.55 : 0.9) * (painted ? 0.5 : 1));
    }
    const sp = emitOnTime(g.acc.spark, s.sparks * k, dt);
    g.acc.spark = sp.acc;
    for (let i = 0; i < sp.n; i++) out.sparks(x + fx * half * 0.6, y + fy * half * 0.6, 0xffb050, 3, 4);
  }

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
    this.chars.clear();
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
  if (!hover) {
    g.fillStyle = "#18181c";
    for (const wx of [0.14, 0.7]) for (const wy of [0, 1]) rr(W * wx, wy ? H - H * 0.14 : 0, W * 0.17, H * 0.14, 3), g.fill();
  }
  const inset = hover ? H * 0.12 : H * 0.07;
  g.fillStyle = css(paint);
  g.strokeStyle = out;
  g.lineWidth = 4;
  rr(3, inset, W - 6, H - 2 * inset, H * 0.28);
  g.fill();
  g.stroke();
  g.fillStyle = css(0xffffff, 0.16);
  rr(8, inset + 3, W - 16, (H - 2 * inset) * 0.3, H * 0.2);
  g.fill();
  if (trim !== null) {
    g.fillStyle = css(trim);
    if (siren) {
      g.fillRect(W * 0.32, inset + 2, W * 0.32, H - 2 * inset - 4);
    } else {
      g.fillRect(6, H / 2 - H * 0.07, W - 12, H * 0.14);
    }
  }
  const heavy = kind === "heavy";
  const cabin = heavy ? [W * 0.62, W * 0.26] : [W * 0.26, W * 0.5];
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

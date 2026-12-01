/**
 * Vehicles of an open world. With directional art (`vehicle:<id>` resolving to
 * an asset with `frames.dir`), a vehicle is a billboard whose frame is chosen
 * from its heading relative to the camera in eight 45-degree sectors: five
 * drawn (toward the viewer, toward and right, right, away and right, away)
 * and three mirrored. Without art it is a low-poly model in its own colour
 * (vehicleModel.ts), which reads correctly from every angle.
 *
 * Either way it gets a contact shadow, sits on the ground (boats on the water,
 * pitched to the slope), mounts bob, headlights and tail lights glow at night
 * and throw light pools on the road, sirens flash red and blue, and wrecks
 * smoke and burn.
 */
import * as THREE from "three";
import { Flag, type EntityView, type GameSpec, type Vehicle } from "@gen/spec";
import { creatureArt } from "../../assets/placeholders";
import type { AssetLibrary } from "../../assets/library";
import { cardGeometry, makeBillboardMaterial, type CardUniforms, type SharedUniforms } from "../billboard";
import type { BlobLayer } from "../blobs";
import type { Fx3 } from "../fx";
import type { Lighting } from "../lighting";
import type { Frame3, TexBridge } from "../textures";
import type { GlowBatch } from "./glows";
import { buildVehicleGeometry, makeVehicleMaterial, vehicleSize, type VehicleUniforms } from "./vehicleModel";
import { tagColor } from "./fallbackArt";

export interface VehicleEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: TexBridge;
  shared: SharedUniforms;
  blobs: BlobLayer;
  glows: GlowBatch;
  lights: Lighting;
  fx: Fx3;
  ground: (x: number, y: number) => number;
  stand: (x: number, y: number) => number;
  quality: "low" | "high";
}

/**
 * Directional frame for a heading seen from a camera yaw: index 0..4 into
 * `frames.dir` (toward viewer, toward-right, right, away-right, away) and
 * whether to mirror it. Headings are sim radians (0 east, pi/2 south).
 */
export function dirFrame(heading: number, camYaw: number): { i: number; flip: boolean } {
  // Angle of the heading as the camera sees it: 0 toward the viewer, positive turning to screen right.
  const fx = Math.sin(camYaw), fy = -Math.cos(camYaw);
  const rx = Math.cos(camYaw), ry = Math.sin(camYaw);
  const hx = Math.cos(heading), hy = Math.sin(heading);
  const along = hx * fx + hy * fy;
  const right = hx * rx + hy * ry;
  const a = Math.atan2(right, -along);
  const sector = Math.round(Math.abs(a) / (Math.PI / 4));
  return { i: Math.min(4, sector), flip: a < 0 && sector > 0 && sector < 4 };
}

interface Car {
  id: number;
  ref: string;
  kind: string;
  /** Model mode. */
  mesh: THREE.Mesh | null;
  u: VehicleUniforms | null;
  mat: THREE.Material | null;
  /** Billboard mode. */
  card: { mesh: THREE.Mesh; mat: THREE.Material; depth: THREE.Material; u: CardUniforms } | null;
  frames: Frame3[] | null;
  /** Length in tiles the art's side view spans (Asset.tiles for vehicles). */
  len: number;
  art: boolean;
  recheck: number;
  px: number; py: number; cx: number; cy: number; pd: number; cd: number; tick: number;
  x: number; y: number; dir: number; speed: number; turn: number; roll: number;
  seen: boolean;
  phase: number;
  rider: boolean;
}

export class Vehicles3 {
  readonly group = new THREE.Group();
  private cars = new Map<number, Car>();
  private geos = new Map<string, THREE.BufferGeometry>();
  private cardGeo = cardGeometry();
  private defs = new Map<string, Vehicle>();
  private time = 0;
  /** Light pool requests are capped: the nearest few vehicles get real lights. */
  private near: { d: number; x: number; y: number; dir: number; siren: boolean; pl: boolean }[] = [];

  constructor(private env: VehicleEnv) {
    for (const v of env.spec.vehicles ?? []) this.defs.set(v.id, v);
  }

  /** Where a vehicle is drawn this frame (for the camera), or null. */
  pose(id: number): { x: number; y: number; dir: number; speed: number } | null {
    const c = this.cars.get(id);
    return c ? { x: c.x, y: c.y, dir: c.dir, speed: c.speed } : null;
  }

  private geometry(kind: string, color: number, siren: boolean, rider: boolean): THREE.BufferGeometry {
    const k = `${kind}|${color}|${siren}|${rider}`;
    let g = this.geos.get(k);
    if (!g) this.geos.set(k, (g = buildVehicleGeometry(kind, color, siren, rider)));
    return g;
  }

  private colorOf(def: Vehicle | undefined, id: number): number {
    const c = def ? tagColor(def.look.tags) : null;
    if (c !== null) return c;
    // Traffic without a named colour gets a seeded paint.
    const paints = [0xc8352e, 0x3a6ac8, 0xe8c23a, 0xeeeeea, 0x26262c, 0x4a9a4a, 0x9aa0a8, 0xe8782a];
    return paints[id % paints.length]!;
  }

  private ensure(e: EntityView, tick: number): Car {
    let c = this.cars.get(e.id);
    const rider = (e.flags & Flag.Driving) !== 0;
    if (c && c.ref === e.ref && c.rider === rider) return c;
    if (c) this.drop(c);
    const def = this.defs.get(e.ref);
    const kind = def?.kind ?? "car";
    c = {
      id: e.id, ref: e.ref, kind, mesh: null, u: null, mat: null, card: null, frames: null, len: 0, art: false, recheck: 0,
      px: e.x, py: e.y, cx: e.x, cy: e.y, pd: e.dir, cd: e.dir, tick, x: e.x, y: e.y, dir: e.dir, speed: 0, turn: 0, roll: 0,
      seen: true, phase: (e.id * 0.618) % 1, rider,
    };
    this.cars.set(e.id, c);
    return c;
  }

  /** Directional art for a vehicle slot, when it exists and has loaded. */
  private artFrames(ref: string, kind: string): { frames: Frame3[]; len: number } | null {
    const key = `vehicle:${ref}`;
    const lib = this.env.lib;
    if (lib.has(key)) {
      const v = lib.visual(key, `ph:vehicle:${ref}`, () => creatureArt("npc", ref, { accent: 0xffffff, tint: 0xffffff }));
      const f = !v.placeholder && v.frames.dir?.length ? this.env.tex.frames(v, key).dir : undefined;
      if (f?.length) return { frames: f, len: v.tiles * v.scale };
    }
    // Mounts without art stand as creature cards (a box horse would look worse than a painted beast).
    if (kind === "mount") {
      const v = lib.visual(key, `ph:mount:${ref}`, () => creatureArt("enemy", ref, { accent: 0xffffff, tint: 0xd8c8b0 }));
      const f = this.env.tex.frames(v, key).idle ?? this.env.tex.frames(v, key).walk;
      return f ? { frames: f, len: 0 } : null;
    }
    return null;
  }

  /** The shared burnt-out sprite for a vehicle's size class (docs/ASSETS.md "Wrecks"), when loaded. */
  private wreckFrame(kind: string): { f: Frame3; len: number } | null {
    const cls = kind === "heavy" || kind === "cart" ? "heavy" : kind === "bike" ? "bike" : "car";
    const key = `vehicle:_wreck_${cls}`;
    const lib = this.env.lib;
    if (!lib.has(key)) return null;
    const v = lib.visual(key, `ph:wreck:${cls}`, () => creatureArt("npc", cls, { accent: 0x333333, tint: 0x333333 }));
    if (v.placeholder) return null;
    const fr = this.env.tex.frames(v, key);
    const f = fr.wreck?.[0] ?? fr.idle?.[0];
    return f ? { f, len: v.tiles * v.scale } : null;
  }

  sync(list: readonly EntityView[], tick: number, alpha: number, dt: number, camYaw: number, playerVehicle: number): void {
    this.time += dt;
    const env = this.env;
    for (const c of this.cars.values()) c.seen = false;
    this.near.length = 0;
    for (const e of list) {
      if (e.kind !== "vehicle") continue;
      const c = this.ensure(e, tick);
      c.seen = true;
      if (tick !== c.tick) {
        const jump = Math.hypot(e.x - c.cx, e.y - c.cy) > 4;
        c.px = jump ? e.x : c.cx;
        c.py = jump ? e.y : c.cy;
        c.pd = jump ? e.dir : c.cd;
        c.cx = e.x;
        c.cy = e.y;
        c.cd = e.dir;
        c.tick = tick;
      }
      const x = c.px + (c.cx - c.px) * alpha, y = c.py + (c.cy - c.py) * alpha;
      let dd = c.cd - c.pd;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      const dir = c.pd + dd * alpha;
      const sp = Math.hypot(e.vx, e.vy) * (Math.cos(Math.atan2(e.vy, e.vx) - dir) < 0 ? -1 : 1);
      c.turn += (dd * 60 - c.turn) * Math.min(1, dt * 6);
      c.x = x;
      c.y = y;
      c.dir = dir;
      c.speed = sp;
      this.draw(c, e, camYaw, dt, e.id === playerVehicle);
    }
    for (const [id, c] of this.cars) if (!c.seen) {
      this.drop(c);
      this.cars.delete(id);
    }
    // Real point lights for the nearest few: the player's vehicle and sirens first.
    const lamps = this.lampsOn;
    for (const n of this.near) {
      if (n.siren) {
        const red = Math.sin(this.time * 14) > 0;
        env.lights.add({ x: n.x, y: n.y, h: 2.2, r: 7, color: red ? 0xff3a30 : 0x3a6aff, i: 1.4, prio: n.pl ? 9 : 6 });
      } else if (lamps > 0.05) {
        env.lights.add({ x: n.x + Math.cos(n.dir) * 3, y: n.y + Math.sin(n.dir) * 3, h: 1.4, r: 6.5, color: 0xffe6b8, i: lamps * 1.3, prio: n.pl ? 8 : 4 });
      }
    }
  }

  /** Headlights on (0..1), set from day and night each frame. */
  lampsOn = 0;

  private draw(c: Car, e: EntityView, camYaw: number, dt: number, isPlayer: boolean): void {
    const env = this.env;
    const def = this.defs.get(c.ref);
    const boat = c.kind === "boat";
    const mount = c.kind === "mount";
    const base = boat ? env.stand(c.x, c.y) : env.ground(c.x, c.y);
    const [L, W] = vehicleSize(c.kind);
    const siren = (e.flags & Flag.Siren) !== 0;
    const wreck = (e.flags & Flag.Wrecking) !== 0 || e.anim === "dead";
    const hurt = e.hurtT >= 0 && e.hurtT < 8 ? 1 - e.hurtT / 8 : 0;
    c.recheck -= dt;
    if (!c.art && c.recheck <= 0) {
      c.recheck = 0.5;
      const a = this.artFrames(c.ref, c.kind);
      if (a) {
        c.frames = a.frames;
        c.len = a.len;
        c.art = true;
        if (c.mesh) {
          c.mesh.removeFromParent();
          c.mat?.dispose();
          c.mesh = null;
        }
      }
    }
    const sirenA = siren ? (Math.sin(this.time * 14) > 0 ? 1 : 0.08) : 0;
    const sirenB = siren ? 1.08 - sirenA : 0;
    const wr = wreck ? this.wreckFrame(c.kind) : null;
    if (wr && c.mesh) {
      c.mesh.removeFromParent();
      c.mat?.dispose();
      c.mesh = null;
    }
    if ((c.art && c.frames) || wr) {
      if (!c.card) {
        const m = makeBillboardMaterial({ map: (wr?.f ?? c.frames![0]!).tex, shared: env.shared, lean: 0.15 });
        const mesh = new THREE.Mesh(this.cardGeo, m.mat);
        mesh.customDepthMaterial = m.depth;
        mesh.frustumCulled = false;
        mesh.castShadow = env.quality === "high";
        mesh.renderOrder = 1;
        this.group.add(mesh);
        c.card = { mesh, mat: m.mat, depth: m.depth, u: m.u };
      }
      const frames = wr ? [wr.f] : c.frames!;
      const dirSet = frames.length >= 5;
      const pick = dirSet ? dirFrame(c.dir, camYaw) : { i: 0, flip: !wr && Math.cos(c.dir - camYaw + Math.PI / 2) < 0 };
      const f = frames[Math.min(frames.length - 1, pick.i)]!;
      // All frames of a sheet share one scale: the side view's width is the vehicle's length.
      const side = frames[Math.min(frames.length - 1, 2)]!;
      const len = wr ? wr.len || L : c.len || L;
      const k = mount && !c.len ? 1.9 / side.h : len / side.w;
      const hh = f.h * k;
      const ww = f.w * k;
      const lm = c.card.mat as THREE.MeshLambertMaterial;
      if (lm.map !== f.tex) {
        lm.map = f.tex;
        (c.card.depth as THREE.MeshDepthMaterial).map = f.tex;
      }
      c.card.u.aUvU.value.copy(f.uv);
      c.card.u.aCardU.value.set(f.ax, f.ay, pick.flip ? -1 : 1, 0);
      const bob = mount ? Math.abs(Math.sin(this.time * Math.max(2, Math.abs(c.speed) * 1.2) + c.phase * 6)) * 0.12 : boat ? Math.sin(this.time * 1.6 + c.phase * 6) * 0.06 : 0;
      c.card.mesh.scale.set(ww, hh, 1);
      c.card.mesh.position.set(c.x, base + bob, c.y);
      lm.color.set(wreck && !wr ? 0x3a3434 : 0xffffff);
      c.card.u.uFlash.value = hurt * 0.7;
      c.card.u.uEmissive.value = 0.05;
    } else {
      if (!c.mesh) {
        const m = makeVehicleMaterial();
        c.mat = m.mat;
        c.u = m.u;
        c.mesh = new THREE.Mesh(this.geometry(c.kind, this.colorOf(def, c.id), !!def?.siren, c.rider), m.mat);
        c.mesh.castShadow = env.quality === "high";
        c.mesh.receiveShadow = false;
        this.group.add(c.mesh);
      }
      // Pitch to the slope along the heading, a little body roll into turns.
      const fx = Math.cos(c.dir), fy = Math.sin(c.dir);
      const zf = boat ? base : env.ground(c.x + fx * L * 0.4, c.y + fy * L * 0.4);
      const zb = boat ? base : env.ground(c.x - fx * L * 0.4, c.y - fy * L * 0.4);
      const pitch = Math.atan2(zf - zb, L * 0.8);
      c.roll += (Math.max(-0.08, Math.min(0.08, -c.turn * Math.abs(c.speed) * 0.01)) - c.roll) * Math.min(1, dt * 5);
      const bob = boat ? Math.sin(this.time * 1.6 + c.phase * 6) * 0.06 : c.kind === "hover" ? 0.15 + Math.sin(this.time * 3 + c.phase * 6) * 0.05 : 0;
      c.mesh.position.set(c.x, base + bob, c.y);
      c.mesh.rotation.set(0, 0, 0);
      c.mesh.rotation.order = "YZX";
      c.mesh.rotation.y = -c.dir;
      c.mesh.rotation.z = pitch;
      c.mesh.rotation.x = c.roll;
      const u = c.u!;
      u.uLamps.value = wreck ? 0 : this.lampsOn;
      u.uSirenA.value = sirenA;
      u.uSirenB.value = sirenB;
      u.uFlash.value = hurt * 0.5;
      (c.mat as THREE.MeshLambertMaterial).color.set(wreck ? 0x4a4040 : 0xffffff);
    }
    // Contact shadow, longer along the vehicle.
    const r = Math.max(L, W) * 0.55;
    env.blobs.add(c.x, c.y, r, r * 0.6, boat ? 0.25 : 0.7);
    // Lamp glow sprites and road light pools at night; siren flashes any time.
    const fx = Math.cos(c.dir), fy = Math.sin(c.dir), rx = -fy, ry = fx;
    const lamps = wreck ? 0 : this.lampsOn;
    if (lamps > 0.02 && !mount) {
      const front = L / 2 + 0.05, back = -L / 2 - 0.05, side = W / 2 - 0.2;
      const hy = base + (c.kind === "heavy" ? 0.6 : 0.45);
      for (const s of c.kind === "bike" ? [0] : [-side, side]) env.glows.add(c.x + fx * front + rx * s, hy, c.y + fy * front + ry * s, 0.9, 0xfff0d0, 0.55 * lamps);
      for (const s of c.kind === "bike" ? [0] : [-side, side]) env.glows.add(c.x + fx * back + rx * s, hy, c.y + fy * back + ry * s, 0.6, 0xff3020, 0.45 * lamps);
      if (!boat) env.glows.pool(c.x + fx * front, base + 0.06, c.y + fy * front, W * 1.4, 6.5, c.dir, 0xffe2b0, 0.22 * lamps);
    }
    if (siren) {
      const top = base + (c.kind === "heavy" ? 1.85 : c.kind === "bike" ? 1.0 : 1.1);
      const red = Math.sin(this.time * 14) > 0;
      env.glows.add(c.x - rx * 0.3, top, c.y - ry * 0.3, 2.2, 0xff2a20, red ? 0.9 : 0.1);
      env.glows.add(c.x + rx * 0.3, top, c.y + ry * 0.3, 2.2, 0x2a5aff, red ? 0.1 : 0.9);
      if (lamps > 0.3) env.glows.pool(c.x - fx * 3, base + 0.05, c.y - fy * 3, 7, 7, c.dir, red ? 0xff3020 : 0x3050ff, 0.18);
    }
    if (wreck && Math.random() < (env.quality === "high" ? 0.5 : 0.2)) env.fx.flame(c.x + (Math.random() - 0.5) * L * 0.5, c.y + (Math.random() - 0.5) * W * 0.5, 0.9, 0.45);
    // Queue for a real light: within the pool's reach of the focus is decided by Lighting.
    this.near.push({ d: 0, x: c.x, y: c.y, dir: c.dir, siren, pl: isPlayer });
  }

  private drop(c: Car): void {
    c.mesh?.removeFromParent();
    c.mat?.dispose();
    if (c.card) {
      c.card.mesh.removeFromParent();
      c.card.mat.dispose();
      c.card.depth.dispose();
    }
  }

  clear(): void {
    for (const c of this.cars.values()) this.drop(c);
    this.cars.clear();
  }

  dispose(): void {
    this.clear();
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
    this.cardGeo.dispose();
  }
}

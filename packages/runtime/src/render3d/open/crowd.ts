/**
 * Batched moving cards for the open world's crowds: pedestrians and vehicles
 * with directional art. A city keeps up to about 200 live entities near the
 * player; drawn one mesh each they cost one draw call apiece (two with
 * shadows), which alone breaks the low-quality budget of 120. Here every card
 * that shares a texture (one sheet per pedestrian look or vehicle) is one
 * instance of one InstancedMesh, refilled each frame, so a crowd costs a draw
 * per look on screen.
 *
 * `DynCards` is the batch; `Peds3` draws pedestrians with it (interpolated
 * position, walk cycle, facing, a soft shadow, hurt flash by tint).
 */
import * as THREE from "three";
import { Flag, type EntityView, type GameSpec } from "@gen/spec";
import { creatureArt } from "../../assets/placeholders";
import type { AssetLibrary, Visual } from "../../assets/library";
import { cardGeometry, makeBillboardMaterial, type SharedUniforms } from "../billboard";
import type { BlobLayer } from "../blobs";
import type { Frame3, TexBridge } from "../textures";
import { viewFacing } from "../facing";
import { isJump, prevPose, ticksSince } from "./smooth";
import { cardFlash } from "../../assets/hitFlash";
import { uvLuma } from "../../assets/spriteLuma";

/** One card of a dynamic batch. `z` is the foot height in world units. */
export interface DynCard {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  uv: THREE.Vector4;
  ax: number;
  ay: number;
  flip: boolean;
  /** Tint; above 1 brightens (hurt flash). */
  r: number;
  g: number;
  b: number;
  /** Sideways lean per unit of height (a crumpled wreck sags); 0 or absent stands straight. */
  lean?: number;
}

interface Batch {
  mesh: THREE.InstancedMesh;
  mat: THREE.Material;
  depth: THREE.Material;
  aUv: THREE.InstancedBufferAttribute;
  aCard: THREE.InstancedBufferAttribute;
  color: THREE.InstancedBufferAttribute;
  cap: number;
  n: number;
  used: boolean;
}

/** Per-texture instanced batches of moving cards, refilled every frame. */
export class DynCards {
  readonly group = new THREE.Group();
  private batches = new Map<THREE.Texture, Batch>();
  private geo = cardGeometry();
  private m = new THREE.Matrix4();
  /** Draws issued last frame (one per texture in use), for the perf readout. */
  draws = 0;

  constructor(private shared: SharedUniforms, private opts: { lean: number; castShadow: boolean; seeThru?: boolean; fade?: boolean }) {}

  begin(): void {
    for (const b of this.batches.values()) {
      b.n = 0;
      b.used = false;
    }
  }

  private batch(tex: THREE.Texture, need: number): Batch {
    let b = this.batches.get(tex);
    if (b && b.cap >= need) return b;
    const cap = Math.max(8, b ? b.cap * 2 : 8, need);
    const old = b;
    const { mat, depth } = old ? { mat: old.mat, depth: old.depth } : makeBillboardMaterial({ map: tex, shared: this.shared, lean: this.opts.lean, instanced: true, seeThru: this.opts.seeThru, fade: this.opts.fade });
    const geo = this.geo.clone();
    const aUv = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const aCard = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aUv", aUv);
    geo.setAttribute("aCard", aCard);
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const color = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = color;
    mesh.customDepthMaterial = depth as THREE.MeshDepthMaterial;
    mesh.castShadow = this.opts.castShadow;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    mesh.count = 0;
    this.group.add(mesh);
    const nb: Batch = { mesh, mat, depth, aUv, aCard, color, cap, n: old?.n ?? 0, used: old?.used ?? false };
    if (old) {
      // Keep what this frame already wrote.
      (nb.aUv.array as Float32Array).set(old.aUv.array as Float32Array);
      (nb.aCard.array as Float32Array).set(old.aCard.array as Float32Array);
      (nb.color.array as Float32Array).set(old.color.array as Float32Array);
      (nb.mesh.instanceMatrix.array as Float32Array).set(old.mesh.instanceMatrix.array as Float32Array);
      old.mesh.removeFromParent();
      old.mesh.geometry.dispose();
      old.mesh.dispose();
    }
    this.batches.set(tex, nb);
    return nb;
  }

  add(tex: THREE.Texture, c: DynCard): void {
    const cur = this.batches.get(tex);
    const b = this.batch(tex, (cur?.n ?? 0) + 1);
    const i = b.n++;
    b.used = true;
    this.m.makeScale(Math.max(0.01, c.w), Math.max(0.01, c.h), 1);
    // The billboard shader reads the lean from the unused z column's x (billboard.ts, BB_BEGIN).
    this.m.elements[8] = c.lean ?? 0;
    this.m.setPosition(c.x, c.z, c.y);
    b.mesh.setMatrixAt(i, this.m);
    const u = b.aUv.array as Float32Array, k = b.aCard.array as Float32Array, col = b.color.array as Float32Array;
    u[i * 4] = c.uv.x;
    u[i * 4 + 1] = c.uv.y;
    u[i * 4 + 2] = c.uv.z;
    u[i * 4 + 3] = c.uv.w;
    k[i * 4] = c.ax;
    k[i * 4 + 1] = c.ay;
    k[i * 4 + 2] = c.flip ? -1 : 1;
    k[i * 4 + 3] = 0;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }

  end(): void {
    let draws = 0;
    for (const [tex, b] of this.batches) {
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.n > 0) {
        draws++;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.aUv.needsUpdate = true;
        b.aCard.needsUpdate = true;
        b.color.needsUpdate = true;
      } else if (!b.used && b.cap > 64) {
        // A look that left the streets gives its large buffers back.
        this.drop(tex, b);
      }
    }
    this.draws = draws;
  }

  private drop(tex: THREE.Texture, b: Batch): void {
    b.mesh.removeFromParent();
    b.mesh.geometry.dispose();
    b.mesh.dispose();
    b.mat.dispose();
    b.depth.dispose();
    this.batches.delete(tex);
  }

  dispose(): void {
    for (const [t, b] of [...this.batches]) this.drop(t, b);
    this.geo.dispose();
    this.group.removeFromParent();
  }
}

interface Ped {
  px: number; py: number; cx: number; cy: number; tick: number;
  walk: number;
  visual: Visual | null;
  frames: Partial<Record<string, Frame3[]>>;
  recheck: number;
  seen: boolean;
}

export interface PedEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: TexBridge;
  blobs: BlobLayer;
  ground: (x: number, y: number) => number;
}

/** Pedestrians (`kind: "ped"`) as batched cards. */
export class Peds3 {
  private peds = new Map<number, Ped>();
  /** F1: a horizon camera's yaw (sprites mirror by the walk across the screen), or null for the overhead camera. */
  horizonYaw: number | null = null;

  constructor(private env: PedEnv, private cards: DynCards) {}

  /** Call between `cards.begin()` and `cards.end()`. */
  sync(list: readonly EntityView[], tick: number, alpha: number, dt: number): void {
    for (const p of this.peds.values()) p.seen = false;
    const { lib, tex, blobs, ground } = this.env;
    for (const e of list) {
      if (e.kind !== "ped") continue;
      let p = this.peds.get(e.id);
      if (!p) {
        p = { px: e.x, py: e.y, cx: e.x, cy: e.y, tick, walk: (e.id * 0.37) % 1, visual: null, frames: {}, recheck: 0, seen: true };
        this.peds.set(e.id, p);
      }
      p.seen = true;
      if (tick !== p.tick) {
        const n = ticksSince(p.tick, tick);
        const jump = isJump(Math.hypot(e.x - p.cx, e.y - p.cy), n, 3);
        p.px = jump ? e.x : prevPose(p.cx, e.x, n);
        p.py = jump ? e.y : prevPose(p.cy, e.y, n);
        p.cx = e.x;
        p.cy = e.y;
        p.tick = tick;
      }
      p.recheck -= dt;
      if (!p.visual || (p.visual.placeholder && p.recheck <= 0)) {
        const key = `ped:${e.ref}`;
        p.visual = lib.visual(key, `ph:ped:${e.ref}`, () => creatureArt("npc", e.ref, { accent: 0xd8c8b0, tint: 0xffffff }));
        p.frames = tex.frames(p.visual, key);
        p.recheck = 0.5;
      }
      if (e.anim === "hidden" || e.flags & Flag.Hidden) continue;
      const x = p.px + (p.cx - p.px) * alpha, y = p.py + (p.cy - p.py) * alpha;
      const speed = Math.hypot(e.vx, e.vy);
      const moving = e.anim === "move" || speed > 0.3;
      if (moving) p.walk += dt * Math.max(2, speed * 1.4);
      const walk = p.frames.walk, idle = p.frames.idle;
      const dead = e.anim === "dead" ? p.frames.dead ?? p.frames.hurt : undefined;
      const hurt = e.anim === "hurt" ? p.frames.hurt : undefined;
      const list2 = dead ?? hurt ?? (moving && walk?.length ? walk : idle);
      const f = list2?.[moving && list2 === walk ? Math.floor(p.walk) % list2.length : 0];
      if (!f) continue;
      const v = p.visual!;
      const hh = v.tiles * v.scale * (e.scale || 1);
      const ww = (hh * f.w) / f.h;
      // Procedural bob when the art has no walk cycle of its own.
      const bob = moving ? Math.abs(Math.sin(p.walk * Math.PI)) * (walk?.length ? 0.03 : 0.08) : 0;
      const z = ground(x, y);
      // Hurt flash (assets/hitFlash.ts, #142): capped by size, warm on pale art.
      const [fr, fg, fb] = cardFlash(e.hurtT, hh * ww, e.hurtT >= 0 ? uvLuma(f.tex.image, f.uv) : null);
      const fade = e.anim === "dead" ? Math.max(0.25, 1 - e.animT / 40) : 1;
      const t = v.tint;
      const tr = (((t >> 16) & 255) / 255) * fr, tg = (((t >> 8) & 255) / 255) * fg, tb = ((t & 255) / 255) * fb;
      this.cards.add(f.tex, {
        x, y, z: z + bob, w: ww, h: dead ? hh * 0.9 : hh, uv: f.uv, ax: f.ax, ay: f.ay, flip: v.facing === "right" && (this.horizonYaw === null ? e.facing < 0 : viewFacing(e.dir, this.horizonYaw, e.facing).flip),
        r: tr * fade, g: tg * fade, b: tb * fade,
      });
      const bw = Math.max(0.3, ww * 0.4);
      blobs.add(x, y, bw, bw * 0.55, 0.6);
    }
    for (const [id, p] of this.peds) if (!p.seen) this.peds.delete(id);
  }

  clear(): void {
    this.peds.clear();
  }
}

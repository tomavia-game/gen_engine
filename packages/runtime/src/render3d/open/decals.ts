/**
 * Scorch marks on the ground of the open world (docs/feedback/streams/b-visuals.md, Design 4):
 * a blast leaves one, a burning vehicle darkens the ground under it as it burns. A small pool
 * drawn in one instanced draw: flat quads just above the ground, a radial burn texture made in
 * code (or the bundle's `fx:scorch` frames), at most SCORCH_CAP marks, the oldest fading out
 * when a new one needs room. The layer belongs to one area and goes with it.
 */
import * as THREE from "three";
import { makeCanvas } from "../../assets/procedural";
import { hash2 } from "../../assets/hash";
import type { Frame3, TexBridge } from "../textures";

/** Marks kept at once by quality; past this the oldest fades. */
export const SCORCH_CAP = { high: 24, low: 12 } as const;
/** Seconds a finished mark stays at full strength, then the seconds it takes to fade away. */
export const SCORCH_HOLD_S = 60;
export const SCORCH_AGE_FADE_S = 20;
/** Seconds an evicted mark takes to fade out. */
export const SCORCH_FADE_S = 1.5;
/** Seconds a held (burning) mark takes to reach its full darkness. */
const SCORCH_GROW_S = 2.5;
/** Height above the ground, tiles: above road paint, below anything standing. */
const LIFT = 0.045;

export interface Scorch {
  x: number;
  y: number;
  r: number;
  rot: number;
  /** Darkness it settles at, 0..1. */
  a: number;
  /** Darkness now (grows while held, falls while fading). */
  cur: number;
  /** A burning vehicle's id while it holds the mark; undefined for a finished mark. */
  key?: number;
  /** 1 normally; counts down to 0 once evicted. */
  life: number;
  /** Seconds since it was finished (not held by a burning vehicle). */
  age: number;
  fading: boolean;
  /** Frame variant for art with several marks. */
  v: number;
  /** Length over width (1 for a round mark; a skid streak is long along `rot`). */
  sx: number;
}

/** How long a finished mark holds at full strength and then wears away (seconds). */
export interface DecalTiming {
  hold: number;
  ageFade: number;
}

/** The pool's bookkeeping, without three (tested headless). */
export class ScorchPool {
  readonly items: Scorch[] = [];

  constructor(readonly cap: number = SCORCH_CAP.high, readonly timing: DecalTiming = { hold: SCORCH_HOLD_S, ageFade: SCORCH_AGE_FADE_S }) {}

  private evict(): void {
    let live = this.items.filter((s) => !s.fading).length;
    for (const s of this.items) {
      if (live <= this.cap) break;
      if (s.fading || s.key !== undefined) continue;
      s.fading = true;
      live--;
    }
    // A hard bound however fast marks arrive: drop the most faded first.
    while (this.items.length > this.cap + 4) {
      let k = 0;
      for (let i = 1; i < this.items.length; i++) if ((this.items[i]!.fading ? this.items[i]!.life : 2) < (this.items[k]!.fading ? this.items[k]!.life : 2)) k = i;
      this.items.splice(k, 1);
    }
  }

  /** A finished mark (a blast). */
  add(x: number, y: number, r: number, a = 0.85): Scorch {
    const h = hash2(Math.round(x * 4), Math.round(y * 4), 77);
    const s: Scorch = { x, y, r, rot: ((h & 1023) / 1023) * Math.PI * 2, a, cur: a, life: 1, age: 0, fading: false, v: h >>> 10, sx: 1 };
    this.items.push(s);
    this.evict();
    return s;
  }

  /** A finished mark with a set heading and length (a skid streak: `r` is half its width, `sx` its length over width). */
  streak(x: number, y: number, r: number, rot: number, sx: number, a: number): Scorch {
    const s = this.add(x, y, r, a);
    s.rot = rot;
    s.sx = sx;
    return s;
  }

  /** Keep the mark of a burning vehicle under it, darkening toward `a`; makes it on first call. */
  hold(key: number, x: number, y: number, r: number, a: number, dt: number): void {
    let s = this.items.find((m) => m.key === key);
    if (!s) {
      s = this.add(x, y, r, a);
      s.key = key;
      s.cur = 0;
    }
    s.x = x;
    s.y = y;
    s.r = Math.max(s.r, r);
    s.a = Math.max(s.a, a);
    s.cur = Math.min(s.a, s.cur + (a / SCORCH_GROW_S) * dt);
  }

  /** The vehicle under a held mark is gone or done burning: the mark stays as it is. */
  release(key: number): void {
    const s = this.items.find((m) => m.key === key);
    if (s) {
      s.key = undefined;
      this.evict();
    }
  }

  /** Keys still held, so a layer can release the ones whose vehicle was not seen this frame. */
  held(): number[] {
    return this.items.filter((s) => s.key !== undefined).map((s) => s.key!);
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const s = this.items[i]!;
      if (s.key === undefined) s.age += dt;
      // Old marks wear away over SCORCH_AGE_FADE_S after SCORCH_HOLD_S at full strength.
      if (!s.fading && s.age > this.timing.hold) {
        s.life = Math.max(0, 1 - (s.age - this.timing.hold) / this.timing.ageFade);
        if (s.life <= 0) this.items.splice(i, 1);
        continue;
      }
      if (!s.fading) continue;
      s.life -= dt / SCORCH_FADE_S;
      if (s.life <= 0) this.items.splice(i, 1);
    }
  }

  clear(): void {
    this.items.length = 0;
  }
}

// Laid out like the contact shadows (blobs.ts): uv across the ground, front face up, no fog (marks are near the camera).
const VERT = /* glsl */ `
attribute vec4 aPos;   // x, height, y, radius
attribute vec3 aMisc;  // rotation, alpha, length over width
attribute vec4 aUv;    // u0, v0 (top), du, dv
varying vec2 vUv;
varying float vA;
void main() {
  float c = cos(aMisc.x), s = sin(aMisc.x);
  vec2 q = vec2((uv.x - 0.5) * aMisc.z, 0.5 - uv.y) * 2.0 * aPos.w;
  vec3 wp = aPos.xyz + vec3(q.x * c - q.y * s, 0.0, q.x * s + q.y * c);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vUv = vec2(aUv.x + uv.x * aUv.z, aUv.y + (1.0 - uv.y) * aUv.w);
  vA = aMisc.y;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
varying float vA;
void main() {
  vec4 t = texture2D(uTex, vUv);
  float a = t.a * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb, a);
}`;

/** A burn mark seen from above: black centre, brown ragged edge, a few streaks. */
export function scorchCanvas(n = 128): HTMLCanvasElement {
  const [c, g] = makeCanvas(n, n);
  const img = g.createImageData(n, n);
  const d = img.data;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5, dy = (y + 0.5) / n - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 2;
      const ang = Math.atan2(dy, dx);
      // Ragged edge from a few angular lobes and grain.
      const k = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 14);
      const lobe = 0.72 + ((hash2(k, 3, 5) & 255) / 255) * 0.22 + ((hash2(x, y, 9) & 255) / 255) * 0.06;
      const streak = (hash2(Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 40), 1, 2) & 255) / 255 > 0.8 ? 0.18 : 0;
      const edge = Math.max(0, Math.min(1, (lobe + streak - r) / 0.28));
      const core = Math.max(0, Math.min(1, (0.55 - r) / 0.35));
      const i = (y * n + x) * 4;
      d[i] = 18 + (1 - core) * 30;
      d[i + 1] = 14 + (1 - core) * 18;
      d[i + 2] = 12 + (1 - core) * 8;
      d[i + 3] = Math.round(255 * edge * (0.72 + 0.28 * core));
    }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * A tyre's skid streak seen from above: dark rubber across the width with soft edges, tread
 * grain along the length, sharp at the wheel (u = 1) and fading toward the tail. Drawn stretched along
 * the vehicle's heading (u runs along it).
 */
export function skidCanvas(w = 128, h = 32): HTMLCanvasElement {
  const [c, g] = makeCanvas(w, h);
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h;
      const across = Math.max(0, Math.min(1, (0.5 - Math.abs(v - 0.5)) / 0.18));
      const along = Math.min(1, (1 - u) / 0.12) * Math.min(1, u / 0.45);
      const grain = 0.75 + ((hash2(Math.floor(x / 3), y, 31) & 255) / 255) * 0.25;
      const i = (y * w + x) * 4;
      d[i] = 22;
      d[i + 1] = 20;
      d[i + 2] = 19;
      d[i + 3] = Math.round(255 * across * along * grain);
    }
  g.putImageData(img, 0, 0);
  return c;
}

/** What a decal layer draws: its texture, how many marks it keeps by quality and how long they last. */
export interface DecalKind {
  key: string;
  make: () => HTMLCanvasElement;
  cap: { high: number; low: number };
  timing: DecalTiming;
}

const SCORCH_KIND: DecalKind = { key: "scorch:procedural", make: () => scorchCanvas(128), cap: SCORCH_CAP, timing: { hold: SCORCH_HOLD_S, ageFade: SCORCH_AGE_FADE_S } };

/** The scorch layer of one open-world area: the pool and its one instanced draw (also the skid layer, with `skidCanvas`). */
export class Decals3 {
  readonly pool: ScorchPool;
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private pos: Float32Array;
  private misc: Float32Array;
  private uv: Float32Array;
  private mat: THREE.ShaderMaterial;
  private seen = new Set<number>();
  private art: Frame3[] | null = null;

  constructor(tex: TexBridge, private ground: (x: number, y: number) => number, quality: "low" | "high" = "high", kind: DecalKind = SCORCH_KIND) {
    this.pool = new ScorchPool(kind.cap[quality], kind.timing);
    const cap = this.pool.cap + 4;
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.pos = new Float32Array(cap * 4);
    this.misc = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 4);
    this.geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(this.pos, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(this.misc, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aUv", new THREE.InstancedBufferAttribute(this.uv, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTex: { value: null } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    this.mat.uniforms.uTex!.value = tex.canvas(kind.key, kind.make);
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    // With the contact shadows: after the ground and road paint, before cards and particles.
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  /** Use the bundle's `fx:scorch` frames (a few marks seen from above) instead of the procedural mark. */
  setArt(frames: Frame3[] | null): void {
    if (!frames?.length) return;
    this.art = frames;
    this.mat.uniforms.uTex!.value = frames[0]!.tex;
  }

  /** A blast's mark. */
  blast(x: number, y: number, r: number): void {
    this.pool.add(x, y, r);
  }

  /** Per frame, for each burning or wrecked vehicle: the ground under it darkens. */
  hold(key: number, x: number, y: number, r: number, a: number, dt: number): void {
    this.seen.add(key);
    this.pool.hold(key, x, y, r, a, dt);
  }

  update(dt: number): void {
    for (const k of this.pool.held()) if (!this.seen.has(k)) this.pool.release(k);
    this.seen.clear();
    this.pool.update(dt);
    let n = 0;
    for (const s of this.pool.items) {
      const a = s.cur * Math.max(0, s.life);
      if (a <= 0.01) continue;
      // The highest of the centre and four points under the rim, so a slope never swallows the mark.
      const o = s.r * 0.6 * s.sx;
      const h = Math.max(this.ground(s.x, s.y), this.ground(s.x + o, s.y), this.ground(s.x - o, s.y), this.ground(s.x, s.y + o), this.ground(s.x, s.y - o)) + LIFT;
      this.pos.set([s.x, h, s.y, s.r], n * 4);
      this.misc.set([s.rot, a, s.sx], n * 3);
      const f = this.art ? this.art[s.v % this.art.length]! : null;
      if (f) this.uv.set([f.uv.x, f.uv.y, f.uv.z, f.uv.w], n * 4);
      else this.uv.set([0, 0, 1, 1], n * 4);
      n++;
    }
    this.geo.instanceCount = n;
    for (const k of ["aPos", "aMisc", "aUv"]) (this.geo.getAttribute(k) as THREE.InstancedBufferAttribute).needsUpdate = true;
    this.mesh.visible = n > 0;
  }

  clear(): void {
    this.pool.clear();
    this.geo.instanceCount = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}

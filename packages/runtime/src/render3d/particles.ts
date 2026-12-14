/**
 * Pooled 3D particles: camera-facing quads drawn from a 4x4 shape atlas in
 * two instanced draws (additive and normal blending). Simulated on the CPU in
 * sim tiles (x, y on the ground, z up), so effects sit in the world.
 */
import * as THREE from "three";
import { PCELL } from "./textures";
import type { SharedUniforms } from "./billboard";

export interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  size1: number;
  color: number;
  alpha: number;
  alpha1: number;
  rot: number;
  vr: number;
  drag: number;
  /** Downward acceleration on z. */
  gravity: number;
  cell: number;
  add: boolean;
  /** Lie flat on the ground (rings, splashes) instead of facing the camera. */
  flat: boolean;
  /** Ground height at the emission point (open worlds); z is measured from it. */
  g?: number;
  /**
   * Turn only about the vertical axis (flames, smoke columns): a camera-facing quad seen from
   * high above reads as a disc, an upright one as a flame.
   */
  upright?: boolean;
  /** Bounces off the ground before it lies still (debris: 1); unset bounces until it dies. */
  bounces?: number;
  /**
   * Smoke: fades out right at the lens (`nearFade`) so a first-person camera beside a fire does not
   * look through a wall of grey. Set by the smoke emitters only (fx.ts `puff`, the blast's dark rim,
   * weather haze); sparks, glows, flames and pickups keep their alpha however close they are.
   */
  smoke?: boolean;
}

/** View depth (in tiles) where a smoke particle starts to show and where it is fully drawn. */
export const NEAR_FADE = { from: 0.4, to: 2.2 } as const;

/** The per-instance code of a particle's atlas cell and flags, as the vertex shader decodes it. */
export function packMisc(p: Pick<P, "cell" | "flat" | "upright" | "smoke">): number {
  return p.cell + (p.flat ? 16 : 0) + (p.upright ? 32 : 0) + (p.smoke ? 64 : 0);
}

/**
 * The near-camera alpha factor of a particle with code `misc` at view depth `depth` (the shader's
 * `vNear`, mirrored here so the rule is tested): 1 for everything but smoke, smoke fades in over NEAR_FADE.
 */
export function nearFade(misc: number, depth: number): number {
  if (misc < 64) return 1;
  const t = Math.min(1, Math.max(0, (depth - NEAR_FADE.from) / (NEAR_FADE.to - NEAR_FADE.from)));
  return t * t * (3 - 2 * t);
}

const glf = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

const VERT = /* glsl */ `
attribute vec4 aPos;    // x, height, y, size
attribute vec4 aCol;    // rgb, alpha
attribute vec2 aMisc;   // rotation, packMisc: atlas cell + 16 * flat + 32 * upright + 64 * smoke
uniform vec3 uCamRight;
uniform vec3 uCamUp;
varying vec2 vUv;
varying vec4 vCol;
varying float vNear;
#include <fog_pars_vertex>
void main() {
  float cell = mod(aMisc.y, 16.0);
  bool isFlat = mod(floor(aMisc.y / 16.0), 2.0) > 0.5;
  bool upright = mod(floor(aMisc.y / 32.0), 2.0) > 0.5;
  bool smoke = aMisc.y >= 64.0;
  float c = cos(aMisc.x), s = sin(aMisc.x);
  vec2 q = position.xy;
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * aPos.w;
  vec3 right = isFlat ? vec3(1.0, 0.0, 0.0) : uCamRight;
  vec3 up = isFlat ? vec3(0.0, 0.0, -1.0) : upright ? vec3(0.0, 1.0, 0.0) : uCamUp;
  vec3 wp = aPos.xyz + right * q.x + up * q.y;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // Smoke right at the lens (first person beside a fire) fades instead of filling the screen;
  // sparks, glows and pickups do not (nearFade in this file is the same rule).
  vNear = smoke ? smoothstep(${glf(NEAR_FADE.from)}, ${glf(NEAR_FADE.to)}, -mvPosition.z) : 1.0;
  vec2 cellUv = vec2(mod(cell, 4.0), floor(cell / 4.0)) * 0.25;
  vUv = cellUv + vec2(uv.x, 1.0 - uv.y) * 0.25;
  vCol = aCol;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAdd;
varying vec2 vUv;
varying vec4 vCol;
varying float vNear;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = t.a * vCol.a * vNear;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb * vCol.rgb, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
  if (uAdd > 0.5) gl_FragColor.rgb *= a;
}`;

class Batch {
  readonly mesh: THREE.Mesh;
  readonly geo: THREE.InstancedBufferGeometry;
  readonly pos: Float32Array;
  readonly col: Float32Array;
  readonly misc: Float32Array;
  readonly mat: THREE.ShaderMaterial;

  constructor(atlas: THREE.Texture, readonly cap: number, add: boolean, shared: SharedUniforms) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.pos = new Float32Array(cap * 4);
    this.col = new Float32Array(cap * 4);
    this.misc = new Float32Array(cap * 2);
    this.geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(this.pos, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(this.misc, 2).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAtlas: { value: null }, uAdd: { value: add ? 1 : 0 } }]),
      transparent: true,
      depthWrite: false,
      fog: true,
      blending: add ? THREE.CustomBlending : THREE.NormalBlending,
    });
    if (add) {
      // Premultiplied additive: colour already scaled by alpha in the shader.
      this.mat.blendSrc = THREE.OneFactor;
      this.mat.blendDst = THREE.OneFactor;
    }
    this.mat.uniforms.uAtlas!.value = atlas;
    this.mat.uniforms.uCamRight = shared.uCamRight;
    this.mat.uniforms.uCamUp = shared.uCamUp;
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = add ? 6 : 5;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

export class Particles {
  readonly group = new THREE.Group();
  private ps: P[] = [];
  private add: Batch;
  private normal: Batch;
  private tmp = new THREE.Color();

  constructor(atlas: THREE.Texture, readonly cap: number, shared: SharedUniforms) {
    this.add = new Batch(atlas, cap, true, shared);
    this.normal = new Batch(atlas, cap, false, shared);
    this.group.add(this.normal.mesh, this.add.mesh);
  }

  /** A template with defaults; fill and pass to emit. */
  make(): P {
    return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 0.5, size: 0.3, size1: 0.3, color: 0xffffff, alpha: 1, alpha1: 0, rot: 0, vr: 0, drag: 0, gravity: 0, cell: PCELL.dot, add: true, flat: false };
  }

  /** Ground height lookup for open worlds with elevation; null keeps everything at height 0. */
  ground: ((x: number, y: number) => number) | null = null;

  emit(p: P): void {
    if (this.ps.length >= this.cap) this.ps.shift();
    this.ps.push({ ...p, life: 0, g: this.ground ? this.ground(p.x, p.y) : 0 });
  }

  get count(): number {
    return this.ps.length;
  }

  update(dt: number): void {
    let na = 0, nn = 0;
    const out: P[] = [];
    for (const p of this.ps) {
      p.life += dt;
      if (p.life >= p.max) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz = p.vz * k - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.gravity > 0 && p.z < 0.02) {
        p.z = 0.02;
        if (p.bounces !== undefined && p.bounces <= 0) {
          // Done bouncing: lie still where it landed.
          p.vz = p.vx = p.vy = p.vr = 0;
          p.gravity = 0;
        } else {
          if (p.bounces !== undefined) p.bounces--;
          p.vz = -p.vz * 0.3;
          p.vx *= 0.6;
          p.vy *= 0.6;
        }
      }
      p.rot += p.vr * dt;
      out.push(p);
      const t = p.life / p.max;
      const b = p.add ? this.add : this.normal;
      const i = p.add ? na++ : nn++;
      b.pos.set([p.x, p.z + (p.g ?? 0), p.y, p.size + (p.size1 - p.size) * t], i * 4);
      this.tmp.set(p.color);
      b.col.set([this.tmp.r, this.tmp.g, this.tmp.b, p.alpha + (p.alpha1 - p.alpha) * t], i * 4);
      b.misc[i * 2] = p.rot;
      b.misc[i * 2 + 1] = packMisc(p);
    }
    this.ps = out;
    for (const [b, n] of [[this.add, na], [this.normal, nn]] as const) {
      b.geo.instanceCount = n;
      for (const a of ["aPos", "aCol", "aMisc"]) (b.geo.getAttribute(a) as THREE.InstancedBufferAttribute).needsUpdate = true;
    }
  }

  clear(): void {
    this.ps = [];
  }

  /**
   * The largest share of the view one live particle covers, with its alpha: the fog check (#143) holds
   * weather to small, faint pieces away from the lens. A camera-facing particle is a disc of its current
   * size (one in front of the near plane covers the whole view); a flat one is its square on the ground,
   * clipped to the view. One fainter than `minAlpha` is not seen and not counted.
   */
  cover(cam: THREE.PerspectiveCamera, minAlpha = 0.02): { share: number; alpha: number } {
    const v = new THREE.Vector3();
    const f = 1 / Math.tan((cam.fov * Math.PI) / 360);
    let best = { share: 0, alpha: 0 };
    for (const p of this.ps) {
      const t = p.life / p.max;
      const a = p.alpha + (p.alpha1 - p.alpha) * t;
      if (a < minAlpha) continue;
      const size = p.size + (p.size1 - p.size) * t;
      const h = p.z + (p.g ?? 0);
      let share: number;
      if (p.flat) {
        const hs = size / 2;
        const quad = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]].map(([dx, dy]) => new THREE.Vector3(p.x + dx!, h, p.y + dy!).applyMatrix4(cam.matrixWorldInverse));
        share = viewShare(quad, cam);
      } else {
        v.set(p.x, h, p.y).applyMatrix4(cam.matrixWorldInverse);
        const d = -v.z;
        if (d < cam.near) share = d > -size / 2 ? 1 : 0;
        else {
          // Radius in normalised device units (the view is 2 tall), over a 2 * aspect by 2 view.
          const r = ((size / 2) * f) / d;
          share = Math.min(1, (Math.PI * r * r) / (4 * cam.aspect));
        }
      }
      if (share > best.share) best = { share, alpha: a };
    }
    return best;
  }

  dispose(): void {
    this.add.dispose();
    this.normal.dispose();
  }
}

/**
 * The share of the view a convex polygon given in view space covers: clipped to the near plane,
 * projected, clipped to the screen (normalised device coordinates, 2 by 2), its area over 4.
 */
export function viewShare(poly: THREE.Vector3[], cam: THREE.PerspectiveCamera): number {
  const near = cam.near;
  // Near plane: keep z <= -near.
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const ain = -a.z >= near, bin = -b.z >= near;
    if (ain) pts.push(a);
    if (ain !== bin) {
      const k = (-near - a.z) / (b.z - a.z);
      pts.push(new THREE.Vector3().lerpVectors(a, b, k));
    }
  }
  if (pts.length < 3) return 0;
  let ndc = pts.map((p) => {
    const q = p.clone().applyMatrix4(cam.projectionMatrix);
    return [q.x, q.y] as [number, number];
  });
  // Screen: clip to -1..1 on both axes.
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const out: [number, number][] = [];
    for (let i = 0; i < ndc.length; i++) {
      const a = ndc[i]!, b = ndc[(i + 1) % ndc.length]!;
      const ain = a[axis] * sign <= 1, bin = b[axis] * sign <= 1;
      if (ain) out.push(a);
      if (ain !== bin) {
        const k = (sign - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      }
    }
    ndc = out;
    if (ndc.length < 3) return 0;
  }
  let area = 0;
  for (let i = 0; i < ndc.length; i++) {
    const a = ndc[i]!, b = ndc[(i + 1) % ndc.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.min(1, Math.abs(area) / 2 / 4);
}

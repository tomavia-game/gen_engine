import * as THREE from "three";
import type { SharedUniforms } from "../billboard";
import { NEAR_FADE } from "../particles";

export const FIRE_NEAR_FADE = { from: 0.25, to: 1 } as const;

export function flipNearFade(kind: "fire" | "smoke", depth: number): number {
  const f = kind === "fire" ? FIRE_NEAR_FADE : NEAR_FADE;
  const t = Math.min(1, Math.max(0, (depth - f.from) / (f.to - f.from)));
  return t * t * (3 - 2 * t);
}

const glf = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

export const QUAD_GLSL = {
  qx: "position.x * abs(aPos.w)",
  qy: "(position.y + 0.5 - (1.0 - aSize.y)) * aSize.x",
  ux: "(aPos.w < 0.0 ? 1.0 - uv.x : uv.x)",
  vy: "(1.0 - uv.y)",
} as const;

export const FLIP_VERT = `
attribute vec4 aPos;   // x, height, y, width (negative: mirrored, by u only)
attribute vec2 aSize;  // height, pivot from the top (0..1)
attribute vec4 aUv;    // u0, v0 (top), du, dv
attribute vec4 aCol;   // rgb tint, alpha
uniform vec3 uCamRight;
uniform float uSmoke;
varying vec2 vUv;
varying vec4 vCol;
varying float vNear;
#include <fog_pars_vertex>
void main() {
  // Upright: the camera's right flattened onto the ground, up is world up.
  vec3 r = vec3(uCamRight.x, 0.0, uCamRight.z);
  r = length(r) > 1e-4 ? normalize(r) : vec3(1.0, 0.0, 0.0);
  vec2 q = vec2(${QUAD_GLSL.qx}, ${QUAD_GLSL.qy});
  vec3 wp = aPos.xyz + r * q.x + vec3(0.0, q.y, 0.0);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vNear = uSmoke > 0.5 ? smoothstep(${glf(NEAR_FADE.from)}, ${glf(NEAR_FADE.to)}, -mvPosition.z) : smoothstep(${glf(FIRE_NEAR_FADE.from)}, ${glf(FIRE_NEAR_FADE.to)}, -mvPosition.z);
  vUv = vec2(aUv.x + ${QUAD_GLSL.ux} * aUv.z, aUv.y + ${QUAD_GLSL.vy} * aUv.w);
  vCol = aCol;
  #include <fog_vertex>
}`;

const FRAG = `
uniform sampler2D uMap;
uniform float uFire;
varying vec2 vUv;
varying vec4 vCol;
varying float vNear;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vCol.a * vNear;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb * vCol.rgb, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
  // Fire: premultiplied, boosted, and covering only part of what is behind it, so it glows.
  if (uFire > 0.5) gl_FragColor = vec4(gl_FragColor.rgb * a * 1.15, a * 0.45);
}`;

export interface FlipSprite {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  ay: number;
  uv: THREE.Vector4;
  color: number;
  alpha: number;
}

export class FlipLayer {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private mat: THREE.ShaderMaterial;
  private cap = 0;
  private pos!: Float32Array;
  private size!: Float32Array;
  private uv!: Float32Array;
  private col!: Float32Array;
  private n = 0;
  private c = new THREE.Color();

  constructor(shared: SharedUniforms, readonly kind: "fire" | "smoke") {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.grow(32);
    const fire = kind === "fire";
    this.mat = new THREE.ShaderMaterial({
      vertexShader: FLIP_VERT,
      fragmentShader: FRAG,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uFire: { value: fire ? 1 : 0 }, uSmoke: { value: fire ? 0 : 1 } }]),
      transparent: true,
      depthWrite: false,
      fog: true,
      blending: fire ? THREE.CustomBlending : THREE.NormalBlending,
    });
    if (fire) {
      this.mat.blendSrc = THREE.OneFactor;
      this.mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    }
    this.mat.uniforms.uCamRight = shared.uCamRight;
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = fire ? 5.6 : 5.4;
    this.mesh.visible = false;
  }

  private grow(need: number): void {
    const cap = Math.max(need, this.cap * 2, 32);
    const keep = this.cap > 0;
    const pos = new Float32Array(cap * 4), size = new Float32Array(cap * 2), uv = new Float32Array(cap * 4), col = new Float32Array(cap * 4);
    if (keep) pos.set(this.pos), size.set(this.size), uv.set(this.uv), col.set(this.col);
    this.pos = pos;
    this.size = size;
    this.uv = uv;
    this.col = col;
    this.cap = cap;
    this.geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(pos, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 2).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aUv", new THREE.InstancedBufferAttribute(uv, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  }

  begin(map: THREE.Texture | null): void {
    this.n = 0;
    if (map && this.mat.uniforms.uMap!.value !== map) this.mat.uniforms.uMap!.value = map;
  }

  add(s: FlipSprite): void {
    if (this.n >= this.cap) this.grow(this.n + 1);
    const i = this.n++;
    this.pos.set([s.x, s.z, s.y, s.w], i * 4);
    this.size[i * 2] = s.h;
    this.size[i * 2 + 1] = s.ay;
    this.uv.set([s.uv.x, s.uv.y, s.uv.z, s.uv.w], i * 4);
    this.c.set(s.color);
    this.col.set([this.c.r, this.c.g, this.c.b, s.alpha], i * 4);
  }

  get count(): number {
    return this.n;
  }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0 && !!this.mat.uniforms.uMap!.value;
    if (this.n > 0) for (const a of ["aPos", "aSize", "aUv", "aCol"]) (this.geo.getAttribute(a) as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

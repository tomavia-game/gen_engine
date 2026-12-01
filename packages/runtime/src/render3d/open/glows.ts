/**
 * Additive light sprites refilled every frame in one instanced draw: lamp
 * halos, headlight and tail-light glints, siren flashes, and flat light pools
 * on the ground in front of headlights. Cheap stand-ins for real lights, so
 * only the nearest few sources need a slot in the point-light pool.
 */
import * as THREE from "three";
import type { SharedUniforms } from "../billboard";

const VERT = /* glsl */ `
attribute vec4 aPos;   // x, height, y, size
attribute vec4 aCol;   // rgb, alpha
attribute vec3 aMisc;  // rotation, flat (0/1), stretch along the rotation
uniform vec3 uCamRight;
uniform vec3 uCamUp;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vUv = uv;
  vCol = aCol;
  vec2 q = position.xy * aPos.w;
  vec3 wp;
  if (aMisc.y > 0.5) {
    // Flat on the ground, long axis along the rotation, starting at the origin.
    float c = cos(aMisc.x), s = sin(aMisc.x);
    vec2 a = vec2((q.y + 0.5 * aPos.w) * aMisc.z, q.x);
    wp = aPos.xyz + vec3(a.x * c - a.y * s, 0.0, a.x * s + a.y * c);
  } else wp = aPos.xyz + uCamRight * q.x + uCamUp * q.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  float a = texture2D(uTex, vUv).a * vCol.a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb * a, 1.0);
}`;

export class GlowBatch {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private pos: Float32Array;
  private col: Float32Array;
  private misc: Float32Array;
  private n = 0;
  private c = new THREE.Color();

  constructor(tex: THREE.Texture, shared: SharedUniforms, private cap = 600) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.pos = new Float32Array(cap * 4);
    this.col = new Float32Array(cap * 4);
    this.misc = new Float32Array(cap * 3);
    this.geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(this.pos, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(this.misc, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTex: { value: tex }, uCamRight: shared.uCamRight, uCamUp: shared.uCamUp },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  begin(): void {
    this.n = 0;
  }

  /** A camera-facing halo. */
  add(x: number, h: number, y: number, size: number, color: number, a: number): void {
    this.put(x, h, y, size, color, a, 0, 0, 1);
  }

  /** A flat pool of light on the ground starting at (x, y), pointing along `dir`, `len` tiles long. */
  pool(x: number, h: number, y: number, width: number, len: number, dir: number, color: number, a: number): void {
    this.put(x, h, y, width, color, a, dir, 1, len / width);
  }

  private put(x: number, h: number, y: number, size: number, color: number, a: number, rot: number, flat: number, stretch: number): void {
    if (this.n >= this.cap || a <= 0.004) return;
    const i = this.n++;
    this.c.set(color);
    this.pos.set([x, h, y, size], i * 4);
    this.col.set([this.c.r, this.c.g, this.c.b, a], i * 4);
    this.misc.set([rot, flat, stretch], i * 3);
  }

  end(): void {
    this.geo.instanceCount = this.n;
    for (const k of ["aPos", "aCol", "aMisc"]) (this.geo.getAttribute(k) as THREE.InstancedBufferAttribute).needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

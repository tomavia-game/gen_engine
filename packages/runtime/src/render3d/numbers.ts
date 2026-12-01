/**
 * Damage numbers: digits from a small canvas atlas, drawn as camera-facing
 * glyph quads over everything in one instanced draw. Each number pops, rises
 * and fades like the 2D renderer's.
 */
import * as THREE from "three";
import { makeCanvas } from "../assets/procedural";
import type { SharedUniforms } from "./billboard";

function digitAtlas(): HTMLCanvasElement {
  const [c, g] = makeCanvas(640, 80);
  g.font = "900 62px Arial Black, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 12;
  g.strokeStyle = "#1a0f14";
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 10; i++) {
    g.strokeText(String(i), i * 64 + 32, 42);
    g.fillText(String(i), i * 64 + 32, 42);
  }
  return c;
}

const VERT = /* glsl */ `
attribute vec4 aPos;   // x, height, y, glyph size
attribute vec2 aGlyph; // digit, offset in glyph widths
attribute vec4 aCol;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vec3 wp = aPos.xyz + uCamRight * (position.x + aGlyph.y) * aPos.w * 0.62 + uCamUp * position.y * aPos.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vUv = vec2((aGlyph.x + uv.x) / 10.0, 1.0 - uv.y);
  vCol = aCol;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vec4 t = texture2D(uTex, vUv);
  float a = t.a * vCol.a;
  if (a < 0.01) discard;
  // White glyph fill takes the colour; the dark outline stays dark.
  gl_FragColor = vec4(t.rgb * vCol.rgb, a);
  #include <colorspace_fragment>
}`;

interface Num {
  text: string;
  x: number;
  y: number;
  z: number;
  vz: number;
  life: number;
  max: number;
  big: boolean;
  color: THREE.Color;
}

export class Numbers3 {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private pos: Float32Array;
  private glyph: Float32Array;
  private col: Float32Array;
  private nums: Num[] = [];
  private tex: THREE.CanvasTexture;
  private mat: THREE.ShaderMaterial;
  private readonly cap = 160;

  constructor(shared: SharedUniforms) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.pos = new Float32Array(this.cap * 4);
    this.glyph = new Float32Array(this.cap * 2);
    this.col = new Float32Array(this.cap * 4);
    this.geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(this.pos, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aGlyph", new THREE.InstancedBufferAttribute(this.glyph, 2).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.instanceCount = 0;
    this.tex = new THREE.CanvasTexture(digitAtlas());
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.flipY = false;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTex: { value: this.tex }, uCamRight: shared.uCamRight, uCamUp: shared.uCamUp },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
  }

  add(x: number, y: number, z: number, value: number, color: number, big: boolean): void {
    if (this.nums.length >= 28) this.nums.shift();
    this.nums.push({ text: String(Math.max(1, Math.round(value))), x: x + (Math.random() - 0.5) * 0.4, y, z: z + 0.3, vz: 3.2, life: 0, max: big ? 0.9 : 0.7, big, color: new THREE.Color(color) });
  }

  update(dt: number): void {
    let n = 0;
    this.nums = this.nums.filter((q) => (q.life += dt) < q.max);
    for (const q of this.nums) {
      q.vz -= 7 * dt;
      q.z += q.vz * dt;
      const k = q.life / q.max;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.7 : 1.3 - Math.min(0.3, (k - 0.15) * 1.5);
      const size = (q.big ? 0.62 : 0.44) * pop;
      const a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      const half = (q.text.length - 1) / 2;
      for (let i = 0; i < q.text.length && n < this.cap; i++, n++) {
        this.pos.set([q.x, q.z, q.y, size], n * 4);
        this.glyph.set([q.text.charCodeAt(i) - 48, i - half], n * 2);
        this.col.set([q.color.r, q.color.g, q.color.b, a], n * 4);
      }
    }
    this.geo.instanceCount = n;
    for (const k of ["aPos", "aGlyph", "aCol"]) (this.geo.getAttribute(k) as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.nums = [];
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}

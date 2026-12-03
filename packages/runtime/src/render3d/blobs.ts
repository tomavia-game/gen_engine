/**
 * Soft contact shadows on the ground: one instanced draw for many ellipses.
 * Static decor fills a layer once; entities refill theirs every frame.
 */
import * as THREE from "three";

const VERT = /* glsl */ `
attribute vec4 aBlob;   // x, y (sim tiles), radius x, radius y
attribute float aAlpha;
attribute float aLift;
varying vec2 vUv;
varying float vA;
uniform float uLift;
void main() {
  vUv = uv;
  vA = aAlpha;
  vec3 p = vec3(aBlob.x + (uv.x - 0.5) * 2.0 * aBlob.z, uLift + aLift, aBlob.y + (0.5 - uv.y) * 2.0 * aBlob.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform vec3 uColor;
varying vec2 vUv;
varying float vA;
void main() {
  float a = texture2D(uTex, vUv).a * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
}`;

export class BlobLayer {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private blob: Float32Array;
  private alpha: Float32Array;
  private lift: Float32Array;
  /** Ground height lookup for open worlds with elevation. */
  ground: ((x: number, y: number) => number) | null = null;
  private n = 0;
  readonly mat: THREE.ShaderMaterial;

  constructor(tex: THREE.Texture, private cap: number, color: THREE.Color, lift = 0.012) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute("position", base.getAttribute("position"));
    this.geo.setAttribute("uv", base.getAttribute("uv"));
    this.blob = new Float32Array(cap * 4);
    this.alpha = new Float32Array(cap);
    this.lift = new Float32Array(cap);
    this.geo.setAttribute("aBlob", new THREE.InstancedBufferAttribute(this.blob, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aLift", new THREE.InstancedBufferAttribute(this.lift, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTex: { value: tex }, uColor: { value: color }, uLift: { value: lift } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void {
    this.n = 0;
  }

  /** `h` overrides the ground height (D2: a shadow on a roof). */
  add(x: number, y: number, rx: number, ry: number, a: number, h?: number): void {
    if (this.n >= this.cap || a <= 0.003) return;
    this.blob.set([x, y, rx, ry], this.n * 4);
    this.alpha[this.n] = a;
    this.lift[this.n] = h ?? (this.ground ? this.ground(x, y) : 0);
    this.n++;
  }

  end(): void {
    this.geo.instanceCount = this.n;
    (this.geo.getAttribute("aBlob") as THREE.InstancedBufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("aAlpha") as THREE.InstancedBufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("aLift") as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}

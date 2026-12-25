import * as THREE from "three";
import type { SharedUniforms } from "./billboard";

const TMP = new THREE.Matrix4();
const TINT = new THREE.Color();

export class InstBag {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private cap = 0;
  private n = 0;

  constructor(private geo: THREE.BufferGeometry, private mat: THREE.Material | THREE.Material[], private casts: boolean, private order = 0) {}

  begin(): void {
    this.n = 0;
  }

  add(x: number, h: number, y: number, sx: number, sy: number, sz: number, tint: number): void {
    if (this.n >= this.cap) this.grow();
    TMP.makeScale(sx, sy, sz);
    TMP.setPosition(x, h, y);
    this.mesh!.setMatrixAt(this.n, TMP);
    this.mesh!.setColorAt(this.n, TINT.set(tint));
    this.n++;
  }

  private grow(): void {
    const old = this.mesh;
    this.cap = Math.max(16, this.cap * 2);
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap);
    m.frustumCulled = false;
    m.castShadow = this.casts;
    m.receiveShadow = true;
    m.renderOrder = this.order;
    m.setColorAt(0, TINT.set(0xffffff));
    if (old) {
      (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      (m.instanceColor!.array as Float32Array).set(old.instanceColor!.array as Float32Array);
      old.removeFromParent();
      old.dispose();
    }
    this.mesh = m;
    this.root.add(m);
  }

  end(): void {
    if (!this.mesh) return;
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh?.dispose();
    this.root.removeFromParent();
  }
}

const VERT = `
attribute vec3 iPos;
attribute vec2 iSize;
attribute vec3 iFrame;
attribute vec4 iColor;
uniform vec3 uCamRight, uCamUp;
uniform float uFrames, uLean;
varying vec2 vUv;
varying vec4 vC;
void main() {
  float u = iFrame.y < 0.0 ? 1.0 - uv.x : uv.x;
  vUv = vec2((iFrame.x + u) / uFrames, 1.0 - uv.y);
  vC = iColor;
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), uCamUp, uLean));
  float c = cos(iFrame.z), s = sin(iFrame.z);
  vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(iPos + uCamRight * q.x + up * q.y, 1.0);
}`;

const FRAG = `
uniform sampler2D uMap;
varying vec2 vUv;
varying vec4 vC;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vC.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(t.rgb * vC.rgb, a);
  #include <colorspace_fragment>
}`;

export class SpriteBag {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private mat: THREE.ShaderMaterial;
  private data: { pos: Float32Array; size: Float32Array; frame: Float32Array; color: Float32Array };
  private n = 0;

  constructor(map: THREE.Texture, frames: number, shared: SharedUniforms, private cap: number, o: { foot?: boolean; add?: boolean; lean?: number; order?: number }) {
    const plane = new THREE.PlaneGeometry(1, 1);
    if (o.foot) plane.translate(0, 0.5, 0);
    this.geo.index = plane.index;
    this.geo.setAttribute("position", plane.attributes.position!);
    this.geo.setAttribute("uv", plane.attributes.uv!);
    this.data = { pos: new Float32Array(cap * 3), size: new Float32Array(cap * 2), frame: new Float32Array(cap * 3), color: new Float32Array(cap * 4) };
    for (const [k, a, n] of [["iPos", this.data.pos, 3], ["iSize", this.data.size, 2], ["iFrame", this.data.frame, 3], ["iColor", this.data.color, 4]] as const) this.geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: map }, uFrames: { value: frames }, uLean: { value: o.lean ?? 0.5 }, uCamRight: shared.uCamRight, uCamUp: shared.uCamUp },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = o.order ?? 5;
  }

  begin(): void {
    this.n = 0;
  }

  add(x: number, h: number, y: number, w: number, tall: number, frame: number, flip: boolean, tint: number, a: number, turn = 0): void {
    if (this.n >= this.cap) return;
    const i = this.n++, d = this.data;
    d.pos.set([x, h, y], i * 3);
    d.size.set([w, tall], i * 2);
    d.frame.set([frame, flip ? -1 : 1, turn], i * 3);
    TINT.set(tint);
    d.color.set([TINT.r, TINT.g, TINT.b, a], i * 4);
  }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const k of ["iPos", "iSize", "iFrame", "iColor"]) this.geo.attributes[k]!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}

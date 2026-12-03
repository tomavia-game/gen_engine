/**
 * Telegraphs as ground decals. Each warning is a quad on the floor whose
 * shader draws the shape as a signed distance field: a dark base so it reads
 * on pale ground, a bright accent edge, and a fill that grows as `t`
 * approaches 1, flashing in the last fifth. Drawn over terrain without depth
 * writes so walls and sprites still sort correctly.
 *
 * F1: a chase or first-person camera sees a decal nearly edge on, so with `upright` set
 * each warning also stands a warning sign over its origin (the attacker for lines and
 * cones, the centre of a circle), filling and flashing with the same timing. Fairness
 * (`FAIR.minTell`) depends on the warning being readable in every camera.
 */
import * as THREE from "three";
import type { Telegraph } from "@gen/spec";
import { darken, lighten } from "../assets/color";

const SHAPES: Record<Telegraph["shape"], number> = { circle: 0, ring: 1, line: 2, rect: 3, cone: 4 };

const VERT = /* glsl */ `
varying vec2 vL;
uniform vec2 uHalf;
uniform float uOff;
void main() {
  vL = (uv - 0.5) * 2.0 * uHalf + vec2(uOff, 0.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
varying vec2 vL;
uniform int uShape;
uniform float uR, uW, uT, uTime;
uniform vec3 uAccent, uBright, uDark;
float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  // vL is in tiles, x along the telegraph's direction, y across it.
  vec2 p = vL;
  float d, fill;
  float t = clamp(uT, 0.0, 1.0);
  if (uShape == 0) {
    d = length(p) - uR;
    fill = step(length(p), uR * t);
  } else if (uShape == 1) {
    float hw = max(0.15, uW) * 0.5;
    d = abs(length(p) - uR) - hw;
    fill = step(d, 0.0) * step(0.0, t);
  } else if (uShape == 2 || uShape == 3) {
    float len = uR, hw = max(0.2, uW) * 0.5;
    d = sdBox(p - vec2(len * 0.5, 0.0), vec2(len * 0.5, hw));
    fill = uShape == 2 ? step(p.x, len * t) : step(abs(p.y), hw * t);
  } else {
    float a = atan(p.y, p.x);
    float r = length(p);
    float da = abs(a) - uW;
    // Distance to the wedge: outside the arc, or outside the angle.
    d = max(r - uR, da * r);
    d = max(d, -r);
    fill = step(r, uR * t);
  }
  float inside = 1.0 - smoothstep(-0.02, 0.02, d);
  float edge = 1.0 - smoothstep(0.03, 0.09, abs(d + 0.03));
  float under = 1.0 - smoothstep(0.1, 0.18, abs(d + 0.03));
  bool late = t > 0.8;
  float pulse = 0.5 + 0.5 * sin(uTime * (late ? 40.0 : 14.0));
  vec3 acc = late && pulse > 0.5 ? uBright : uAccent;
  vec3 c = uDark;
  float a = inside * (0.22 + t * 0.12);
  // Fill grows toward the hit.
  float f = inside * fill;
  c = mix(c, acc, f);
  a = max(a, f * (0.32 + t * 0.25));
  // Direction chevrons for lines.
  if (uShape == 2) {
    float k = fract((p.x - uTime * 2.0) / 0.9);
    float chev = (1.0 - smoothstep(0.05, 0.12, abs(k - 0.5 - abs(p.y) * 0.5))) * inside;
    c = mix(c, acc, chev * 0.6);
    a = max(a, chev * 0.5);
  }
  c = mix(c, uDark, under * (1.0 - edge));
  a = max(a, under * 0.6);
  c = mix(c, acc, edge);
  a = max(a, edge * 0.95);
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

interface Decal {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

/** A warning sign drawn in code: a bright triangle with an exclamation mark on a dark rim. */
export function warnCanvas(n = 128, accent = "#ffcc33"): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const tri = (inset: number) => {
    g.beginPath();
    g.moveTo(n / 2, inset);
    g.lineTo(n - inset, n - inset * 1.2);
    g.lineTo(inset, n - inset * 1.2);
    g.closePath();
  };
  g.lineJoin = "round";
  g.fillStyle = "rgba(20,10,10,0.9)";
  tri(4);
  g.fill();
  g.fillStyle = accent;
  tri(n * 0.12);
  g.fill();
  g.fillStyle = "#1a0d0d";
  g.fillRect(n * 0.46, n * 0.36, n * 0.08, n * 0.3);
  g.fillRect(n * 0.46, n * 0.72, n * 0.08, n * 0.08);
  return c;
}

export class Telegraphs3 {
  readonly group = new THREE.Group();
  private pool: Decal[] = [];
  private used = 0;
  private geo = new THREE.PlaneGeometry(1, 1);
  private time = 0;
  private accent = new THREE.Color();
  private bright = new THREE.Color();
  private dark = new THREE.Color();
  /** F1: also stand an upright warning over each telegraph (chase and first person). */
  upright = false;
  private signs: THREE.Sprite[] = [];
  private signsUsed = 0;
  private signMat: THREE.SpriteMaterial | null = null;

  constructor(accent: number) {
    this.geo.rotateX(-Math.PI / 2);
    this.setAccent(accent);
  }

  setAccent(c: number): void {
    this.accent.set(c);
    this.bright.set(lighten(c, 0.6));
    this.dark.set(darken(c, 0.75));
  }

  begin(dt: number): void {
    this.time += dt;
    this.used = 0;
    this.signsUsed = 0;
  }

  private sign(tg: Telegraph, groundY: number): void {
    if (typeof document === "undefined") return;
    if (!this.signMat) {
      const tex = new THREE.CanvasTexture(warnCanvas(128, `#${this.bright.getHexString()}`));
      tex.colorSpace = THREE.SRGBColorSpace;
      this.signMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    }
    let s = this.signs[this.signsUsed];
    if (!s) {
      s = new THREE.Sprite(this.signMat);
      s.renderOrder = 22;
      this.signs.push(s);
      this.group.add(s);
    }
    this.signsUsed++;
    const t = Math.max(0, Math.min(1, tg.t));
    const late = t > 0.8 && Math.sin(this.time * 40) > 0;
    const k = 0.75 + t * 0.35 + (late ? 0.12 : 0);
    s.visible = true;
    s.scale.set(k, k, 1);
    s.position.set(tg.x, groundY + 2.3 + Math.sin(this.time * 6) * 0.06, tg.y);
  }

  draw(tg: Telegraph, groundY = 0.03): void {
    let d = this.pool[this.used];
    if (!d) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uHalf: { value: new THREE.Vector2(1, 1) },
          uOff: { value: 0 },
          uShape: { value: 0 },
          uR: { value: 1 },
          uW: { value: 1 },
          uT: { value: 0 },
          uTime: { value: 0 },
          uAccent: { value: this.accent },
          uBright: { value: this.bright },
          uDark: { value: this.dark },
        },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      d = { mesh, mat };
      this.pool.push(d);
      this.group.add(mesh);
    }
    this.used++;
    const u = d.mat.uniforms;
    const shape = SHAPES[tg.shape] ?? 0;
    u.uShape!.value = shape;
    u.uR!.value = tg.r;
    u.uW!.value = tg.w;
    u.uT!.value = tg.t;
    u.uTime!.value = this.time;
    // Quad extent in local tiles (x along dir), centred on the shape's centre.
    let hx: number, hy: number, cx = 0;
    if (shape === 2 || shape === 3) {
      hx = tg.r / 2 + 0.3;
      hy = Math.max(0.2, tg.w) / 2 + 0.3;
      cx = tg.r / 2;
    } else if (shape === 1) hx = hy = tg.r + Math.max(0.15, tg.w) / 2 + 0.3;
    else hx = hy = tg.r + 0.3;
    // Shapes centred at the origin use a symmetric quad; lines are offset along dir.
    (u.uHalf!.value as THREE.Vector2).set(hx, hy);
    d.mesh.visible = true;
    d.mesh.scale.set(hx * 2, 1, hy * 2);
    d.mesh.rotation.set(0, -tg.dir, 0);
    const c = Math.cos(tg.dir), s = Math.sin(tg.dir);
    d.mesh.position.set(tg.x + c * cx, groundY, tg.y + s * cx);
    // The shader's local x runs along dir from the telegraph's origin.
    u.uOff!.value = cx;
    if (this.upright) this.sign(tg, groundY);
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i]!.mesh.visible = false;
    for (let i = this.signsUsed; i < this.signs.length; i++) this.signs[i]!.visible = false;
  }

  dispose(): void {
    for (const d of this.pool) d.mat.dispose();
    this.geo.dispose();
    this.signMat?.map?.dispose();
    this.signMat?.dispose();
  }
}

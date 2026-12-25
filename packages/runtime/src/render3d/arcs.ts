import * as THREE from "three";

const FRAG = `
varying vec2 vP;
uniform float uFill, uOf, uHave, uAlpha, uWide, uJolt, uBeat, uDashed;
uniform vec3 uMain, uDark;
void main() {
  float r = length(vP), a = fract(atan(vP.x, -vP.y) / 6.2831853 + 0.5);
  float w = uWide, d = abs(r - 0.62);
  float seg = uOf > 1.5 ? step(0.05, abs(fract(a * uOf + 0.5) - 0.5) * 2.0 / max(1.0, uOf * 0.35)) : 1.0;
  float on = uOf > 1.5 ? step(floor(a * uOf) + 0.5, uHave) : step(a, uFill);
  if (uDashed > 0.5) seg *= step(0.42, fract(a * 26.0));
  float back = (1.0 - smoothstep(w + 0.02, w + 0.045, d)) * seg;
  float line = (1.0 - smoothstep(w - 0.015, w + 0.005, d)) * seg * on;
  float nick = uJolt * step(abs(fract(a * 6.0) - 0.5), 0.12) * (1.0 - smoothstep(w + 0.05, w + 0.08, d));
  float beat = uBeat < 0.0 ? 0.0 : (1.0 - smoothstep(0.0, 0.022, abs(r - 0.62 - uBeat * 0.33))) * (0.9 - 0.6 * uBeat);
  float al = max(max(back * 0.5, line), max(nick, beat)) * uAlpha;
  if (al < 0.01) discard;
  gl_FragColor = vec4(mix(uDark, uMain, max(max(line, beat), nick)), al);
  #include <colorspace_fragment>
}`;

const VERT = `
varying vec2 vP;
void main() { vP = (uv - 0.5) * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FLAT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export interface ArcLook {
  fill: number;
  alpha: number;
  main: THREE.Color;
  dark: THREE.Color;
  pips?: { n: number; of: number } | null;
  wide?: number;
  jolt?: number;
  beat?: number;
  dashed?: boolean;
}

export class Arc3 {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(order = 4, through = false) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: !through, side: THREE.DoubleSide,
      uniforms: { uFill: { value: 1 }, uOf: { value: 1 }, uHave: { value: 1 }, uAlpha: { value: 1 }, uWide: { value: 0.05 }, uJolt: { value: 0 }, uBeat: { value: -1 }, uDashed: { value: 0 }, uMain: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } },
    });
    this.mesh = new THREE.Mesh(FLAT, this.mat);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }

  set(x: number, h: number, y: number, r: number, l: ArcLook): void {
    const u = this.mat.uniforms;
    this.mesh.visible = l.alpha > 0.02;
    this.mesh.position.set(x, h, y);
    this.mesh.scale.set((r / 0.62) * 2, 1, (r / 0.62) * 2);
    u.uFill!.value = l.fill;
    u.uOf!.value = l.pips?.of ?? 1;
    u.uHave!.value = l.pips?.n ?? 1;
    u.uAlpha!.value = l.alpha;
    u.uWide!.value = l.wide ?? 0.05;
    u.uJolt!.value = l.jolt ?? 0;
    u.uBeat!.value = l.beat ?? -1;
    u.uDashed!.value = l.dashed ? 1 : 0;
    (u.uMain!.value as THREE.Color).copy(l.main);
    (u.uDark!.value as THREE.Color).copy(l.dark);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mat.dispose();
  }
}

/**
 * What shows below floating islands (skyVoid.ts): the sky dome's lower half
 * already gives the fog colour, so the void reads as haze; this adds one slow
 * cloud deck far below the islands, lit like the sky (day white, sunset warm,
 * night dim). One quad, one draw call, fogged like everything else so it melts
 * into the haze at distance. Only built for worlds with open sky.
 */
import * as THREE from "three";
import { mix } from "../../assets/color";
import type { DayLight } from "./daynight";

/** How far past the area's edge the deck runs (tiles); the fog closes well inside it. */
const MARGIN = 700;

export class SkyClouds {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(w: number, h: number, y: number) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uTime: { value: 0 },
        uLit: { value: new THREE.Color(0xffffff) },
        uShade: { value: new THREE.Color(0xa0b0c8) },
      } as unknown as Record<string, THREE.IUniform>,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uLit, uShade;
        varying vec2 vP;
        #include <fog_pars_fragment>
        float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        void main() {
          vec2 p = vP * 0.035 + vec2(uTime * 0.012, uTime * 0.005);
          float n = vn(p) * 0.55 + vn(p * 2.1 + 7.3) * 0.3 + vn(p * 4.3 - 3.1) * 0.15;
          float a = smoothstep(0.42, 0.72, n);
          vec3 c = mix(uShade, uLit, smoothstep(0.45, 0.85, n));
          gl_FragColor = vec4(c, a * 0.9);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    const g = new THREE.PlaneGeometry(w + 2 * MARGIN, h + 2 * MARGIN);
    g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.position.set(w / 2, y, h / 2);
    this.mesh.frustumCulled = false;
    // After the dome, before everything on the islands (all of which is above it).
    this.mesh.renderOrder = -5;
  }

  set(l: DayLight): void {
    const u = this.mat.uniforms;
    (u.uLit!.value as THREE.Color).set(mix(mix(0xffffff, l.skyHorizon, 0.25), l.fog, 0.3 + 0.55 * l.night));
    (u.uShade!.value as THREE.Color).set(mix(mix(l.skyHorizon, 0x5a6478, 0.35), l.fog, 0.4 + 0.4 * l.night));
  }

  update(time: number): void {
    this.mat.uniforms.uTime!.value = time;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

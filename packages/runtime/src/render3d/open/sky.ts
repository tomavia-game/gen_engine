/**
 * Open-world sky: a gradient dome driven by the clock (day blue, sunset
 * glow, night navy), a sun disc with a halo, a moon, and stars that fade in at
 * night. Follows the camera so it is always at infinity.
 */
import * as THREE from "three";
import { rng } from "../../assets/hash";
import type { DayLight } from "./daynight";

export class OpenSky {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHor: { value: new THREE.Color() },
        uFog: { value: new THREE.Color() },
        uSun: { value: new THREE.Vector3(0, 1, 0) },
        uSunVis: { value: 1 },
        uMoon: { value: new THREE.Vector3(0, 1, 0) },
        uMoonVis: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uHor, uFog, uSun, uMoon;
        uniform float uSunVis, uMoonVis;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = h > 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 0.65, h), 0.7)) : mix(uHor, uFog, smoothstep(0.0, -0.12, h));
          float s = max(0.0, dot(d, normalize(uSun)));
          c += vec3(1.0, 0.85, 0.6) * (pow(s, 12.0) * 0.35 + pow(s, 600.0) * 2.5) * uSunVis;
          float m = max(0.0, dot(d, normalize(uMoon)));
          c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9993, 0.9996, m) * 1.2 + pow(m, 40.0) * 0.12) * uMoonVis;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), this.mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);
    const r = rng(9173);
    const pts: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = r() * Math.PI * 2, e = 0.06 + Math.asin(r()) * 0.95;
      pts.push(Math.cos(a) * Math.cos(e) * 760, Math.sin(e) * 760, Math.sin(a) * Math.cos(e) * 760);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false });
    this.stars = new THREE.Points(g, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.group.add(this.stars);
  }

  set(l: DayLight): void {
    const u = this.mat.uniforms;
    (u.uTop!.value as THREE.Color).set(l.skyTop);
    (u.uHor!.value as THREE.Color).set(l.skyHorizon);
    (u.uFog!.value as THREE.Color).set(l.fog);
    (u.uSun!.value as THREE.Vector3).set(...l.sun);
    u.uSunVis!.value = l.sunVis;
    (u.uMoon!.value as THREE.Vector3).set(...l.moon);
    u.uMoonVis!.value = l.moonVis;
    this.starMat.opacity = 0.85 * l.stars;
    this.stars.visible = l.stars > 0.02;
  }

  /** D2: the dome's radius (tiles); it follows the camera, so only the far plane cares. */
  setRadius(r: number): void {
    const k = r / 800;
    if (this.group.scale.x !== k) this.group.scale.setScalar(k);
  }

  update(cam: THREE.Vector3): void {
    this.group.position.copy(cam);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const o of this.group.children) {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material)?.dispose();
    }
  }
}

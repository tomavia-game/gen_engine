import * as THREE from "three";
import { hex, mix } from "../assets/color";
import { backdropCanvas } from "../assets/procedural";
import { rng } from "../assets/hash";
import { col, type Ctx3 } from "./context";
import type { Preset3 } from "./lighting";
import { drawnRings } from "../drawn/panorama";

export class Sky3 {
  readonly group = new THREE.Group();
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private rings: THREE.Mesh[] = [];
  private stars: THREE.Points | null = null;

  constructor(ctx: Ctx3, preset: Preset3) {
    const p = ctx.palette;
    const dim = preset.dim;
    const top = mix(hex(p.sky[0]), 0x000000, dim * 0.8);
    const hor = mix(hex(p.sky[1]), mix(hex(p.sky[0]), 0x000000, 0.6), dim);
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTop: { value: col(top) }, uHor: { value: col(hor) }, uHaze: { value: col(mix(hex(p.haze), hor, 0.5)) } },
      vertexShader: `
        varying vec3 vDir;
        void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uHor, uHaze;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 c = h > 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 0.7, h), 0.8)) : mix(uHor, uHaze, smoothstep(0.0, -0.3, h));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), this.domeMat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);

    if (preset.night && !ctx.look.indoor) {
      const r = rng(ctx.area.w * 7 + ctx.area.h);
      const pts: number[] = [];
      for (let i = 0; i < 260; i++) {
        const a = r() * Math.PI * 2, e = 0.08 + r() * 1.2;
        pts.push(Math.cos(a) * Math.cos(e) * 480, Math.sin(e) * 480, Math.sin(a) * Math.cos(e) * 480);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false }));
      this.stars.frustumCulled = false;
      this.group.add(this.stars);
    }

    const cx = ctx.area.w / 2, cy = ctx.area.h / 2;
    const R = Math.hypot(ctx.area.w, ctx.area.h) / 2;
    const drawn = drawnRings(ctx.spec, ctx.area, ctx.quality);
    if (drawn) {
      this.panorama(ctx, drawn, R, cx, cy);
      return;
    }
    const layers: ["far" | "mid", number, number, string][] = [
      ["far", R + 42, 26, p.far],
      ["mid", R + 22, 13, p.mid],
    ];
    for (const [depth, radius, height, tintS] of layers) {
      const key = ctx.area.backdrop.find((k) => k.endsWith(`:${depth}`)) ?? `backdrop:${ctx.area.biome}:${depth}`;
      let tex: THREE.Texture | null = null;
      let aspect = 4;
      const lt = ctx.lib.texture(key);
      if (lt) {
        tex = ctx.tex.three(lt.tex);
        aspect = lt.tex.width / Math.max(1, lt.tex.height);
      }
      if (!tex) {
        tex = ctx.tex.canvas(`backdrop:${depth}:${ctx.look.indoor}:${ctx.area.biome}`, () => backdropCanvas(depth, ctx.look.indoor, ctx.area.biome + depth));
        aspect = 2;
      }
      tex.wrapS = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      const circ = Math.PI * 2 * radius;
      const repeats = Math.max(1, Math.round(circ / (height * aspect)));
      const geo = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeats, 1 - uv.getY(i));
      const tint = col(mix(mix(0xffffff, hex(tintS), 0.55), hex(p.haze), depth === "far" ? 0.35 : 0.15)).multiplyScalar(1 - dim * 0.75);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: tint, side: THREE.BackSide, transparent: true, alphaTest: 0.05, fog: false, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(cx, height / 2 - 2, cy);
      m.renderOrder = depth === "far" ? -9 : -8;
      m.frustumCulled = false;
      this.rings.push(m);
      this.group.add(m);
    }
  }

  private panorama(ctx: Ctx3, layers: readonly HTMLCanvasElement[], R: number, cx: number, cy: number): void {
    layers.forEach((c, i) => {
      const back = layers.length - 1 - i;
      const tex = ctx.tex.canvas(`panorama:${ctx.area.regionId}:${ctx.area.id}:${i}`, () => c, true);
      const radius = R + 22 + back * 16, height = 26 + back * 12;
      const repeats = Math.max(2, Math.round((Math.PI * 2 * radius) / (height * (c.width / c.height))));
      const geo = new THREE.CylinderGeometry(radius, radius, height, 96, 1, true);
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * repeats, 1 - uv.getY(k));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false }));
      m.position.set(cx, height * 0.36, cy);
      m.renderOrder = -9 + i * 0.1;
      m.frustumCulled = false;
      this.rings.push(m);
      this.group.add(m);
    });
  }

  update(camPos: THREE.Vector3): void {
    this.dome.position.copy(camPos);
    this.stars?.position.copy(camPos);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.dome.geometry.dispose();
    this.domeMat.dispose();
    for (const r of this.rings) {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    }
    if (this.stars) {
      this.stars.geometry.dispose();
      (this.stars.material as THREE.Material).dispose();
    }
  }
}

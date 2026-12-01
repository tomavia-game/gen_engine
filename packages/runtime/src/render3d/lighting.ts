/**
 * Scene lighting per LIGHTING id and palette: hemisphere and ambient fill
 * from the palette, a key light (the sun or moon) with a shadow map that
 * follows the player, and a fixed pool of point lights handed each frame to
 * the strongest nearby sources (player lantern, emissive props, projectiles,
 * explosions). A fixed pool keeps the shader count stable: three recompiles
 * materials whenever the number of lights changes.
 */
import * as THREE from "three";
import type { Palette } from "@gen/design";
import { hex, mix, mul, scale } from "../assets/color";
import { noise1 } from "../assets/hash";

export interface Preset3 {
  /** Overall ambient (hemisphere) strength. */
  ambient: number;
  /** Key light strength and its elevation in degrees. */
  key: number;
  elev: number;
  /** Key azimuth: degrees from north, clockwise (light coming from that side). */
  azim: number;
  /** Player lantern radius in tiles (0 for none) and strength. */
  lantern: number;
  lanternI: number;
  /** Fog: start and end distance beyond the focus point (camera distance is added), in tiles. */
  fogNear: number;
  fogFar: number;
  /** How far toward black the fog and sky go. */
  dim: number;
  /** Point light strength for props. */
  props: number;
  night: boolean;
}

export function preset3(id: string): Preset3 {
  switch (id) {
    case "dusk":
      return { ambient: 0.75, key: 1.9, elev: 22, azim: 240, lantern: 5, lanternI: 0.5, fogNear: 8, fogFar: 48, dim: 0.15, props: 0.8, night: false };
    case "night":
      return { ambient: 0.38, key: 0.55, elev: 48, azim: 210, lantern: 8, lanternI: 0.9, fogNear: 2, fogFar: 30, dim: 0.5, props: 1.1, night: true };
    case "dark":
      return { ambient: 0.075, key: 0.06, elev: 60, azim: 200, lantern: 9, lanternI: 1.15, fogNear: -2, fogFar: 15, dim: 0.9, props: 1.1, night: true };
    case "interior":
      return { ambient: 0.62, key: 0.85, elev: 64, azim: 200, lantern: 6, lanternI: 0.45, fogNear: 6, fogFar: 40, dim: 0.35, props: 1, night: false };
    case "eerie":
      return { ambient: 0.45, key: 0.7, elev: 40, azim: 220, lantern: 7, lanternI: 0.7, fogNear: 0, fogFar: 26, dim: 0.4, props: 1, night: true };
    case "day":
    default:
      return { ambient: 0.95, key: 2.3, elev: 50, azim: 215, lantern: 0, lanternI: 0, fogNear: 12, fogFar: 60, dim: 0, props: 0.4, night: false };
  }
}

export interface LightReq {
  x: number;
  y: number;
  h: number;
  r: number;
  color: number;
  i: number;
  /** Higher wins a pool slot. */
  prio: number;
  flicker?: number;
}

export class Lighting {
  readonly group = new THREE.Group();
  readonly hemi: THREE.HemisphereLight;
  readonly key: THREE.DirectionalLight;
  private pool: THREE.PointLight[] = [];
  private reqs: LightReq[] = [];
  preset: Preset3;
  fogColor = new THREE.Color();
  private time = 0;
  /** Unit vector toward the key light; open worlds set it from the clock. */
  readonly keyDir = new THREE.Vector3();

  constructor(private palette: Palette, id: string, readonly quality: "low" | "high") {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.key = new THREE.DirectionalLight(0xffffff, 1);
    this.group.add(this.hemi, this.key, this.key.target);
    if (quality === "high") {
      this.key.castShadow = true;
      const s = this.key.shadow;
      s.mapSize.set(2048, 2048);
      s.camera.near = 1;
      s.camera.far = 120;
      const R = 22;
      Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R });
      s.camera.updateProjectionMatrix();
      s.bias = -0.0006;
      s.normalBias = 0.03;
      s.radius = 3;
    }
    const n = quality === "high" ? 8 : 4;
    for (let i = 0; i < n; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 8, 1);
      this.pool.push(p);
      this.group.add(p);
    }
    this.preset = preset3(id);
    this.set(palette, id);
  }

  set(palette: Palette, id: string): void {
    this.palette = palette;
    this.preset = preset3(id);
    const p = this.preset;
    const amb = hex(palette.ambient);
    const sky = mix(hex(palette.sky[1]), amb, 0.5);
    const ground = mix(hex(palette.shadow), hex(palette.mid), 0.35);
    // Night and dark keep a readable floor tinted by the palette's shadow.
    const nightCast = p.night ? mix(hex(palette.sky[0]), 0x5a6fb0, 0.4) : 0xffffff;
    this.hemi.color.set(mul(sky, mix(0xffffff, nightCast, p.night ? 0.6 : 0)));
    this.hemi.groundColor.set(ground);
    this.hemi.intensity = p.ambient * 1.6;
    const keyCol = p.night ? mix(hex(palette.key), 0x9fb6ff, 0.6) : id === "dusk" ? mix(hex(palette.key), 0xff9a5a, 0.35) : hex(palette.key);
    this.key.color.set(keyCol);
    this.key.intensity = p.key;
    const el = (p.elev * Math.PI) / 180, az = (p.azim * Math.PI) / 180;
    // Direction toward the light: azimuth measured from north (-Z) clockwise (+X).
    this.keyDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    // Fog: the palette haze, pulled toward the sky's shadow at night.
    this.fogColor.set(mix(hex(palette.haze), mix(hex(palette.sky[0]), 0x000000, 0.5), p.dim));
  }

  begin(dt: number): void {
    this.time += dt;
    this.reqs.length = 0;
  }

  add(r: LightReq): void {
    this.reqs.push(r);
  }

  /** Assign pool lights to the best requests near the focus point; place the key light's shadow over it. */
  end(fx: number, fy: number): void {
    const R = 24;
    const near = this.reqs.filter((q) => Math.abs(q.x - fx) < R + q.r && Math.abs(q.y - fy) < R + q.r);
    near.sort((a, b) => b.prio - a.prio || Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy));
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i]!;
      const q = near[i];
      if (!q) {
        p.intensity = 0;
        p.visible = false;
        continue;
      }
      p.visible = true;
      const f = q.flicker ? 1 + noise1(this.time * 9 + q.x * 3.1 + q.y, 5) * 0.12 * q.flicker : 1;
      p.position.set(q.x, q.h, q.y);
      p.color.set(q.color);
      p.distance = q.r * 1.25;
      // Linear falloff with a smooth cutoff at `distance`: intensity scales with the radius so a light of
      // r tiles brings ground at about a third of r up to its painted brightness (i = 1).
      p.intensity = q.i * f * Math.PI * Math.max(1.2, q.r * 0.32);
    }
    this.key.target.position.set(fx, 0, fy);
    this.key.position.set(fx + this.keyDir.x * 40, this.keyDir.y * 40, fy + this.keyDir.z * 40);
    this.key.target.updateMatrixWorld();
  }

  /** Softer colour for a light, so complementary ground does not band. */
  static soft(c: number): number {
    return mix(c, 0xffffff, 0.3);
  }

  dispose(): void {
    this.key.shadow.map?.dispose();
    for (const p of this.pool) p.dispose();
    this.key.dispose();
    this.hemi.dispose();
  }
}

export { scale as scaleColor };

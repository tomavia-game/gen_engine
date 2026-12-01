/**
 * Points of interest that are buildings (the safehouse, the garage, the
 * armory, the clinic) wear their set piece on the wall with the door: the
 * landmark's art (`landmark:<id>`, else `poi:<kind>:<biome>`) as a flat
 * storefront fixed to the facade, ground floor up, lit a little at night. A
 * landmark drawn as an upright card in the middle of its building's footprint
 * would poke out of the wall and stand on the player at the door; on the wall
 * it reads as the place's front and never hides anyone. POIs in the open
 * (clearings, piers, plazas) keep their card.
 *
 * One mesh per front, built when its art has loaded and the front is near.
 */
import * as THREE from "three";
import type { Area, Building, Poi } from "@gen/spec";
import type { AssetLibrary } from "../../assets/library";
import { objectArt } from "../../assets/placeholders";
import type { TexBridge } from "../textures";
import { SEE_THRU_GLSL, type SharedUniforms } from "../billboard";
import { FLOOR_H } from "./chunk";
import { openLook } from "./fallbackArt";

export interface FrontPlan {
  poi: Poi;
  /** Decor key of the landmark card this front replaces, and the slot keys to try, best first. */
  decor: string;
  keys: string[];
  /** Wall: centre on the wall line (sim x, y), outward normal, the wall's length. */
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  wall: number;
  floors: number;
}

/** Which wall of a building faces a door point: the side the door is beyond, else the nearest. */
export function doorWall(b: Building, door: { x: number; y: number }): { cx: number; cy: number; nx: number; ny: number; wall: number } {
  const { x, y, w, h } = b.rect;
  const cands = [
    { d: y - door.y, cx: door.x, cy: y, nx: 0, ny: -1, wall: w },
    { d: door.y - (y + h), cx: door.x, cy: y + h, nx: 0, ny: 1, wall: w },
    { d: x - door.x, cx: x, cy: door.y, nx: -1, ny: 0, wall: h },
    { d: door.x - (x + w), cx: x + w, cy: door.y, nx: 1, ny: 0, wall: h },
  ];
  const best = cands.reduce((a, c) => (c.d > a.d ? c : a));
  // Keep the front on the wall.
  if (best.ny !== 0) best.cx = Math.min(x + w - 0.6, Math.max(x + 0.6, best.cx));
  else best.cy = Math.min(y + h - 0.6, Math.max(y + 0.6, best.cy));
  return { cx: best.cx, cy: best.cy, nx: best.nx, ny: best.ny, wall: best.wall };
}

/** A front for every POI building with a door. */
export function planFronts(area: Area, biomeOf: (p: Poi) => string): FrontPlan[] {
  const o = area.open!;
  const byPoi = new Map<string, Building>();
  for (const b of o.buildings) if (b.poi) byPoi.set(b.poi, b);
  const out: FrontPlan[] = [];
  for (const p of o.pois) {
    const b = byPoi.get(p.id);
    if (!b || !p.door) continue;
    const w = doorWall(b, p.door);
    out.push({ poi: p, decor: `landmark:${p.id}`, keys: [`landmark:${p.id}`, `poi:${p.kind}:${biomeOf(p)}`], ...w, floors: b.floors });
  }
  return out;
}

interface Built {
  mesh: THREE.Mesh;
  mat: THREE.MeshLambertMaterial;
  plan: FrontPlan;
  /** 1 while the camera is behind the front's wall (only then can it stand between camera and player). */
  back: { value: number };
}

export class PoiFronts {
  readonly group = new THREE.Group();
  private built = new Map<string, Built>();
  private wait = 0;

  constructor(readonly plans: FrontPlan[], private lib: AssetLibrary, private tex: TexBridge, private ground: (x: number, y: number) => number, private area: Area, private shared?: SharedUniforms) {}

  /** Decor keys whose cards the fronts replace. */
  get replaced(): Set<string> {
    return new Set(this.plans.map((p) => p.decor));
  }

  /** Build fronts near the focus once their art has loaded; light them by night. */
  update(dt: number, fx: number, fy: number, radius: number, night: number, cam?: THREE.Vector3): void {
    for (const b of this.built.values()) {
      b.mat.emissiveIntensity = 0.12 + 0.5 * night;
      // Seen from its face the front is behind the player at its door and stays whole; seen from behind
      // (across the building) it opens with the see-through hole.
      // A player standing behind the front's plane (a front on a corner) is hidden by it too.
      if (cam) b.back.value = (cam.x - b.plan.cx) * b.plan.nx + (cam.z - b.plan.cy) * b.plan.ny < 0 || (fx - b.plan.cx) * b.plan.nx + (fy - b.plan.cy) * b.plan.ny < 0.2 ? 1 : 0;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.4;
    for (const p of this.plans) {
      if (this.built.has(p.poi.id) || Math.hypot(p.cx - fx, p.cy - fy) > radius) continue;
      const key = p.keys.find((k) => this.lib.has(k));
      if (!key) continue;
      const look = openLook(this.area.biome);
      const v = this.lib.visual(key, `ph:front:${p.poi.kind}`, () => objectArt("sign", look, 0xffd070));
      if (v.placeholder) continue;
      const f = this.tex.frames(v, key).idle?.[0];
      if (!f) continue;
      this.build(p, f);
    }
  }

  private build(p: FrontPlan, f: { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number }): void {
    // As wide as the wall allows (at most two storeys tall), standing on the pavement at the door.
    const aspect = f.w / f.h;
    let w = Math.min(p.wall - 0.4, 6.5);
    let h = w / aspect;
    const hMax = Math.min(FLOOR_H * Math.max(1, p.floors), FLOOR_H * 2.1);
    if (h > hMax) (h = hMax), (w = h * aspect);
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, f.uv.x + uv.getX(i) * f.uv.z, f.uv.y + (1 - uv.getY(i)) * f.uv.w);
    const mat = new THREE.MeshLambertMaterial({ map: f.tex, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: f.tex, emissiveIntensity: 0.12 });
    // A storefront between the camera and the player at its door opens up like the buildings do,
    // so the player (and the giver standing there) never vanish behind it.
    const shared = this.shared;
    const back = { value: 0 };
    if (shared) {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uSeeThru: shared.uSeeThru, uBack: back });
        sh.vertexShader = "varying float vViewDepth;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvViewDepth = -mvPosition.z;");
        sh.fragmentShader = `varying float vViewDepth;\nuniform float uBack;\n${SEE_THRU_GLSL}\n` + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uBack > 0.5) seeThru(vViewDepth);");
      };
      mat.customProgramCacheKey = () => "poi-front-seethru";
    }
    const mesh = new THREE.Mesh(geo, mat);
    // Facing out of the wall, a hair in front of it, the bottom slightly below the pavement.
    const gx = p.cx + p.nx * 0.08, gy = p.cy + p.ny * 0.08;
    mesh.position.set(gx, this.ground(p.cx + p.nx * 0.6, p.cy + p.ny * 0.6) + h / 2 - 0.05, gy);
    mesh.rotation.y = Math.atan2(p.nx, p.ny);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.built.set(p.poi.id, { mesh, mat, plan: p, back });
  }

  get count(): number {
    return this.built.size;
  }

  dispose(): void {
    for (const b of this.built.values()) {
      b.mesh.geometry.dispose();
      b.mat.dispose();
    }
    this.built.clear();
    this.group.removeFromParent();
  }
}

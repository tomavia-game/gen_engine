import * as THREE from "three";
import type { ScarKind } from "@gen/spec";
import { NO_LIGHTS, PATCH, type OpenScars } from "../../scars/open";
import { SCAR_TINTS } from "../../scars/tints";
import type { ChunkData } from "./chunk";
import { K } from "./geo";

const QUAD = 6;
const LAID: ReadonlySet<number> = new Set([K.Ground, K.Decal, K.Rock, K.Roof, K.Glow]);
const ROOF_SHARE = 0.75;
const FLAT = 0.6;

export function scarTint(data: ChunkData["opaque"], scars: OpenScars): Float32Array {
  const out = new Float32Array(data.count * 4);
  const c = new THREE.Color();
  for (let q = 0; q < data.count; q += QUAD) {
    const kind = kindOf(data, q, scars);
    if (!kind) continue;
    const part = Math.floor(data.meta[q * 2]! + 0.01);
    const t = SCAR_TINTS[kind];
    const [color, share] = part === K.Roof ? [t.ground[0], t.ground[1] * ROOF_SHARE] : part === K.Facade || part === K.Trim || part === K.Rock ? t.walls : [0, 0];
    c.setHex(color);
    const a = NO_LIGHTS.has(kind) ? -(share + 1) : share;
    for (let k = 0; k < QUAD; k++) out.set([c.r, c.g, c.b, a], (q + k) * 4);
  }
  return out;
}

function kindOf(data: ChunkData["opaque"], q: number, scars: OpenScars): ScarKind | null {
  return scars.kindAt((data.pos[q * 3]! + data.pos[(q + 2) * 3]!) / 2, (data.pos[q * 3 + 2]! + data.pos[(q + 2) * 3 + 2]!) / 2);
}

export class ScarCovers {
  private mats = new Map<ScarKind, THREE.MeshLambertMaterial>();

  constructor(private scars: OpenScars) {}

  meshes(data: ChunkData["opaque"]): THREE.Mesh[] {
    const by = new Map<ScarKind, number[]>();
    for (let q = 0; q < data.count; q += QUAD) {
      const part = Math.floor(data.meta[q * 2]! + 0.01);
      if (!LAID.has(part) || Math.abs(data.nrm[q * 3 + 1]!) < FLAT) continue;
      const kind = kindOf(data, q, this.scars);
      if (kind) (by.get(kind) ?? by.set(kind, []).get(kind)!).push(q);
    }
    const out: THREE.Mesh[] = [];
    for (const [kind, quads] of by) {
      const mat = this.material(kind);
      if (!mat) continue;
      const n = quads.length * QUAD;
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      quads.forEach((q, i) => {
        pos.set(data.pos.subarray(q * 3, (q + QUAD) * 3), i * QUAD * 3);
        nrm.set(data.nrm.subarray(q * 3, (q + QUAD) * 3), i * QUAD * 3);
        for (let k = 0; k < QUAD; k++) uv.set([data.pos[(q + k) * 3]! / PATCH, data.pos[(q + k) * 3 + 2]! / PATCH], (i * QUAD + k) * 2);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      out.push(mesh);
    }
    return out;
  }

  owns(mat: unknown): boolean {
    return [...this.mats.values()].includes(mat as THREE.MeshLambertMaterial);
  }

  private material(kind: ScarKind): THREE.MeshLambertMaterial | null {
    const had = this.mats.get(kind);
    if (had) return had;
    const ground = this.scars.ground(kind);
    if (!ground) return null;
    const map = new THREE.CanvasTexture(ground.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    const mat = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mats.set(kind, mat);
    return mat;
  }

  dispose(): void {
    for (const m of this.mats.values()) (m.map?.dispose(), m.dispose());
    this.mats.clear();
  }
}

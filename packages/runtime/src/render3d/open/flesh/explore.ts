/**
 * X1 exploration in the 3D open world (docs/FLESHOUT.md): the ways up (ladders,
 * drainpipes, vines) on the walls of walkable roofs, zip line cables with their posts,
 * roof clutter (vents, water tanks) on walkable roofs so they read as places to go,
 * frames and dark doors on buildings that can be entered, and a glint over every secret
 * not yet found (hidden once `foundIds` lists it).
 *
 * Built once per world from `open.climbs`, `open.secrets` and `open.buildings`; all
 * solid parts are one instanced box mesh (one draw call), the glints are sprites.
 * Returns null when the world has none of it. Placeholders drawn in code: no art.
 */
import * as THREE from "three";
import type { Building, SimState } from "@gen/spec";
import type { OpenExtra, OpenExtraCtx } from "../extras";
import { buildExploreParts, type Part } from "./exploreParts";

export function exploreExtra(ctx: OpenExtraCtx): OpenExtra | null {
  const o = ctx.init.area.open;
  if (!ctx.init.spec.open?.explore || !o) return null;
  const climbs = o.climbs ?? [];
  const secrets = (o.secrets ?? []).filter((s) => s.area === ctx.init.area.id);
  const doors = o.buildings.filter((b) => b.door && b.interior);
  if (!climbs.length && !secrets.length && !doors.length) return null;

  const top = (b: Building) => roofTop(ctx, b);
  const parts: Part[] = buildExploreParts(o.buildings, climbs, top, (x, y) => ctx.stand(x, y));
  const group = new THREE.Group();
  group.name = "explore";
  ctx.group.add(group);

  // Solid parts: one instanced unit box.
  const box = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(box, mat, Math.max(1, parts.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), col = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  parts.forEach((pt, i) => {
    p3.set(pt.x, pt.z, pt.y);
    q.setFromAxisAngle(up, pt.yaw);
    if (pt.pitch) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pt.pitch));
    s3.set(pt.sx, pt.sz, pt.sy);
    m4.compose(p3, q, s3);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.setHex(pt.color));
  });
  mesh.count = parts.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = ctx.init.quality === "high";
  mesh.frustumCulled = false;
  group.add(mesh);

  // Glints over secrets: gold for collectibles, pale blue for notes, white for stashes.
  const glints: { id: string; sprite: THREE.Sprite; x: number; y: number; z: number; phase: number }[] = [];
  const mats = new Map<string, THREE.SpriteMaterial>();
  const matFor = (kind: string) => {
    let m = mats.get(kind);
    if (!m) {
      const c = kind === "collectible" ? 0xffd24a : kind === "note" ? 0x9fd4ff : 0xffffff;
      m = new THREE.SpriteMaterial({ map: ctx.init.glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      mats.set(kind, m);
    }
    return m;
  };
  for (const s of secrets) {
    const b = s.level > 0 ? o.buildings.find((v) => v.walkRoof && s.x >= v.rect.x && s.x < v.rect.x + v.rect.w && s.y >= v.rect.y && s.y < v.rect.y + v.rect.h) : undefined;
    const z = (b ? top(b) + 0.12 : ctx.stand(s.x, s.y)) + 0.55;
    const sp = new THREE.Sprite(matFor(s.kind));
    sp.position.set(s.x, z, s.y);
    sp.scale.setScalar(s.kind === "collectible" ? 0.9 : 0.6);
    sp.renderOrder = 5;
    group.add(sp);
    glints.push({ id: s.id, sprite: sp, x: s.x, y: s.y, z, phase: (hash(s.id) % 628) / 100 });
  }

  let time = 0;
  let foundKey = "";
  return {
    prepare(state: SimState, _events, _alpha, dt) {
      time += dt;
      const ex = state.open?.explore;
      const ids = ex?.foundIds ?? [];
      const key = ids.join(",");
      if (key !== foundKey) {
        foundKey = key;
        const found = new Set(ids);
        for (const g of glints) g.sprite.visible = !found.has(g.id);
      }
      for (const g of glints) {
        if (!g.sprite.visible) continue;
        const k = 0.5 + 0.5 * Math.sin(time * 2.4 + g.phase);
        g.sprite.position.y = g.z + 0.12 * k;
        (g.sprite.material as THREE.SpriteMaterial).opacity = 0.55 + 0.45 * k;
      }
    },
    dispose() {
      ctx.group.remove(group);
      box.dispose();
      mat.dispose();
      mesh.dispose();
      for (const m of mats.values()) m.dispose();
    },
  };
}

/** Height of a building's flat roof, as chunk.ts draws it: the highest ground corner under it plus its storeys. */
function roofTop(ctx: OpenExtraCtx, b: Building): number {
  const { x, y, w, h } = b.rect;
  let hi = -Infinity;
  for (let cy = y; cy <= y + h; cy++) for (let cx = x; cx <= x + w; cx++) hi = Math.max(hi, ctx.ground(cx, cy));
  return (Number.isFinite(hi) ? hi : 0) + Math.max(1, b.floors) * 1.9;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

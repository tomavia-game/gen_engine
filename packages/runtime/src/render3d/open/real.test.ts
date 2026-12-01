// The open-world renderer's pure parts on the real generated worlds (W1's buildWorld), not the stand-in.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { BuiltWorld } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { buildChunk, CUBE_KINDS, FLOOR_H, roadDecals } from "./chunk";
import { Cutaway, focusSamples, occluders, segHitsBox, type CutBox } from "./cutaway";
import { planGates } from "./gatePlan";
import { OpenHeights } from "./heights";
import { OrbitCam } from "./orbitCam";
import { DynCards } from "./crowd";
import { makeShared } from "../billboard";

const worlds: [string, number, BuiltWorld][] = [];
for (const name of ["open_saltmarrow", "open_sundered_vale"]) for (const seed of [1, 2]) worlds.push([name, seed, buildWorld(OPEN_FIXTURES[name]!, seed)]);

function boxes(w: BuiltWorld): { id: number; box: CutBox }[] {
  const a = w.areas.open!;
  const h = new OpenHeights(a);
  return a.open!.buildings.map((b, id) => {
    const r = h.range(b.rect.x, b.rect.y, b.rect.w, b.rect.h);
    return { id, box: { x0: b.rect.x, z0: b.rect.y, x1: b.rect.x + b.rect.w, z1: b.rect.y + b.rect.h, lo: r.lo - 0.6, top: r.hi + b.floors * FLOOR_H + 0.5 } };
  });
}

describe("cutaway", () => {
  it("finds a segment through a box and misses one beside it", () => {
    const b: CutBox = { x0: 0, z0: 0, x1: 2, z1: 2, lo: 0, top: 4 };
    expect(segHitsBox([1, 1, -3], [1, 1, 5], b)).toBe(true);
    expect(segHitsBox([3, 1, -3], [3, 1, 5], b)).toBe(false);
    expect(segHitsBox([1, 5, -3], [1, 6, 5], b)).toBe(false);
  });

  it("cuts fast, grows back, and reports the cut height between the rim and the roof", () => {
    const c = new Cutaway();
    const box: CutBox = { x0: 0, z0: 0, x1: 4, z1: 4, lo: 0, top: 8 };
    c.update(0.1, [{ id: 3, box }]);
    const half = c.cuts(4)[0]!;
    expect(half.h).toBeLessThan(8.8);
    expect(half.h).toBeGreaterThan(0.9);
    c.update(0.3, [{ id: 3, box }]);
    expect(c.cuts(4)[0]!.h).toBeCloseTo(0.9, 5);
    for (let i = 0; i < 20; i++) c.update(0.1, []);
    expect(c.count).toBe(0);
  });

  it.each(worlds.filter(([n]) => n === "open_saltmarrow"))("on %s seed %i the start has a heading that shows the player", (_n, _s, w) => {
    // The orbit camera's start heading is the clearest of eight; on a generated city there is always
    // one that needs no more than one building cut away, and the cutaway clears the rest.
    const a = w.areas.open!;
    const st = a.anchors.start!;
    const cam = new OrbitCam();
    const h = new OpenHeights(a);
    const all = boxes(w);
    let best = Infinity;
    for (let k = 0; k < 8; k++) {
      const e = cam.eye((k * Math.PI) / 4, st.x, st.y, h.stand(st.x, st.y), cam.dist, 50);
      best = Math.min(best, occluders(focusSamples(st.x, st.y, h.stand(st.x, st.y), e), e, all).length);
    }
    expect(best).toBeLessThanOrEqual(1);
  });
});

describe("crowd batches", () => {
  it("draws every card that shares a texture in one instanced mesh, and grows past its capacity", () => {
    const dc = new DynCards(makeShared(), { lean: 0.4, castShadow: false });
    const a = new THREE.Texture(), b = new THREE.Texture();
    const card = { x: 1, y: 2, z: 0, w: 1, h: 1.4, uv: new THREE.Vector4(0, 0, 1, 1), ax: 0.5, ay: 1, flip: false, r: 1, g: 1, b: 1 };
    dc.begin();
    for (let i = 0; i < 150; i++) dc.add(i % 3 ? a : b, { ...card, x: i });
    dc.end();
    expect(dc.draws).toBe(2);
    const meshes = dc.group.children as THREE.InstancedMesh[];
    expect(meshes.length).toBe(2);
    expect(meshes.map((m) => m.count).sort((x, y) => x - y)).toEqual([50, 100]);
    // Positions survive a capacity growth mid-frame.
    const big = meshes.find((m) => m.count === 100)!;
    const m4 = new THREE.Matrix4();
    big.getMatrixAt(0, m4);
    expect(new THREE.Vector3().setFromMatrixPosition(m4).x).toBe(1);
    dc.begin();
    dc.end();
    expect(dc.draws).toBe(0);
    dc.dispose();
  });
});

describe("ground with no holes", () => {
  it.each(worlds.filter(([n]) => n === "open_saltmarrow"))("on %s seed %i every chunk's culling box holds all its geometry, and every tile has ground or a floor", (n, seed, w) => {
    // A building belongs to the chunk of its centre and its neighbours leave its tiles to it; when the
    // box was the chunk's own square, a building reaching over the edge was culled with its chunk and
    // the neighbour showed the sky through the ground (city, seed 2, while driving).
    const a = w.areas.open!;
    const spec = OPEN_FIXTURES[n]!;
    const defs = (w.blocks ?? []).map((id) => spec.blocks?.find((b) => b.id === id));
    const h = new OpenHeights(a, (i) => !!defs[a.open!.block[i]!]?.solid);
    const env = {
      area: a, heights: h, layer: () => 0, tileAt: (i: number) => a.tiles[i]!, blockAt: (i: number) => a.open!.block[i]!,
      blockDef: (b: number) => defs[b], biomeAt: () => a.biome, asCube: (d: { kind: string }) => CUBE_KINDS.has(d.kind) || d.kind === "station" || d.kind === "built",
    };
    const C = a.open!.chunk, cols = Math.ceil(a.w / C), rows = Math.ceil(a.h / C);
    const by = new Map<number, NonNullable<typeof a.open>["buildings"]>();
    for (const b of a.open!.buildings) {
      const k = Math.min(rows - 1, Math.floor((b.rect.y + b.rect.h / 2) / C)) * cols + Math.min(cols - 1, Math.floor((b.rect.x + b.rect.w / 2) / C));
      (by.get(k) ?? by.set(k, []).get(k)!).push(b);
    }
    const dec = new Map<number, ReturnType<typeof roadDecals>>();
    for (const d of roadDecals(a.open!.roads)) {
      const mx = (d.p[0]![0] + d.p[2]![0]) / 2, my = (d.p[0]![1] + d.p[2]![1]) / 2;
      const k = Math.min(rows - 1, Math.max(0, Math.floor(my / C))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(mx / C)));
      (dec.get(k) ?? dec.set(k, []).get(k)!).push(d);
    }
    const covered = new Uint8Array(a.w * a.h);
    let outside = 0;
    for (let k = 0; k < cols * rows; k++) {
      const d = buildChunk(env, k % cols, Math.floor(k / cols), by.get(k) ?? [], dec.get(k) ?? []);
      const p = d.opaque.pos;
      for (let v = 0; v < p.length; v += 3) {
        const x = p[v]!, z = p[v + 2]!;
        if (x < d.box.x0 - 1e-3 || x > d.box.x1 + 1e-3 || z < d.box.y0 - 1e-3 || z > d.box.y1 + 1e-3) outside++;
      }
      // Upward-facing triangles mark the tiles whose centres they cover.
      for (let t = 0; t < p.length; t += 9) {
        const ax = p[t]!, az = p[t + 2]!, bx = p[t + 3]!, bz = p[t + 5]!, cx = p[t + 6]!, cz = p[t + 8]!;
        if (Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) < 1e-6) continue;
        for (let ty = Math.floor(Math.min(az, bz, cz)); ty <= Math.floor(Math.max(az, bz, cz)); ty++)
          for (let tx = Math.floor(Math.min(ax, bx, cx)); tx <= Math.floor(Math.max(ax, bx, cx)); tx++) {
            if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) continue;
            const qx = tx + 0.5, qz = ty + 0.5;
            const s1 = (bx - ax) * (qz - az) - (bz - az) * (qx - ax), s2 = (cx - bx) * (qz - bz) - (cz - bz) * (qx - bx), s3 = (ax - cx) * (qz - cz) - (az - cz) * (qx - cx);
            if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) covered[ty * a.w + tx] = 1;
          }
      }
    }
    expect(outside).toBe(0);
    const holes: number[] = [];
    for (let i = 0; i < a.w * a.h; i++) if (!covered[i]) holes.push(i);
    expect(holes.slice(0, 5).map((i) => [i % a.w, Math.floor(i / a.w)])).toEqual([]);
  });
});

describe("gates", () => {
  it.each(worlds)("on %s seed %i every locked crossing is planned: a lifting bridge in the city, seal walls in the vale", (n, _seed, w) => {
    const a = w.areas.open!;
    const spec = OPEN_FIXTURES[n]!;
    const defs = (w.blocks ?? []).map((id) => spec.blocks?.find((b) => b.id === id));
    const plans = planGates(a, (b) => defs[b]);
    const gateDoors = a.spawns.filter((s) => s.props?.gate).length;
    expect(plans.filter((p) => p.kind !== "seal").length).toBe(gateDoors);
    if (n === "open_saltmarrow") expect(plans.some((p) => p.kind === "bridge")).toBe(true);
    else expect(plans.filter((p) => p.kind === "seal").length).toBeGreaterThanOrEqual(2);
    // A closed bridge's gap is drawn as water between quays, not as the deck.
    const br = plans.find((p) => p.kind === "bridge");
    if (br) {
      const h = new OpenHeights(a, (i) => !!defs[a.open!.block[i]!]?.solid);
      const gap = new Set<number>();
      for (let y = Math.floor(br.y); y < Math.ceil(br.y + br.h); y++) for (let x = Math.floor(br.x); x < Math.ceil(br.x + br.w); x++) gap.add(y * a.w + x);
      const env = {
        area: a, heights: h, layer: () => 0, tileAt: (i: number) => a.tiles[i]!, blockAt: (i: number) => a.open!.block[i]!,
        blockDef: (b: number) => defs[b], biomeAt: () => a.biome, asCube: () => true, gap: (i: number) => gap.has(i),
      };
      const C = a.open!.chunk;
      const d = buildChunk(env, Math.floor((br.x + br.w / 2) / C), Math.floor((br.y + br.h / 2) / C), [], []);
      expect(d.water?.count ?? 0).toBeGreaterThan(0);
    }
  });
});

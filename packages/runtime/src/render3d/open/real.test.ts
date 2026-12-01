// The open-world renderer's pure parts on the real generated worlds (W1's buildWorld), not the stand-in.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { BuiltWorld } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { FLOOR_H } from "./chunk";
import { Cutaway, focusSamples, occluders, segHitsBox, type CutBox } from "./cutaway";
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

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Tile } from "@gen/spec";
import { Geo, extrudeCell } from "./geo";
import { LiveCells3 } from "./liveCells";

const W = 6, H = 5, mat = () => new THREE.MeshBasicMaterial();
const make = () => {
  const tiles = new Array<number>(W * H).fill(Tile.Empty), c = () => new THREE.Color(1, 1, 1);
  const live = new LiveCells3({ w: W, h: H, tiles, wallH: () => 1.5, hole: (t) => t === Tile.Pit || t === Tile.Water, top: c(), side: c(), deep: c(), bed: c(), waterY: -0.2, mats: () => ({ ground: mat(), shaft: mat(), walls: [mat(), mat()], low: [mat(), mat()], spike: mat(), water: mat() }) });
  return { live, tiles };
};

describe("3D ground, one cell at a time", () => {
  it("cuts a changed cell and its four neighbours out of the fixed ground, and no more", () => {
    const { live } = make(), cut: number[] = [];
    live.watch({ cut: (i) => cut.push(i) });
    live.set(2, 2, { tile: Tile.Solid });
    expect(cut.sort((a, b) => a - b)).toEqual([W + 2, 2 * W + 1, 2 * W + 2, 2 * W + 3, 3 * W + 2]);
    expect(live.flush()).toBe(true);
    expect(live.flush()).toBe(false);
  });
  it("does nothing for a cell that already is what was asked", () => {
    const { live } = make();
    live.set(2, 2, { tile: Tile.Empty });
    live.set(-1, 2, { tile: Tile.Solid });
    expect([live.count, live.flush()]).toEqual([0, false]);
  });
  it("tints a cell without touching its neighbours", () => {
    const { live } = make();
    live.set(1, 1, { tint: 0x88ccff });
    expect(live.count).toBe(1);
  });
  it("raises a wall, opens a pit and floods it", () => {
    const { live, tiles } = make();
    for (const tile of [Tile.Solid, Tile.Pit, Tile.Water, Tile.Hazard, Tile.Low, Tile.Empty]) {
      live.set(3, 2, { tile });
      live.flush();
      expect(tiles[2 * W + 3]).toBe(tile);
      expect(live.group.children.length).toBeGreaterThan(0);
    }
  });
  it("removes only the cut cell from a built mesh", () => {
    const geo = new Geo(), c = new THREE.Color(1, 1, 1);
    for (const x of [0, 1]) (geo.owner = x), extrudeCell(geo, 0, x, 0, () => false, () => 1, c, c);
    const g = geo.build(), all = Array.from(g.index!.array).filter((v, i, l) => i % 3 !== 0 || l[i + 1] !== v).length;
    geo.cut(0);
    const left = Array.from(g.index!.array).filter((v, i, l) => i % 3 !== 0 || l[i + 1] !== v).length;
    expect(left).toBeLessThan(all);
    expect(left).toBeGreaterThan(0);
  });
});

/**
 * #28: in natural top-view areas every solid cell the hero can bump into is drawn as wall, except
 * a set piece's own ground, which the set piece covers. Real fixture worlds.
 */
import { describe, expect, it } from "vitest";
import { Tile, type Area } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { naturalWallMask } from "./walls";

const spec = FIXTURES.top_lanternfox!;
const areas = (seed: number) => Object.values(buildWorld(spec, seed).areas).filter((a) => a.view === "top");
const isSetPiece = (key: string) => key.startsWith("landmark:") || key.startsWith("objtype:") || /:structure$/.test(key);

/** Solid cells next to walkable floor, where the hero can walk into them. */
function edgeSolids(a: Area): number[] {
  const out: number[] = [];
  for (let i = 0; i < a.w * a.h; i++) {
    if (a.tiles[i] !== Tile.Solid) continue;
    const x = i % a.w, y = (i - x) / a.w;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => a.tiles[(y + dy!) * a.w + x + dx!] === Tile.Empty)) out.push(i);
  }
  return out;
}

/** The old rule: every solid cell inside a set piece's drawing box was drawn as plain ground. */
function oldHidden(a: Area): Set<number> {
  const hidden = new Set<number>();
  for (const d of a.decor) {
    if (!isSetPiece(d.key)) continue;
    const obj = d.key.startsWith("objtype:");
    const rw = obj ? 1 : 2.6 * (d.scale || 1), rh = obj ? 2 : 4.5 * (d.scale || 1);
    for (let y = Math.floor(d.y - rh); y <= Math.floor(d.y + 0.5); y++)
      for (let x = Math.floor(d.x - rw); x <= Math.floor(d.x + rw); x++) if (x >= 0 && y >= 0 && x < a.w && y < a.h) hidden.add(y * a.w + x);
  }
  return hidden;
}

describe("natural walls draw what blocks (#28)", () => {
  it("draws every solid cell as wall except a set piece's own ground", () => {
    for (const seed of [1, 2, 3]) {
      for (const a of areas(seed)) {
        const m = naturalWallMask(a);
        for (let i = 0; i < a.w * a.h; i++) {
          if (a.tiles[i] !== Tile.Solid) expect(m.mass[i], `${a.id} ${i}`).toBe(0);
          else expect(m.mass[i] + m.footprint[i], `${a.id} cell ${i}`).toBe(1);
        }
        // Nothing is planted over a set piece; its footprint is always inside its bare box.
        for (let i = 0; i < a.w * a.h; i++) if (m.footprint[i]) expect(m.bare[i]).toBe(1);
      }
    }
  });

  it("the case is real: tree-line cells near a landmark used to be drawn as open ground", () => {
    let fixed = 0;
    for (const seed of [1, 2, 3]) {
      const road = areas(seed).find((a) => a.id === "marsh_road")!;
      const m = naturalWallMask(road);
      const hidden = oldHidden(road);
      for (const i of edgeSolids(road)) if (hidden.has(i) && !m.footprint[i]) {
        expect(m.mass[i]).toBe(1);
        fixed++;
      }
    }
    expect(fixed).toBeGreaterThan(0);
  });

  it("a house lot stays the house's ground, so it is not shaded or planted", () => {
    const town = areas(1).find((a) => a.id === "lowmarsh")!;
    const m = naturalWallMask(town);
    expect(m.footprint.reduce((n, v) => n + v, 0)).toBeGreaterThan(0);
  });
});

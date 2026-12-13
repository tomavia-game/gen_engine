import { describe, expect, it } from "vitest";
import { Tile, type Area, type Asset, type Decor } from "@gen/spec";
import { planDecor, readsAsLoot } from "./decorPlan";

const asset = (id: string, roles: string[], tiles = 1.5): Asset => ({
  id, kind: "prop", name: id, tags: [], desc: "", biomes: [], file: `${id}.webp`, w: 10, h: 10, frames: {}, tiles,
  facing: "none", hue: 0, hueShare: 0, colors: [], roles, source: { model: "", sheet: "", batch: "" },
});

function area(decor: Decor[], opts: { solidRow?: number; pathCol?: number } = {}): Area {
  const w = 40, h = 30;
  const tiles = new Array(w * h).fill(Tile.Empty);
  const floor = new Array(w * h).fill(1);
  if (opts.solidRow !== undefined) for (let x = 0; x < w; x++) tiles[opts.solidRow * w + x] = Tile.Solid;
  if (opts.pathCol !== undefined) for (let y = 0; y < h; y++) floor[y * w + opts.pathCol] = 2;
  return {
    id: "a", regionId: "a", view: "top", layout: "top_town", w, h, tiles, mat: new Array(w * h).fill(0), materials: [{ key: "" }],
    floor, rooms: [], spawns: [], decor, anchors: {}, exits: [], biome: "village", palette: "p", lighting: "day", weather: "none", backdrop: [], route: [],
  };
}

const D = (key: string, x: number, y: number): Decor => ({ key, x, y, layer: "mid", scale: 1, flip: false });
const cat = (k: string) => k.split(":")[2] ?? "small";

describe("planDecor", () => {
  const pools: Record<string, Asset[]> = {
    "prop:village:tall": [asset("maypole", ["tall", "pillar"]), asset("oak", ["tall", "tree"])],
    "prop:village:structure": [asset("house", ["structure"], 5)],
    "prop:village:small": [asset("flower", ["small"], 0.6)],
  };
  const pool = (k: string) => pools[k] ?? [];

  it("never draws the same distinctive asset twice close together", () => {
    const decor = [0, 1, 2, 3, 4, 5].map((i) => D("prop:village:tall", 10 + i * 1.2, 10));
    const { picks } = planDecor(area(decor), cat, pool, { naturalWalls: false });
    const maypoles = picks.filter((p) => p.asset === "maypole");
    expect(maypoles.length).toBeLessThanOrEqual(1);
  });

  it("keeps structures and thins filler per cell", () => {
    const decor = [D("prop:village:structure", 3, 3), ...Array.from({ length: 12 }, (_, i) => D("prop:village:small", 1 + (i % 4), 1 + Math.floor(i / 4)))];
    const { picks, stats } = planDecor(area(decor), cat, pool, { naturalWalls: false });
    expect(picks.some((p) => p.d.key.endsWith("structure"))).toBe(true);
    expect(stats.droppedDensity).toBeGreaterThan(0);
  });

  it("clears paths and leaves solid mass to the terrain's planting", () => {
    const decor = [D("prop:village:small", 20.5, 5.5), D("prop:village:tall", 8.5, 12.9), D("prop:village:structure", 20.5, 8)];
    const { picks, stats } = planDecor(area(decor, { solidRow: 12, pathCol: 20 }), cat, pool, { naturalWalls: true });
    expect(stats.droppedPath).toBe(1);
    expect(stats.droppedSolid).toBe(1);
    expect(picks.map((p) => p.d.key)).toEqual(["prop:village:structure"]);
  });

  it("does not draw scenery crates and pots on walkable ground, where they would look like loot (#18)", () => {
    const decor = [D("prop:village:container", 6.5, 6.5), D("prop:village:container", 9.5, 12.9), { ...D("prop:village:container", 14.5, 4.5), layer: "back" as const }];
    const a = area(decor, { solidRow: 12 });
    const { picks, stats } = planDecor(a, cat, pool, { naturalWalls: false });
    expect(stats.droppedLoot).toBe(1);
    // The one on the wall row and the one against the back wall stay.
    expect(picks.map((p) => [p.d.x, p.d.y])).toEqual(expect.arrayContaining([[9.5, 12.9], [14.5, 4.5]]));
    expect(picks.some((p) => p.d.x === 6.5)).toBe(false);
    // Side view keeps its containers: they are background there.
    expect(readsAsLoot({ ...a, view: "side" }, decor[0]!, "container")).toBe(false);
    expect(readsAsLoot(a, D("prop:village:rock", 6.5, 6.5), "rock")).toBe(false);
  });
});

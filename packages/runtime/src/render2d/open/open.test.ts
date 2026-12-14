import { describe, expect, it } from "vitest";
import { PAINTED_ROAD_STYLES, Tile, districtAt } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Cell, applyEdits, chunksFor, classifyArea, roadMarkings, surfaceOf } from "./classify";
import { clockPreset, nightness } from "./daynight";
import { vehiclePaint, vehicleTrim } from "./looks";
import { mockClock, mockOpenState, mockOpenWorld } from "./mock";
import { paletteById } from "@gen/design";
import { buildWorld } from "@gen/worldgen";

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;

describe("open-world tile classes", () => {
  it("reads surfaces from material slot keys", () => {
    expect(surfaceOf("terrain:city:road")).toBe(Cell.Road);
    expect(surfaceOf("terrain:downtown:sidewalk")).toBe(Cell.Sidewalk);
    expect(surfaceOf("terrain:meadow:path")).toBe(Cell.Path);
    expect(surfaceOf("terrain:city:plaza")).toBe(Cell.Paving);
    expect(surfaceOf("terrain:meadow:ground")).toBe(Cell.Ground);
    expect(surfaceOf(undefined)).toBe(Cell.Ground);
  });

  it("classifies a city into roads, sidewalks, buildings and water", () => {
    const world = mockOpenWorld(city);
    const area = world.areas.open!;
    const g = classifyArea(area, world, city);
    const count = (k: number) => g.kind.filter((v) => v === k).length;
    for (const k of [Cell.Road, Cell.Sidewalk, Cell.Building, Cell.Water, Cell.Cliff, Cell.Ground]) expect(count(k), `kind ${k}`).toBeGreaterThan(0);
    // Every building tile is solid and every solid tile under a footprint is a building.
    for (let i = 0; i < g.kind.length; i++) if (g.kind[i] === Cell.Building) expect(area.tiles[i]).toBe(Tile.Solid);
    expect(g.chunkBuildings.flat().length).toBeGreaterThanOrEqual(area.open!.buildings.length);
    expect(roadMarkings(area).some((m) => m.style === "double")).toBe(true);
  });

  it("draws upright blocks as props over ground, flat ones into the chunk", () => {
    const world = mockOpenWorld(vale);
    const g = classifyArea(world.areas.open!, world, vale);
    const ids = world.blocks!;
    let trees = 0, rocks = 0;
    for (let i = 0; i < g.block.length; i++) {
      const id = ids[g.block[i]!];
      if (id === "oak_tree") { trees++; expect(g.kind[i]).not.toBe(Cell.Block); }
      if (id === "stone_rock") { rocks++; expect(g.kind[i]).toBe(Cell.Block); }
    }
    expect(trees).toBeGreaterThan(20);
    expect(rocks).toBeGreaterThan(5);
  });

  it("applies edits, marks only the touched chunks dirty, and restores undone cells", () => {
    const world = mockOpenWorld(vale);
    const area = world.areas.open!;
    const g = classifyArea(area, world, vale);
    const i = g.block.findIndex((b) => world.blocks![b] === "stone_rock");
    const applied = new Map<number, number>();
    const dirty = applyEdits(area, g, [i, Tile.Empty, 0], applied);
    expect(g.kind[i]).toBe(Cell.Ground);
    expect(dirty.size).toBeGreaterThanOrEqual(1);
    expect(dirty.size).toBeLessThanOrEqual(4);
    expect(applyEdits(area, g, [i, Tile.Empty, 0], applied).size).toBe(0);
    applyEdits(area, g, [], applied);
    expect(g.kind[i]).toBe(Cell.Block);
  });

  it("streams the chunks around a view, nearest first", () => {
    const list = chunksFor({ x0: 30, y0: 36, x1: 58, y1: 52 }, 2, 32, 4, 4);
    expect(list[0]).toBe(1 * 4 + 1);
    expect(list).toEqual([5, 4]);
    expect(list).not.toContain(15);
    expect(list.every((c) => c >= 0 && c < 16)).toBe(true);
  });

  it("builds the mock worlds deterministically", () => {
    expect(JSON.stringify(mockOpenWorld(city))).toBe(JSON.stringify(mockOpenWorld(city)));
    const s = mockOpenState(city, mockOpenWorld(city), 22, { drive: true });
    expect(s.open!.vehicle).not.toBeNull();
    expect(s.open!.clock.phase).toBe("night");
  });
});

describe("day and night", () => {
  it("darkens through dusk into night and back at dawn", () => {
    const n = [12, 17, 19, 21, 0, 4, 6, 8].map((h) => nightness(mockClock(h)));
    expect(n[0]).toBe(0);
    expect(n[3]!).toBeGreaterThan(n[2]!);
    expect(n[4]).toBeCloseTo(1);
    expect(n[7]!).toBeLessThan(n[5]!);
    const p = paletteById("golden_hour");
    const day = clockPreset(mockClock(12), p), night = clockPreset(mockClock(0), p);
    expect(day.level).toBe(1);
    expect(night.level).toBeLessThan(0.5);
    expect(night.player).toBeGreaterThan(0);
  });
});

describe("vehicle paint", () => {
  it("takes the first colour word of the look, and a trim when one is named", () => {
    expect(vehiclePaint("small yellow hatchback car", "x")).toBe(0xe8c23a);
    expect(vehiclePaint("navy and white police car with a light bar", "x")).toBe(0x23315e);
    expect(vehicleTrim("navy and white police car with a light bar")).toBe(0xe8e6e0);
    expect(vehicleTrim("white delivery van with a parcel logo")).toBeNull();
    expect(vehiclePaint("battered wagon", "a")).toBe(vehiclePaint("battered wagon", "a"));
  });
});

describe("lane paint follows the district's style", () => {
  it("paints roads of modern districts only: a village or old-town road is bare", () => {
    for (const spec of Object.values(OPEN_FIXTURES)) {
      const area = Object.values(buildWorld(spec!, spec!.meta.seed).areas).find((a) => a.open)!;
      const styleAt = (x: number, y: number) => area.open!.districts.find((d) => d.regionId === districtAt(area, x, y))?.style ?? "";
      const marks = roadMarkings(area);
      // A road may cross a district border, so a painted stretch only has to touch a modern district.
      for (const m of marks) {
        const touches = [[m.x0, m.y0], [(m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2], [m.x1, m.y1]].some(([x, y]) => PAINTED_ROAD_STYLES.has(styleAt(x!, y!)));
        expect(touches).toBe(true);
      }
      const anyModern = area.open!.districts.some((d) => PAINTED_ROAD_STYLES.has(d.style));
      if (!anyModern) expect(marks.length).toBe(0);
    }
  });
});

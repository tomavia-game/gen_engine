import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { SCAR_KINDS, Tile, districtAt, isRazed, scarredArea, type Area, type GameSpec, type ScarKind } from "@gen/spec";
import { buildWorld } from "../build";
import { checkScars } from "../check";

const KINDS = Object.keys(SCAR_KINDS) as ScarKind[];

function scarred(fixture: GameSpec, kinds: readonly ScarKind[]): GameSpec {
  const spec = structuredClone(fixture);
  const districts = spec.regions.filter((r) => r.layout === "top_open");
  spec.scars = kinds.map((kind, i) => ({ id: `scar_${i}`, region: districts[(i + 1) % districts.length]!.id, kind, text: "" }));
  return spec;
}
const bare = (a: Area) => ({ ...a, scars: undefined });

describe.each(Object.entries(OPEN_FIXTURES))("the ground of %s changes for good", (_, fixture) => {
  it.each([KINDS.slice(0, 4), KINDS.slice(4)])("every place, road and mission stays in reach after %s, %s, %s and %s", (...kinds) => {
    const spec = scarred(fixture, kinds as ScarKind[]);
    const world = buildWorld(spec, 3);
    const open = world.areas.open!;
    expect(bare(open)).toEqual(bare(buildWorld(fixture, 3).areas.open!));
    expect(checkScars(spec, world)).toEqual([]);
    for (const s of spec.scars!) {
      const c = open.scars![s.id]!;
      expect(c.opens.length, `${s.kind} opens something`).toBeGreaterThan(0);
      if (!["emptied", "rebuilt"].includes(s.kind)) expect(c.closes.length, `${s.kind} closes something`).toBeGreaterThan(0);
      for (const [i] of c.tiles) expect(districtAt(open, (i % open.w) + 0.5, Math.floor(i / open.w) + 0.5)).toBe(s.region);
    }
  }, 120_000);

  it("the changed place knows what it lost and who left", () => {
    const spec = scarred(fixture, ["collapsed", "occupied"]);
    const base = buildWorld(spec, 1).areas.open!;
    const after = scarredArea(base, ["scar_0", "scar_1"]);
    const { razed, shut } = base.scars!.scar_0!.open!;
    expect(after.open!.roads.edges.length).toBe(base.open!.roads.edges.length - shut.length - base.scars!.scar_1!.open!.shut.length);
    expect(after.open!.buildings.length).toBe(base.open!.buildings.length);
    for (const i of razed) expect(isRazed(after.open!.buildings[i]!)).toBe(true);
    const district = after.open!.districts.find((d) => d.regionId === spec.scars![1]!.region)!;
    expect([district.peds, district.traffic, district.scarred]).toEqual([0, 0, ["occupied"]]);
    after.open!.chunkSpawns.flat().forEach((k) => expect(after.spawns[k]).toBeDefined());
    expect(after.open!.chunkSpawns.flat()).toHaveLength(after.spawns.length);
    expect(after.spawns.filter((s) => s.uid.startsWith("s:")).length).toBeGreaterThan(2);
    for (const s of after.spawns) {
      const i = Math.floor(s.y) * after.w + Math.floor(s.x);
      if (base.tiles[i] !== Tile.Water) expect(after.tiles[i]).not.toBe(Tile.Water);
    }
  });

  it("the same seed gives the same change", () => {
    const spec = scarred(fixture, ["burned", "flooded"]);
    expect(buildWorld(spec, 5).areas.open!.scars).toEqual(buildWorld(spec, 5).areas.open!.scars);
  });
});

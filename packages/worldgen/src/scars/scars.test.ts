import { describe, expect, it } from "vitest";
import { SCAR_KINDS, Tile, scarredArea, type Area, type BuiltWorld, type GameSpec, type ScarKind } from "@gen/spec";
import { buildWorld } from "../build";
import { checkWorld } from "../check";
import { ALL_LAYOUTS, syntheticSpec } from "../synthetic";

const KINDS = Object.keys(SCAR_KINDS) as ScarKind[];
const LAYOUTS = ALL_LAYOUTS.filter((l) => l !== "top_open" && l !== "top_interior");
const SEEDS = 3;

function scarred(layout: string, seed: number, kinds: ScarKind[]): GameSpec {
  const spec = syntheticSpec({ layout, seed });
  spec.scars = kinds.map((kind, i) => ({ id: `scar_${i}`, region: "main", kind, text: "" }));
  return spec;
}

const withScars = (world: BuiltWorld, ids: string[]): BuiltWorld => ({ ...world, areas: { ...world.areas, main: scarredArea(world.areas.main!, ids) } });
const issues = (spec: GameSpec, world: BuiltWorld) => checkWorld(spec, world).issues.map((i) => `${i.kind} ${i.what}`);
const fresh = (spec: GameSpec, world: BuiltWorld, ids: string[]) => {
  const before = new Set(issues(spec, world));
  return issues(spec, withScars(world, ids)).filter((i) => !before.has(i));
};
const bare = (a: Area) => ({ ...a, scars: undefined });

describe("the changes a scar makes to a place", () => {
  for (const layout of LAYOUTS) {
    it(`${layout}: every kind keeps the place whole, alone and with the others, on many seeds`, () => {
      let opened = 0;
      let changes = 0;
      for (let seed = 1; seed <= SEEDS; seed++) {
        const kinds = KINDS.map((_, i) => KINDS[(i * 3 + seed * 2) % KINDS.length]!).slice(0, 4);
        const spec = scarred(layout, seed, kinds);
        const world = buildWorld(spec, seed);
        const area = world.areas.main!;
        const plain = buildWorld({ ...spec, scars: undefined }, seed);
        expect(bare(area), `${layout} ${seed}: the place before the change`).toEqual(bare(plain.areas.main!));
        const ids = spec.scars!.map((s) => s.id);
        expect(Object.keys(area.scars!)).toEqual(ids);
        for (const set of [...ids.map((id) => [id]), ids.slice(0, 2), ids.slice(1, 3), ids, ids.slice().reverse()]) {
          expect(fresh(spec, world, set), `${layout} ${seed} ${set.map((id) => area.scars![id]!.kind).join("+")}`).toEqual([]);
        }
        for (const id of ids) {
          changes++;
          if (area.scars![id]!.opens.length) opened++;
        }
      }
      expect(opened / changes, layout).toBeGreaterThanOrEqual(0.75);
    });
  }

  it("the same seed gives the same change", () => {
    const spec = scarred("top_dungeon", 9, ["burned", "collapsed"]);
    expect(buildWorld(spec, 9)).toEqual(buildWorld(spec, 9));
  });

  it("opened ground has a floor and new walls have a look", () => {
    const spec = scarred("top_overworld", 3, ["collapsed"]);
    const area = buildWorld(spec, 3).areas.main!;
    const after = scarredArea(area, ["scar_0"]);
    for (const [i, t] of area.scars!.scar_0!.tiles) {
      if (t === Tile.Solid) expect(after.mat[i]).toBeGreaterThan(0);
      else expect(after.floor![i]).toBeGreaterThan(0);
    }
  });
});

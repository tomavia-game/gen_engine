import { describe, expect, it } from "vitest";
import { BIOMES, SUBSTANCES, Stuff, Tile, parseSpec, type GameSpec, type SubstanceId } from "@gen/spec";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../../build";
import { checkWorld } from "../../check";
import { ALL_LAYOUTS, syntheticSpec } from "../../synthetic";
import { FINALE_SUFFIX } from "../..";
import { spentIssues, spentWorld } from ".";

const GAMES: [string, GameSpec][] = Object.entries(REGIONAL_FIXTURES).map(([id, spec]) => [id, parseSpec(spec)]);
const poured = (spec: GameSpec, substance: SubstanceId): GameSpec => ({
  ...structuredClone(spec),
  signature: { name: "The Jar", rule: "", lesson: "", power: "pour", substance, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery" },
});

describe("stuff in every layout and look", () => {
  const looks = Object.keys(BIOMES);
  const all = Object.keys(SUBSTANCES) as SubstanceId[];
  for (const layout of ALL_LAYOUTS.filter((l) => l !== "top_open" && l !== "top_interior"))
    it(`${layout}: never adds a fault, and the way holds once it has all burned`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const spec = syntheticSpec({ layout, seed, biome: looks[(seed * 5) % looks.length]!, gate: seed % 3 ? "none" : "ability", gateAbility: "swim" });
        const game = poured(spec, all[seed % all.length]!);
        const world = buildWorld(game, seed);
        const known = checkWorld(spec, buildWorld(spec, seed)).issues.map((i) => i.what);
        expect(checkWorld(game, world).issues.filter((i) => !known.includes(i.what)), `${layout} ${seed}`).toEqual([]);
        expect(spentIssues(game, world), `${layout} ${seed}`).toEqual([]);
      }
    });
});

describe("stuff laid over a whole game", () => {
  for (const [id, spec] of GAMES)
    for (const substance of Object.keys(SUBSTANCES) as SubstanceId[])
      it(`${id} with ${substance}: every place has some, and the way holds once it has all burned`, () => {
        for (const seed of [1, 2, 3]) {
          const game = poured(spec, substance);
          const world = buildWorld(game, seed);
          expect(checkWorld(game, world).issues).toEqual(checkWorld(spec, buildWorld(spec, seed)).issues);
          expect(spentIssues(game, world)).toEqual([]);
          for (const area of Object.values(world.areas)) {
            expect(area.stuff).toHaveLength(area.w * area.h);
            if (!area.id.endsWith(FINALE_SUFFIX) && !area.spawns.some((s) => s.kind === "boss")) expect(area.stuff!.filter((k) => k !== Stuff.None).length, area.id).toBeGreaterThan(5);
            for (const p of Object.values(area.anchors)) expect(area.stuff![Math.floor(p.y - (area.view === "side" ? 1 : 0)) * area.w + Math.floor(p.x)], `${area.id} arrival`).toBe(Stuff.None);
          }
          if (seed === 1) expect(buildWorld(game, seed)).toEqual(world);
        }
      });

  it("leaves a game without the power as it was", () => {
    for (const [, spec] of GAMES) for (const area of Object.values(buildWorld(spec, 5).areas)) expect(area.stuff).toBeUndefined();
  });

  it("knows a way that fire would take", () => {
    const spec = poured(GAMES.find(([, g]) => g.meta.view === "side")![1], "fire");
    const world = buildWorld(spec, 1);
    const area = world.areas[world.startArea]!;
    area.tiles.forEach((t, i) => {
      if (t === Tile.OneWay || t === Tile.Solid) area.stuff![i] = Stuff.Timber;
    });
    delete area.sites;
    expect(spentIssues(spec, world).length).toBeGreaterThan(0);
    expect(spentWorld(world).areas[area.id]!.tiles).not.toContain(Tile.OneWay);
  });
});

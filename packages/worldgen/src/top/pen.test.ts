import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_PUZZLE_OUTSIDE, Tile, parseSpec, type Area, type GameSpec, type Spawn } from "@gen/spec";
import { buildWorld, checkWorld, puzzlesOf } from "../index";
import { syntheticSpec } from "../synthetic";
import { PEN_SIGN } from "./pen";
import { platesReached } from "./push";

const stored = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(join(__dirname, "../../../../docs/study", file), "utf8")) as { spec: unknown }).spec);
const RAMEN = "2026-12-23/bundles/ramen-run.json";
const NIGHT = "2026-12-23/bundles/museum-night.json";
const HERON = "2026-12-17/bundles/hotel-heron.json";
const at = (spec: GameSpec, gen: number): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, gen } });
const next = (spec: GameSpec) => at(spec, GEN_PUZZLE_OUTSIDE);
const hash = (spec: GameSpec, seed?: number) => createHash("sha256").update(JSON.stringify(buildWorld(spec, seed))).digest("hex").slice(0, 16);
const of = (area: Area, type: string): Spawn[] => area.spawns.filter((s) => s.objectType === type);
const signs = (area: Area) => area.spawns.filter((s) => s.props?.text === PEN_SIGN || s.props?.text?.startsWith("The way on answers"));
const issues = (spec: GameSpec, seed: number) => checkWorld(spec, buildWorld(spec, seed)).issues.filter((i) => i.kind !== "away");

function standing(spec: GameSpec, area: Area, seed: number): number {
  const doors = of(area, "door").filter((d) => d.props?.gate?.ref.startsWith(`${area.id}_pen_`));
  expect(signs(area).map((s) => s.props!.text), `seed ${seed}`).toEqual(doors.map(() => PEN_SIGN));
  const reached = platesReached(area, spec);
  for (const d of doors) {
    const flag = d.props!.gate!.ref;
    const plates = of(area, "pressure_plate").filter((p) => p.props?.flag === flag);
    expect(plates.map((p) => reached.has(p.uid)), `seed ${seed}`).toEqual([true]);
    expect(plates[0]!.y, `seed ${seed}`).toBeGreaterThan(d.y);
    const inside = area.spawns.filter((s) => s !== d && Math.abs(s.x - d.x) < 3 && s.y < d.y && s.y > d.y - 3);
    expect(inside.map((s) => s.objectType).sort(), `seed ${seed}`).toEqual(["chest", "switch"]);
  }
  return doors.length;
}

describe("a puzzle beat outside a dungeon (#326)", () => {
  it("builds the pushed-block gate on Clover Farm, on the stored seed and others", () => {
    const spec = next(stored(RAMEN));
    for (const seed of [spec.meta.seed, 1, 2, 3, 4, 5]) {
      const world = buildWorld(spec, seed);
      expect(standing(spec, world.areas.clover_farm!, seed), `seed ${seed}`).toBe(1);
      expect(puzzlesOf(spec, world).get("clover_farm"), `seed ${seed}`).toBe(1);
      expect(issues(spec, seed), `seed ${seed}`).toEqual([]);
    }
  });

  it("builds one in every place of The Lantern Girl and in the dining room of Pearls in the Snow", () => {
    const night = next(stored(NIGHT)), heron = next(stored(HERON));
    const built = buildWorld(night);
    expect(standing(night, built.areas.sculpture_garden!, night.meta.seed)).toBe(1);
    expect(standing(night, built.areas.glass_roof!, night.meta.seed)).toBe(1);
    expect(standing(heron, buildWorld(heron).areas.dining_room!, heron.meta.seed)).toBe(1);
  });

  it("keeps the worlds of the stored games", () => {
    const worlds: [string, string, string][] = [
      [RAMEN, "cb95df0b53e72af7", "45ec332b953ef84a"],
      [NIGHT, "5388c7f26469563b", "5fec0243ce33d900"],
      [HERON, "82a5db4f926e247f", "e033f26a0fe2d8d1"],
    ];
    for (const [file, own, seven] of worlds) {
      const spec = stored(file);
      expect([hash(spec), hash(spec, 7), hash(at(spec, 2))], file).toEqual([own, seven, own]);
    }
  });

  for (const layout of ["top_overworld", "top_town"])
    it(`${layout}: a gate that opens or no sign, and nothing cut off`, () => {
      let built = 0, asked = 0;
      for (let seed = 1; seed <= 36; seed++) {
        const beats = seed % 2 ? ["intro", "npc", "puzzle", "landmark", "treasure", "rest", "exit"] : ["intro", "shop", "puzzle", "secret", "puzzle", "rest", "exit"];
        const spec = next(syntheticSpec({ layout, seed, size: (["S", "M", "L"] as const)[seed % 3], beats }));
        const world = buildWorld(spec, seed);
        const n = standing(spec, world.areas.main!, seed);
        expect(puzzlesOf(spec, world).get("main"), `seed ${seed}`).toBe(n);
        expect(issues(spec, seed), `seed ${seed}`).toEqual([]);
        built += n;
        asked += beats.filter((b) => b === "puzzle").length;
      }
      expect(built).toBeGreaterThan(asked * 0.8);
    });

  it("leaves every open cell outside the fence joined to the start", () => {
    const spec = next(stored(RAMEN));
    for (const seed of [spec.meta.seed, 1, 2, 3]) {
      const area = buildWorld(spec, seed).areas.clover_farm!;
      const door = of(area, "door").find((d) => d.props?.gate?.ref.includes("_pen_"))!;
      const shut = new Set([Math.floor(door.y) * area.w + door.x - 1, Math.floor(door.y) * area.w + door.x]);
      const start = area.anchors["from:kettle_harbour"]!;
      const seen = new Set<number>();
      const queue = [Math.floor(start.y) * area.w + Math.floor(start.x)];
      while (queue.length) {
        const k = queue.pop()!;
        if (seen.has(k) || shut.has(k) || ![Tile.Empty, Tile.Water, Tile.Breakable].includes(area.tiles[k] as 0)) continue;
        seen.add(k);
        queue.push(k + 1, k - 1, k + area.w, k - area.w);
      }
      const cut = area.tiles.map((t, k) => [t, k]).filter(([t, k]) => t === Tile.Empty && !seen.has(k!) && !shut.has(k!)).length;
      expect(cut, `seed ${seed}`).toBe(8);
    }
  });

  it("puts up no sign when nothing in the game is worth fencing in, or in an arena", () => {
    const poor = next(stored(RAMEN));
    poor.items = poor.items.filter((i) => !["upgrade", "heal", "consumable", "currency"].includes(i.kind));
    const farm = buildWorld(poor).areas.clover_farm!;
    expect(signs(farm)).toEqual([]);
    expect(of(farm, "pressure_plate")).toEqual([]);
    const arena = next(syntheticSpec({ layout: "top_arena", seed: 3, beats: ["intro", "puzzle", "waves", "exit"] }));
    expect(signs(buildWorld(arena).areas.main!)).toEqual([]);
  });
});

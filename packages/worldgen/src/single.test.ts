import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ONE_COPY, GEN_OPEN_SECRETS, Tile, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld, copiesOf, everBreaksBlocks, singleItems, startBreaksBlocks } from "./index";

const stored = (round: string, slug: string): GameSpec =>
  parseSpec((JSON.parse(readFileSync(path.join(__dirname, `../../../docs/study/${round}/bundles/${slug}.json`), "utf8")) as { spec: unknown }).spec);
const atVersion = (spec: GameSpec, gen: number): GameSpec => ({ ...spec, meta: { ...spec.meta, gen } });
const hash = (spec: GameSpec) => createHash("sha1").update(JSON.stringify(buildWorld(spec, spec.meta.seed))).digest("hex");
const night = stored("2026-12-23", "museum-night");
const tiles = stored("2026-12-23", "pharaoh-tiles");
const library = stored("2026-12-16", "sunken-library");

describe("one copy of a key item (#307, #261)", () => {
  const cards = ["blue_key_card", "red_key_card", "gold_key_card", "the_lantern_girl"];

  it("the stored museum holds every card and the painting twice, the new build once", () => {
    const before = buildWorld(night), after = buildWorld(atVersion(night, GEN_ONE_COPY));
    for (const item of cards) {
      expect(copiesOf(night, before, item).length, item).toBe(2);
      expect(copiesOf(night, after, item).length, item).toBe(1);
      expect(copiesOf(night, after, item)[0]!.written, item).toBe(true);
    }
    expect(copiesOf(night, after, "the_lantern_girl")[0]!.spawn).toMatchObject({ ref: "pickup_painting", x: 30.5, y: 5.5 });
    expect(copiesOf(night, after, "red_key_card")[0]!.spawn).toMatchObject({ ref: "chest_red_card", x: 42.5, y: 20.5 });
  });

  it("a written key behind its own door moves to the place the generator chose before the door", () => {
    const after = buildWorld(atVersion(night, GEN_ONE_COPY));
    expect(copiesOf(night, buildWorld(night), "gold_key_card").map((c) => [c.spawn.x, c.spawn.y])).toEqual([[9.5, 20.5], [20.5, 8.5]]);
    expect(copiesOf(night, after, "gold_key_card")[0]!.spawn).toMatchObject({ ref: "chest_gold_card", x: 9.5, y: 20.5 });
  });

  it("a written copy that waits on a plate no block reaches gives way to the generated one", () => {
    const spec = structuredClone(atVersion(night, GEN_ONE_COPY));
    spec.objects = spec.objects.filter((o) => o.id !== "block_statue");
    const before = copiesOf(spec, buildWorld(atVersion(spec, 2)), "red_key_card");
    const after = copiesOf(spec, buildWorld(spec), "red_key_card");
    expect(before.map((c) => c.written).sort()).toEqual([false, true]);
    expect(after.map((c) => c.written)).toEqual([false]);
  });

  it("a written chest with a gate of its own is never moved away from it (sunken-library, seed 1)", () => {
    const spec = atVersion(library, GEN_ONE_COPY);
    const [copper] = copiesOf(spec, buildWorld(spec, 1), "copper_key");
    expect(copiesOf(spec, buildWorld(library, 1), "copper_key").some((c) => c.written && c.spawn.props?.gate?.kind === "clear")).toBe(true);
    expect(copper!.written).toBe(false);
    expect(copper!.spawn.props?.gate).toBeUndefined();
  });

  it("no needed single item lies twice and every place is reached, on five seeds of three games", () => {
    for (const spec of [night, tiles, library].map((s) => atVersion(s, GEN_ONE_COPY))) for (const seed of [spec.meta.seed, 1, 2, 3, 4]) {
      const world = buildWorld(spec, seed);
      for (const item of singleItems(spec, world)) expect(copiesOf(spec, world, item).length, `${spec.meta.title} ${seed} ${item}`).toBeLessThan(2);
      expect(checkWorld(spec, world).issues.filter((i) => i.kind !== "away"), `${spec.meta.title} ${seed}`).toEqual([]);
    }
  });

  it("a counted collectible keeps its spare copies", () => {
    const after = buildWorld(atVersion(tiles, GEN_ONE_COPY));
    expect(singleItems(tiles, after).has("golden_scarab")).toBe(false);
    expect(copiesOf(tiles, after, "golden_scarab").length).toBe(copiesOf(tiles, buildWorld(tiles), "golden_scarab").length);
  });

  it("a key two locks use up is not a single item", () => {
    const spec = structuredClone(night);
    const door = structuredClone(spec.objects.find((o) => o.id === "door_vault")!);
    door.gate!.ref = "red_key_card";
    spec.objects.push({ ...door, id: "door_second" });
    expect(singleItems(night, buildWorld(night)).has("red_key_card")).toBe(true);
    expect(singleItems(spec, buildWorld(spec)).has("red_key_card")).toBe(false);
  });
});

describe("a secret's screen for a hero without an attack (#299)", () => {
  const blocks = (spec: GameSpec) => Object.values(buildWorld(spec).areas).reduce((n, a) => n + a.tiles.filter((t) => t === Tile.Breakable).length, 0);

  it("knows which heroes break blocks", () => {
    expect(startBreaksBlocks(tiles)).toBe(false);
    expect(everBreaksBlocks(tiles)).toBe(false);
    expect(startBreaksBlocks(library)).toBe(true);
  });

  it("the stored games are sealed with blocks, the new builds are not", () => {
    for (const spec of [night, tiles]) {
      expect(blocks(spec), spec.meta.title).toBeGreaterThan(0);
      expect(blocks(atVersion(spec, GEN_OPEN_SECRETS)), spec.meta.title).toBe(0);
    }
  });

  it("a dungeon's secret room is open too, and an armed hero keeps the blocks", () => {
    const spec = structuredClone(tiles);
    spec.regions.find((r) => r.id === "dark_tombs")!.beats.splice(5, 0, { beat: "secret", ref: "" });
    const dungeon = (s: GameSpec) => buildWorld(s).areas.dark_tombs!.tiles.filter((t) => t === Tile.Breakable).length;
    expect(dungeon(spec)).toBeGreaterThan(0);
    expect(dungeon(atVersion(spec, GEN_OPEN_SECRETS))).toBe(0);
    spec.weapons.find((w) => w.id === "reed_pen")!.kind = "melee_swing";
    expect(dungeon(atVersion(spec, GEN_OPEN_SECRETS))).toBeGreaterThan(0);
  });
});

describe("stored games build as before (generator version 3)", () => {
  it("worlds without the version keep their recorded hashes", () => {
    expect(hash(night)).toBe("4cfdb62a3d5631d4dc6e15cf851f11a49e54b96a");
    expect(hash(tiles)).toBe("b30530a4dcbcf11c2311afc5ae9def5ebf108931");
    expect(hash(library)).toBe("f6836a1bb540b1365da43dcd5e12941bf17eba22");
    expect(hash(FIXTURES.side_emberwake!)).toBe("6fdd603b6401a8cb3e21d75ee02036665c52a73e");
    expect(hash(FIXTURES.top_lanternfox!)).toBe("eb9bc21866da6867db0feeda49cc380195042a53");
  });

  it("version 2 has neither rule", () => {
    for (const spec of [night, tiles]) expect(hash(atVersion(spec, 2)), spec.meta.title).toBe(hash(spec));
  });
});

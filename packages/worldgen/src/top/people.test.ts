import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_PEOPLE_AT, GEN_PEOPLE_SEEN, parseSpec, type Area, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld } from "../index";
import { ALL_LAYOUTS, syntheticSpec } from "../synthetic";
import { BESIDE, DECOR_SIZE, PERSON_BODY, decorCategory, hiddenPeople, peopleAway } from "./people";

const ROOT = join(__dirname, "../../../..");
const stored = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(join(ROOT, "docs/study", file), "utf8")) as { spec: unknown }).spec);
const RONIN = "2026-12-23/bundles/ronin-bridge.json";
const at = (spec: GameSpec, gen: number): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, gen } });
const seenVersion = (spec: GameSpec) => at(spec, Math.max(GEN_PEOPLE_SEEN, GEN_PEOPLE_AT));
const hidden = (spec: GameSpec, seed?: number) => Object.values(buildWorld(spec, seed).areas).flatMap((a) => hiddenPeople(a, spec).map((p) => p.spawn.ref));
const hash = (spec: GameSpec) => createHash("sha256").update(JSON.stringify(buildWorld(spec))).digest("hex").slice(0, 16);
const npc = (area: Area, ref: string) => area.spawns.find((s) => s.kind === "npc" && s.ref === ref)!;

describe("people can be seen (#316)", () => {
  it("finds Fumi, Tomoe and Jiro hidden in Red Maple Pass as published", () => {
    expect(hidden(stored(RONIN))).toEqual(expect.arrayContaining(["fumi", "tomoe", "jiro"]));
  });

  it("is an error of the world check from GEN_PEOPLE_SEEN on, and none for a stored game", () => {
    const old = stored(RONIN);
    const world = buildWorld(old);
    expect(checkWorld(old, world).ok).toBe(true);
    const kinds = checkWorld(at(old, GEN_PEOPLE_SEEN), world).issues.map((i) => i.kind);
    expect(kinds).toContain("hidden");
  });

  it("shows everyone in Red Maple Pass at the new version, on many seeds", () => {
    const spec = seenVersion(stored(RONIN));
    for (const seed of [spec.meta.seed, 1, 2, 3, 7, 42]) {
      expect(hidden(spec, seed), `seed ${seed}`).toEqual([]);
      expect(checkWorld(spec, buildWorld(spec, seed)).issues, `seed ${seed}`).toEqual([]);
    }
  });

  it("draws one building per lot and puts no second one over it", () => {
    const area = buildWorld(seenVersion(stored(RONIN))).areas.kaede_village!;
    const marks = area.decor.filter((d) => d.key.startsWith("landmark:"));
    expect(marks.length).toBe(3);
    for (const m of marks) expect(area.decor.filter((d) => d !== m && decorCategory(d.key) === "structure" && d.x === m.x && d.y === m.y)).toEqual([]);
  });

  for (const layout of ALL_LAYOUTS.filter((l) => l.startsWith("top_"))) {
    it(`${layout}: nobody is hidden and everyone is reached`, () => {
      for (let seed = 1; seed <= 24; seed++) {
        const spec = seenVersion(syntheticSpec({ layout, seed, size: (["S", "M", "L"] as const)[seed % 3], difficulty: 1 + (seed % 10) }));
        expect(hidden(spec), `seed ${seed}`).toEqual([]);
        expect(checkWorld(spec, buildWorld(spec)).issues.filter((i) => i.kind !== "away"), `seed ${seed}`).toEqual([]);
      }
    });
  }
});

describe("people stand where the game says (#318)", () => {
  it("puts Jiro beside the Second Bridge at the new version, and far from it as published", () => {
    const tiles = (spec: GameSpec) => {
      const a = buildWorld(spec).areas.maple_pass!;
      const p = npc(a, "jiro"), l = a.anchors.second_bridge!;
      return Math.hypot(p.x - l.x, p.y - l.y);
    };
    expect(tiles(stored(RONIN))).toBeGreaterThan(40);
    expect(tiles(seenVersion(stored(RONIN)))).toBeLessThan(4);
  });

  it("places every person of the game within reach of their landmark", () => {
    const spec = seenVersion(stored(RONIN));
    for (const a of Object.values(buildWorld(spec).areas)) expect(peopleAway(a, spec), a.id).toEqual([]);
    expect(BESIDE).toBeLessThan(10);
  });

  for (const shut of ["key_door", "puzzle", "boss"] as const) it(`a person stays before a ${shut} on the way to their landmark, and the check says so`, () => {
    const spec = seenVersion(stored(RONIN));
    const region = spec.regions.find((r) => r.id === "maple_pass")!;
    const i = region.beats.findIndex((b) => b.ref === "second_bridge");
    region.beats.splice(i, 0, { beat: shut, ref: "" });
    const world = buildWorld(spec);
    expect(peopleAway(world.areas.maple_pass!, spec).map((p) => p.spawn.ref)).toEqual(["jiro"]);
    expect(checkWorld(spec, world).issues.some((x) => x.kind === "away")).toBe(true);
  });
});

describe("stored games build as before", () => {
  const BEFORE: Record<string, string> = {
    side_emberwake: "74ab4084a6ab7191",
    top_lanternfox: "e4b77138ed3738df",
    open_saltmarrow: "1aecc0009acdc8a4",
    open_sundered_vale: "296d3c76441f36e4",
  };
  const BUNDLES: Record<string, string> = {
    [RONIN]: "78d288996e032d2f",
    "2026-12-23/bundles/pharaoh-tiles.json": "b8187643392353dc",
    "2026-12-14/bundles/hotel-heron.json": "7865d886f60c4089",
    "2026-12-14-b/bundles/pumpkin-watch.json": "3ab233021cae60bc",
    "2026-12-16/bundles/sunken-library.json": "339eac866a6214df",
    "2026-12-17/bundles/flooded-mine.json": "f4875a9490319e2b",
  };
  for (const [name, want] of Object.entries(BEFORE)) it(name, () => expect(hash(FIXTURES[name]!)).toBe(want));
  for (const [file, want] of Object.entries(BUNDLES)) it(file, () => expect(hash(stored(file))).toBe(want));
});

describe("the sizes the check assumes", () => {
  const assets = Object.values((JSON.parse(readFileSync(join(ROOT, "library/manifest.json"), "utf8")) as {
    assets: Record<string, { kind: string; roles: string[]; tiles: number; frames: Record<string, { w: number; h: number }[]> }>;
  }).assets);
  const sized = (list: typeof assets) => list.map((a) => { const f = Object.values(a.frames)[0]![0]!; return { h: a.tiles, w: (a.tiles * f.w) / f.h }; });

  it("no library picture is taller than its category's size, and nine in ten are no wider", () => {
    for (const [cat, size] of Object.entries(DECOR_SIZE)) {
      const list = sized(assets.filter((a) => a.kind === "prop" && a.roles.includes(cat)));
      expect(list.length, cat).toBeGreaterThan(10);
      expect(Math.max(...list.map((s) => s.h)), cat).toBeLessThanOrEqual(size.h);
      expect(list.filter((s) => s.w <= size.w + 0.01).length / list.length, cat).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("a person is as tall as the tallest character picture", () => {
    expect(Math.max(...sized(assets.filter((a) => a.kind === "character")).map((s) => s.h))).toBe(PERSON_BODY.h);
  });
});

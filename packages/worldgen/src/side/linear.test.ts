import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_OWN_GATES, Tile, parseSpec, type Area, type GameSpec } from "@gen/spec";
import { sideReach, sideTouch } from "../check/side";
import { buildWorld, checkWorld } from "../index";
import { jumper } from "../physics";
import { syntheticSpec } from "../synthetic";

const ROOT = path.join(__dirname, "../../../..");
const REPRO = "docs/study/2026-12-23/data/derelict-nine/repro/specs/";
const load = (rel: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as { spec: unknown }).spec);
const worldHash = (spec: GameSpec, seed: number) => createHash("sha256").update(JSON.stringify(buildWorld(spec, seed))).digest("hex").slice(0, 16);

const STORED: [string, number, string][] = [
  [`${REPRO}lin-dock.json`, 7920, "b19b558ca8a9d436"],
  [`${REPRO}lin-dock.json`, 2, "e239af063840910a"],
  ["docs/study/2026-12-16/bundles/tide-knight.json", 1, "4c3b4d183723a1a7"],
];

describe("side_linear: a stored game keeps its world", () => {
  for (const [rel, seed, want] of STORED) {
    it(`${path.basename(rel)} seed ${seed} builds byte-identical without a version and at 1 and 2`, () => {
      for (const gen of [undefined, 1, 2]) {
        const spec = load(rel);
        if (gen) spec.meta.gen = gen;
        expect(worldHash(spec, seed), `gen ${gen}`).toBe(want);
      }
    });
  }
});

function threeWays(seed: number): GameSpec {
  const spec = syntheticSpec({ layout: "side_linear", seed, gate: "none", abilities: [], beats: ["intro", "platforming", "rest", "landmark", "gauntlet", "exit"], jump: 1 + (seed % 5), difficulty: 3 });
  spec.meta.gen = GEN_OWN_GATES;
  const next = spec.regions[1]!;
  for (const id of ["cellar", "tower"]) spec.regions.push({ ...structuredClone(next), id, name: id, boss: "", beats: structuredClone(next.beats.filter((b) => b.beat !== "boss")) });
  spec.regions[0]!.connections = [
    { to: "tower", gate: { kind: "ability", ref: "wall_jump", n: 1 } },
    { to: "cellar", gate: { kind: "key", ref: "gate_key", n: 1 } },
    { to: "next" },
  ];
  const door = { ...structuredClone(spec.objects[0]!), type: "door" as const, text: "", at: "" };
  spec.objects.push({ ...door, id: "cellar_door", gate: { kind: "key", ref: "gate_key", n: 1 } }, { ...door, id: "store_door", gate: { kind: "key", ref: "spare_key", n: 1 } });
  return spec;
}

function reached(spec: GameSpec, area: Area, open: string[]): string[] {
  const j = jumper(spec.player, []);
  const closed = new Set(area.spawns.filter((s) => s.props?.gate && !open.includes(s.ref)).map((s) => s.uid));
  const r = sideReach(area, j, { abilities: new Set(), closed }, area.anchors.start!);
  return area.exits.filter((e) => {
    for (let y = e.rect.y; y < e.rect.y + e.rect.h; y++) for (let x = e.rect.x; x < e.rect.x + e.rect.w; x++) if (sideTouch(r, x + 0.5, y + 1, j.H, false)) return true;
    return false;
  }).filter((e) => !e.gate).map((e) => e.toArea).sort();
}

describe("side_linear: each gate stands before its own exit (#313)", () => {
  it("one free and two gated exits: the free one is reached with no ability and no key, the gated ones are not", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const spec = threeWays(seed);
      const area = buildWorld(spec, seed).areas.main!;
      expect(area.exits.find((e) => e.toArea === "tower")!.gate, `seed ${seed}`).toEqual({ kind: "ability", ref: "wall_jump", n: 1 });
      expect(reached(spec, area, []), `seed ${seed}`).toEqual(["next"]);
      expect(reached(spec, area, ["cellar_door"]), `seed ${seed} with the key`).toEqual(["cellar", "next"]);
    }
  });

  it("the porch of a locked room leaves the player five tiles to stand before the door", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const spec = threeWays(seed);
      const area = buildWorld(spec, seed).areas.main!;
      const { x, y } = area.anchors["to:cellar"]!;
      for (let k = 0; k <= 5; k++) expect(area.tiles[y * area.w + Math.floor(x) - k], `seed ${seed} tile ${k}`).toBe(Tile.OneWay);
    }
  });

  it("a player who comes back stands in front of the exit, with no gate between them and any other", () => {
    const spec = threeWays(4);
    const area = buildWorld(spec, 4).areas.main!;
    const closed = new Set(area.spawns.filter((s) => s.props?.gate).map((s) => s.uid));
    const j = jumper(spec.player, []);
    for (const id of ["next", "cellar", "tower"]) {
      const r = sideReach(area, j, { abilities: new Set(), closed }, area.anchors[`from:${id}`]!);
      for (const to of ["to:next", "to:cellar", "to:tower"]) expect(sideTouch(r, area.anchors[to]!.x, area.anchors[to]!.y, j.H), `${id} ${to}`).toBe(true);
    }
  });

  for (const name of ["lin-dock", "lin-tide"]) {
    it(`${name} (a flattened hub) passes the checks on seeds 1 to 12`, () => {
      const spec = load(`${REPRO}${name}.json`);
      spec.meta.gen = GEN_OWN_GATES;
      for (let seed = 1; seed <= 12; seed++) expect(checkWorld(spec, buildWorld(spec, seed)).issues, `seed ${seed}`).toEqual([]);
    });
  }

  it("synthetic stages of every size pass the checks", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const spec = syntheticSpec({ layout: "side_linear", seed, size: (["S", "M", "L"] as const)[seed % 3], difficulty: 1 + (seed % 10) });
      spec.meta.gen = GEN_OWN_GATES;
      expect(checkWorld(spec, buildWorld(spec)).issues, `seed ${seed}`).toEqual([]);
    }
  });
});

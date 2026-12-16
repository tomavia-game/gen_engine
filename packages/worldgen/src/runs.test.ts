/**
 * #220: the run worlds of a roguelite (Fox Fold, round C). Run 0 is the stored world byte for byte; the
 * other run seeds rebuild each chambers floor: other walls and room sizes, other foes (kinds, number,
 * places). The order of the rooms on a floor, the chests and the people stay.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, runWorldSeed } from "@gen/spec";
import { buildWorld } from "./index";

const stored = parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-16/data/paper-fox/bundle.json", import.meta.url), "utf8")).spec);
const runs = parseSpec({ ...stored, meta: { ...stored.meta, runs: 3 } });

describe("run worlds of Fox Fold", () => {
  it("run 0 is the stored game's world, byte for byte", () => {
    expect(JSON.stringify(buildWorld(runs, runWorldSeed(runs, 0)))).toBe(JSON.stringify(buildWorld(stored, stored.meta.seed)));
  });

  it("each other run rebuilds every floor: walls and foes differ, the beats in order and the chests stay", () => {
    const worlds = [0, 1, 2].map((r) => buildWorld(runs, runWorldSeed(runs, r)));
    for (const id of Object.keys(worlds[0]!.areas)) {
      const tiles = worlds.map((w) => JSON.stringify(w.areas[id]!.tiles));
      const foes = worlds.map((w) => JSON.stringify(w.areas[id]!.spawns.filter((s) => s.kind === "enemy").map((s) => [s.ref, Math.round(s.x), Math.round(s.y)])));
      expect(new Set(tiles).size).toBe(3);
      expect(new Set(foes).size).toBe(3);
      const beats = worlds.map((w) => w.areas[id]!.rooms.map((r) => r.beat).join(","));
      expect(new Set(beats).size).toBe(1);
      const chests = worlds.map((w) => w.areas[id]!.spawns.filter((s) => s.kind === "object" && /chest/.test(s.ref)).map((s) => s.ref).sort().join(","));
      expect(new Set(chests).size).toBe(1);
    }
  });

  it("a run world is the same every time it is built", () => {
    const s = runWorldSeed(runs, 2);
    expect(JSON.stringify(buildWorld(runs, s))).toBe(JSON.stringify(buildWorld(runs, s)));
  });
});

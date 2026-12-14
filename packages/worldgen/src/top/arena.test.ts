import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ARENA_PYLONS, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "../index";

/** Straw Sentinel (study 2026-12-14, pumpkin-watch-02): beats waves ... boss in one top_arena region. */
function pumpkinWatch(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const bossSpawns = (spec: GameSpec) => Object.values(buildWorld(spec, spec.meta.seed).areas).flatMap((a) => a.spawns.filter((s) => s.kind === "boss"));

describe("top_arena: a boss after the waves (#68)", () => {
  it("lists the boss as a dormant spawn when its beat follows the waves beat", () => {
    const spec = pumpkinWatch();
    expect(bossSpawns(spec).map((s) => [s.ref, !!s.dormant])).toEqual([["harvest_moon_stag", true]]);
  });

  it("keeps the boss live when its beat comes first, or the region runs no waves", () => {
    const first = pumpkinWatch();
    const r = first.regions[0]!;
    r.beats = [...r.beats.filter((b) => b.beat === "boss"), ...r.beats.filter((b) => b.beat !== "boss")];
    expect(bossSpawns(first).map((s) => !!s.dormant)).toEqual([false]);
    const none = pumpkinWatch();
    delete none.regions[0]!.waves;
    expect(bossSpawns(none).map((s) => !!s.dormant)).toEqual([false]);
  });
});

describe("top_arena: pylons a defend stage names stand in the arena (#69)", () => {
  const pylons = (spec: GameSpec) => {
    const area = Object.values(buildWorld(spec, spec.meta.seed).areas)[0]!;
    const arena = area.rooms.find((r) => r.beat === "waves")!.rect;
    const inArena = (x: number, y: number) => x >= arena.x && x < arena.x + arena.w && y >= arena.y && y < arena.y + arena.h;
    return area.spawns.filter((s) => s.kind === "object" && s.ref.startsWith("lantern_pumpkin")).map((s) => ({ ref: s.ref, x: s.x, y: s.y, inArena: inArena(s.x, s.y) }));
  };

  it("moves the defended pylon into the arena and leaves the others where they were", () => {
    const before = pylons(pumpkinWatch());
    expect(before.every((p) => !p.inArena)).toBe(true);
    const spec = pumpkinWatch();
    spec.quests[0]!.stages.splice(2, 0, { text: "Defend the West Lantern Pumpkin", objective: { type: "defend", ref: "lantern_pumpkin_west", to: "", n: 30 }, then: [] });
    // Without the generator version the stored world is kept, defend stage or not.
    expect(pylons(spec)).toEqual(before);
    spec.meta.gen = GEN_ARENA_PYLONS;
    const after = pylons(spec);
    expect(after.find((p) => p.ref === "lantern_pumpkin_west")!.inArena).toBe(true);
    for (const p of after.filter((x) => x.ref !== "lantern_pumpkin_west")) expect(p).toEqual(before.find((x) => x.ref === p.ref));
  });
});

describe("top_arena: stored games with a defend stage keep their published world (#69 d)", () => {
  it("a stored twin-stick arena with a defended pylon builds byte-identical to before the pylon move", () => {
    const file = path.join(__dirname, "../../../../packages/pipeline/smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(spec.quests.some((q) => q.stages.some((st) => st.objective.type === "defend" && st.objective.ref === "giant_sunflower_pylon"))).toBe(true);
    const hash = createHash("sha256").update(JSON.stringify(buildWorld(spec, spec.meta.seed))).digest("hex").slice(0, 16);
    // The world built at a769ee27^ (before the move), recorded with the same hash.
    expect(hash).toBe("62eb94b0c54becb6");
  });

  // All four stored games with a defended pylon in a top arena, built on their stored seeds: the world hashes
  // recorded at a769ee27^ (sha256 of the built world's JSON, first 16 hex), so a later change cannot move them.
  const STORED: [string, string, string][] = [
    ["docs/study/2026-12-14-b/data/pumpkin-watch/bundle-v3.json", "garden_pumpkin_1", "3d349258b4a9389f"],
    ["packages/pipeline/smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json", "giant_sunflower_pylon", "62eb94b0c54becb6"],
    ["packages/pipeline/smoke-results/reliability-b/a_twin_stick_shooter_where_a_tiny_robot_defends.json", "big_bloom_pylon", "f0b5ec01100d0990"],
    ["packages/pipeline/smoke-results/reliability-c/a_twin_stick_shooter_where_a_tiny_robot_defends.json", "mother_sunflower_pylon", "f408b74c758906c9"],
  ];
  for (const [rel, pylon, want] of STORED) {
    it(`${rel} builds byte-identical to before the pylon move`, () => {
      const spec = parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../..", rel), "utf8")) as { spec: unknown }).spec);
      expect(spec.meta.gen).toBeUndefined();
      expect(spec.quests.some((q) => q.stages.some((st) => st.objective.type === "defend" && st.objective.ref === pylon))).toBe(true);
      expect(createHash("sha256").update(JSON.stringify(buildWorld(spec, spec.meta.seed))).digest("hex").slice(0, 16)).toBe(want);
    });
  }
});

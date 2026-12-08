/** The difficulty ramp of regional games (#19): steps between regions and empty combat regions. */
import { describe, expect, it } from "vitest";
import { RAMP } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { staticCheck } from "./static";
import { fixture } from "./testkit";
import { smoothDifficulty, sparseAreas } from "./ramp";

describe("difficulty steps between regions", () => {
  it("a 2 then 7 cliff (middle regions cut) is lowered to the allowed step, as a fixed warning", () => {
    const s = fixture("side_emberwake");
    // Cut the middle region: the pinewood leads straight to the summit.
    s.regions = s.regions.filter((r) => r.id !== "frozen_stair");
    s.regions[0]!.connections = [{ to: "summit" }];
    s.regions[1]!.connections = [{ to: "pinewood" }];
    expect(s.regions.map((r) => r.difficulty)).toEqual([2, 7]);
    const r = staticCheck(s);
    const step = r.issues.filter((i) => i.code === "progress.difficulty_step");
    expect(step).toHaveLength(1);
    expect(step[0]).toMatchObject({ severity: "warn", fixed: true, path: "regions[1].difficulty" });
    expect(step[0]!.message).toMatch(/summit \(difficulty 7\) came straight after pinewood \(difficulty 2\)/);
    expect(r.spec.regions.map((x) => x.difficulty)).toEqual([2, 2 + RAMP.maxStep]);
  });

  it("measures each region against the hardest region crossed to reach it, and leaves gentle ramps alone", () => {
    const s = fixture("top_lanternfox");
    // 1, 3, 6 is a fine ramp.
    expect(smoothDifficulty(structuredClone(s))).toEqual([]);
    // 4 then 8 (a wave arena game) is a step of 4.
    const t = structuredClone(s);
    t.regions[0]!.difficulty = 4;
    t.regions[1]!.difficulty = 8;
    t.regions[2]!.difficulty = 9;
    const changes = smoothDifficulty(t);
    expect(changes.map((c) => [c.id, c.from, c.to])).toEqual([["marsh_road", 8, 7]]);
    // The last region is measured against the re-tiered one before it (7), so 9 stays.
    expect(t.regions.map((r) => r.difficulty)).toEqual([4, 7, 9]);
  });

  it("the reference games pass unchanged; open worlds are not re-tiered", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      expect(staticCheck(spec).issues.filter((i) => i.code === "progress.difficulty_step"), name).toEqual([]);
    }
    const open = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    open.regions[0]!.difficulty = 1;
    open.regions[1]!.difficulty = 10;
    expect(smoothDifficulty(open)).toEqual([]);
  });
});

describe("empty combat regions", () => {
  it("the reference worlds hold enough enemies for their size", () => {
    for (const name of ["side_emberwake", "top_lanternfox"] as const) {
      const spec = FIXTURES[name]!;
      for (const seed of [1, 2, 3]) expect(sparseAreas(spec, buildWorld(spec, seed)), `${name} seed ${seed}`).toEqual([]);
    }
  });

  it("reports a big field with almost nobody in it", () => {
    const spec = FIXTURES.top_lanternfox!;
    const world = buildWorld(spec, 1);
    const road = world.areas.marsh_road!;
    road.spawns = road.spawns.filter((s) => s.kind !== "enemy").concat(road.spawns.filter((s) => s.kind === "enemy").slice(0, 2));
    const sparse = sparseAreas(spec, world);
    expect(sparse.map((s) => [s.id, s.enemies])).toEqual([["marsh_road", 2]]);
    expect(sparse[0]!.need).toBeGreaterThan(2);
    // A town with no enemy mix is never "empty".
    expect(sparse.some((s) => s.id === "lowmarsh")).toBe(false);
  });
});

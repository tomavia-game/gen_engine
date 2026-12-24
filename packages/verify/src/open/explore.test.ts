/**
 * X1 exploration checks (explore.ts): the settings name real items of the right kinds,
 * roofs are climbable by someone, discover stages can be met, and a working setup
 * passes without findings.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { staticCheck } from "../static";
import { openFixture } from "./testkit";

function city(mut?: (s: GameSpec) => void): GameSpec {
  const s = openFixture("open_saltmarrow");
  const look = s.items[0]!.look;
  s.items.push(
    { id: "x1_gull", name: "Brass Gull", kind: "collectible", look, desc: "A small brass bird. Find them all.", ref: "", n: 0 },
    { id: "x1_letter", name: "Torn Letter", kind: "note", look, desc: "Meet me at the old pier at dusk.", ref: "", n: 0 },
  );
  s.open!.explore = { interiors: 2, roofs: 2, secrets: 2, collectible: "x1_gull", loot: [] };
  s.player.abilities.push("climb");
  mut?.(s);
  return s;
}

const explore = (issues: Issue[]) => issues.filter((i) => i.code.startsWith("open.explore_"));
const run = (s: GameSpec) => explore(staticCheck(s).issues);

describe("exploration checks", () => {
  it("a working setup has no findings", () => {
    expect(run(city())).toEqual([]);
  });

  it("flags a missing or wrong collectible, story items in the loot and roofs nobody can climb", () => {
    const issues = run(city((s) => {
      s.open!.explore!.collectible = "pistol_ammo";
      s.open!.explore!.loot = ["nope", s.items.find((i) => i.kind === "key" || i.kind === "quest")?.id ?? "nope2"];
      s.player.abilities = s.player.abilities.filter((a) => a !== "climb");
    }));
    expect(issues.find((i) => i.path === "open.explore.collectible")?.message).toMatch(/not a collectible/);
    expect(issues.find((i) => i.path === "open.explore.loot[0]")?.message).toMatch(/not an item/);
    expect(issues.some((i) => i.code === "open.explore_climb" && i.severity === "warn")).toBe(true);
  });

  it("warns when a discover stage counts places behind its own mission", () => {
    const written = (gated: boolean) => staticCheck(city((s) => {
      if (!gated) for (const r of s.regions) for (const c of r.connections) delete c.gate;
      const m1 = s.quests.find((q) => q.id === "m1_wheels")!;
      m1.stages.push({ ...m1.stages[0]!, text: "Find 2 new places", objective: { type: "discover", ref: "", n: 2, to: "" } as never, begin: [], fail: [] });
    })).issues.filter((i) => i.code === "open.discover_shut");
    const found = written(true);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ severity: "warn" });
    expect(found[0]!.message).toMatch(/only 0 can still be new/);
    expect(written(false)).toEqual([]);
  });

  it("flags discover stages that cannot be met", () => {
    const issues = run(city((s) => {
      s.open!.explore!.secrets = 0;
      s.open!.explore!.interiors = 0;
      s.items = s.items.filter((i) => i.kind !== "note");
      const m1 = s.quests.find((q) => q.id === "m1_wheels")!;
      m1.stages.push({ ...m1.stages[0]!, text: "Find hidden things", objective: { type: "discover", ref: "secret", n: 2, to: "" } as never, begin: [], fail: [] });
      m1.stages.push({ ...m1.stages[0]!, text: "Find towers", objective: { type: "discover", ref: "tower", n: 9, to: "" } as never, begin: [], fail: [] });
    }));
    expect(issues.some((i) => i.code === "open.explore_discover" && /hides none/.test(i.message))).toBe(true);
    expect(issues.some((i) => i.code === "open.explore_discover" && /world has \d+/.test(i.message))).toBe(true);
  });

  it("flags a note that is never placed and a building rule on a landmark with no inside", () => {
    const issues = run(city((s) => {
      s.open!.explore!.secrets = 0;
      s.open!.explore!.interiors = 0;
      const l = s.regions.flatMap((r) => r.landmarks).find((x) => !x.interior)!;
      s.rules.push({ id: "went_in", on: "entered_building", ref: l.id, n: 0, if: [], do: [{ do: "set_flag", ref: "went_in" }], once: true } as never);
    }));
    expect(issues.some((i) => i.code === "open.explore_ref" && /never placed/.test(i.message))).toBe(true);
    expect(issues.some((i) => i.code === "open.explore_ref" && /has no inside/.test(i.message))).toBe(true);
  });

  it("keeps discover out of games that are not open worlds", () => {
    const s = city();
    delete s.open;
    for (const r of s.regions) if (r.layout === "top_open") r.layout = "top_town";
    s.quests[0]!.stages[0]!.objective = { type: "discover", ref: "", n: 1, to: "" } as never;
    expect(staticCheck(s).issues.some((i) => i.code === "open.outside_open" && i.path.endsWith("objective.type"))).toBe(true);
  });
});

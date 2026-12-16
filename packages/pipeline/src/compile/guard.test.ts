/** #69 step e: Straw Sentinel ("keep the Lantern Pumpkins safe until dawn") gets the defence it promised. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { SIM_DEFEND } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { runVerify } from "../adapters/verify";
import { verdict } from "../stages/fixes";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { guardPylons } from "./guard";

/** A new game from the stored one: decompiled and compiled again, played under the defend rules (SIM_DEFEND). */
const recompile = (spec: GameSpec) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, sim: SIM_DEFEND });
};
/** Round B's pumpkin patch: the pumpkin is defended only in a side quest, and its fall changes nothing. */
function patch(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14-b/data/pumpkin-watch/bundle-v3.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const LINE = (name: string) => `${name} fell. Stay beside it and strike the enemies that reach it, then try again.`;

function pumpkin(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const rebuilt = () => {
  const s = pumpkin();
  guardPylons(s);
  return parseSpec(s);
};

describe("guard repair (#69)", () => {
  it("adds a defend stage on a lantern pumpkin before the last survive stage, and a loss when it falls during it", () => {
    const spec = rebuilt();
    const stages = spec.quests[0]!.stages;
    const di = stages.findIndex((s) => s.objective.type === "defend");
    expect(di).toBeGreaterThan(0);
    expect(stages[di]!.objective.ref).toBe("lantern_pumpkin_west");
    expect(stages[di]!.text).toBe("Defend the West Lantern Pumpkin in the Pumpkin Field");
    expect(stages[di + 1]!.objective.type).toBe("survive");
    expect(guardPylons(spec)).toEqual([]);
    expect(stages[di - 1]!.then.some((a) => a.do === "set_flag" && a.ref === "guarding_lantern_pumpkin_west")).toBe(true);
    const rule = spec.rules.find((r) => r.on === "object_destroyed")!;
    expect(rule.ref).toBe("lantern_pumpkin_west");
    expect(rule.do[0]!.text).toBe("The West Lantern Pumpkin fell. Stay beside it and strike the enemies that reach it, then try again.");
    expect(runStatic(spec).issues.map((i) => i.code)).not.toContain("quest.unguarded");
    // The arena stands the defended pumpkin inside the fight (worldgen top/arena.ts).
    const area = Object.values(buildWorld(spec, spec.meta.seed).areas)[0]!;
    const arena = area.rooms.find((r) => r.beat === "waves")!.rect;
    const sp = area.spawns.find((s) => s.ref === "lantern_pumpkin_west")!;
    expect(sp.x >= arena.x && sp.x < arena.x + arena.w && sp.y >= arena.y && sp.y < arena.y + arena.h).toBe(true);
  });

  it("compile wires it: the recompiled field game defends its pumpkin in the main quest and loses with a plain line when it falls", () => {
    const { spec, repairs } = recompile(pumpkin());
    const q = spec.quests.find((x) => x.main)!;
    const di = q.stages.findIndex((s) => s.objective.type === "defend");
    expect(q.stages[di]!.objective.ref).toBe("lantern_pumpkin_west");
    const rule = spec.rules.find((r) => r.on === "object_destroyed" && r.ref === "lantern_pumpkin_west")!;
    expect(rule.do).toEqual([expect.objectContaining({ do: "lose", text: LINE("The West Lantern Pumpkin") })]);
    expect(rule.if).toEqual([expect.objectContaining({ test: "flag", ref: "guarding_lantern_pumpkin_west" })]);
    expect(q.stages[di]!.then.some((a) => a.do === "clear_flag" && a.ref === "guarding_lantern_pumpkin_west")).toBe(true);
    expect(spec.meta.sim).toBe(SIM_DEFEND);
    expect(spec.meta.gen).toBe(2);
    expect(repairs.some((r) => /defend stage on it was added/.test(r))).toBe(true);
  });

  it("a pumpkin only a side quest defends becomes the main quest's defence, and its fall loses", () => {
    const { spec } = recompile(patch());
    const main = spec.quests.find((x) => x.main)!;
    expect(main.stages[0]!.objective).toMatchObject({ type: "defend", ref: "garden_pumpkin_1" });
    expect(main.stages[0]!.text).toBe("Defend the Garden Pumpkin 1 in the Pumpkin Patch");
    expect(spec.rules.find((r) => r.on === "game_start" && r.id === "guarding_garden_pumpkin_1_start")).toBeDefined();
    expect(spec.rules.find((r) => r.on === "object_destroyed")!.do[0]!.text).toBe(LINE("The Garden Pumpkin 1"));
  });

  it("a game without pylons compiles as before (the four fixtures get no defence)", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      if (s.open) continue;
      const { spec, repairs } = recompile(parseSpec(s));
      expect(repairs.filter((r) => /guard|defends/.test(r)), name).toEqual([]);
      expect(spec.rules.some((r) => r.on === "object_destroyed"), name).toBe(false);
    }
  });

  it("a game compiled for an older simulation version gets no defence: the bots were never shown to win it under those rules", () => {
    const d = decompile(pumpkin());
    const { spec } = compile({ seed: 1, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, sim: SIM_DEFEND - 1 });
    const main = spec.quests.find((q) => q.main)!;
    expect(main.stages.some((st) => st.objective.type === "defend")).toBe(false);
  });

  it("the bots prove the recompiled field game: verify passes with whole won runs at mid skill", async () => {
    const { spec } = recompile(pumpkin());
    const { report } = await runVerify(spec);
    expect(verdict(report).pass).toBe(true);
    const mid = report.playtests.filter((p) => p.skill === "mid" && !p.from);
    expect(mid.length).toBeGreaterThan(0);
    expect(mid.every((p) => p.outcome === "won")).toBe(true);
  }, 120_000);
});

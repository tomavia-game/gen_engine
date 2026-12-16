/** A boss rush compiles to its bosses, and offers the choice of upgrades after each boss but the last (round C #227, #228). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Axes } from "../authoring/axes";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { WALK_BEATS, isBossRush, powerRuleId } from "./bossrush";

const recompile = (spec: GameSpec, axes: Partial<Axes> = {}) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: { ...d.axes, ...axes }, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
};

/** Round C's Ladle and Lid: "Just boss fights, one after another ... I pick one new utensil power after each win". */
const kitchen = (): GameSpec => {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-16/data/kitchen-titans/bundle.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
};

describe("a boss rush", () => {
  it("the stored game had a walk: waves before the first boss and a gauntlet before the last", () => {
    const beats = kitchen().regions.flatMap((r) => r.beats.map((b) => b.beat));
    expect(beats).toContain("waves");
    expect(beats).toContain("gauntlet");
  });

  it("compiled as 'Just the bosses', no region keeps a fight or an obstacle course that is not its boss, and none has waves", () => {
    const { spec, repairs } = recompile(kitchen(), { structure: "bosses" });
    for (const r of spec.regions) {
      expect(r.beats.filter((b) => WALK_BEATS.has(b.beat)).map((b) => b.beat), r.id).toEqual([]);
      expect(r.waves, r.id).toBeUndefined();
      expect(r.beats.some((b) => b.beat === "boss"), r.id).toBe(true);
      expect(r.size, r.id).not.toBe("L");
    }
    expect(spec.quests.flatMap((q) => q.stages).some((st) => st.objective.type === "survive")).toBe(false);
    expect(repairs.some((x) => x.includes("a boss rush keeps its bosses"))).toBe(true);
  });

  it("beating any boss but the last opens the choice of upgrades; the last boss ends the game and offers none", () => {
    const { spec } = recompile(kitchen(), { structure: "bosses" });
    const offers = spec.rules.filter((r) => r.do.some((a) => a.do === "offer_upgrade"));
    expect(offers.map((r) => [r.id, r.on, r.ref])).toEqual([[powerRuleId("dough_golem"), "boss_defeated", "dough_golem"]]);
    // Compiling the result again writes the same single rule.
    expect(recompile(spec, { structure: "bosses" }).spec.rules.filter((r) => r.do.some((a) => a.do === "offer_upgrade"))).toHaveLength(1);
  });

  it("the genre alone is enough, and a game of another shape is not touched", () => {
    expect(isBossRush({ structure: "linear", genre: "boss_rush" })).toBe(true);
    expect(isBossRush({ structure: "linear", genre: "action_platformer" })).toBe(false);
    for (const [name, s] of Object.entries(FIXTURES)) {
      if (s.open) continue;
      const again = recompile(s).spec;
      expect(again.rules.some((r) => r.do.some((a) => a.do === "offer_upgrade")), name).toBe(false);
      expect(again.regions.map((r) => r.beats.map((b) => b.beat)), name).toEqual(recompile(s, {}).spec.regions.map((r) => r.beats.map((b) => b.beat)));
    }
  });
});

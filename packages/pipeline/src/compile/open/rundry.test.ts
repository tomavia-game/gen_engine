/**
 * open.source_runs_dry (round D, Last Ferry Out): the published game's first story stage needs Scrap, which only
 * two breakable boxes give while every lasting source needs Scrap first. The bot wins the mission; a player who
 * crafts in another order is stuck. The check names it; the mend makes the Scrap Heap the stage names minable by
 * hand, and the mended game is still won by the bot.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan, runsDry, staticCheck } from "@gen/verify";
import { playMission } from "@gen/verify/dynamic/open/playtest";
import { KNOWN_IN_STORED, STORED_FIXES, runsDryFix, settleByCode } from "../../stages/repair";
import { settleRunsDry } from "./rundry";
import { storedRepairLines } from "../../stored-lines";

const ferry = (): GameSpec => parseSpec((JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-17/bundles/last-ferry.json", import.meta.url), "utf8")) as { spec: unknown }).spec);

describe("a material that runs dry (Last Ferry Out)", () => {
  it("the published game is named: Scrap at the first story stage comes only from two boxes", () => {
    const found = runsDry(ferry());
    expect(found.map((d) => [d.quest, d.si, d.item, d.materials])).toEqual([["boards_and_nails", 0, "scrap", ["scrap"]]]);
    expect(found[0]!.from[0]).toMatch(/relay_box_a, relay_box_b/);
    const issues = staticCheck(ferry()).issues.filter((i) => i.code === "open.source_runs_dry");
    expect(issues).toHaveLength(1);
    expect(issues[0]!.severity).toBe("error");
  });

  it("the mend: the Scrap Heap the stage names is mined by hand; nothing else moves; the bot still wins the mission", () => {
    const before = ferry();
    const s = structuredClone(before);
    const fixes: string[] = [];
    settleRunsDry(s, (m) => fixes.push(m));
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toMatch(/^block scrap_heap: mined by hand \(was pick tier \d\)/);
    expect(s.blocks!.find((b) => b.id === "scrap_heap")).toMatchObject({ tool: "hand", tier: 0 });
    expect({ ...s, blocks: [] }).toEqual({ ...before, blocks: [] });
    expect(s.blocks!.filter((b) => b.id !== "scrap_heap")).toEqual(before.blocks!.filter((b) => b.id !== "scrap_heap"));
    expect(runsDry(s)).toEqual([]);
    const spec = parseSpec(s);
    const start = missionPlan(spec).missions.find((m) => m.quest === "boards_and_nails")!;
    expect(playMission(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed, start).run.outcome).toBe("done");
  }, 300_000);

  it("the republish check tells the creator in one sentence", () => {
    const before = ferry();
    const after = runsDryFix.apply(before).spec;
    expect(storedRepairLines(before, after)).toEqual(["Scrap Heaps can now be gathered by hand, so you can always get Scrap."]);
  });

  it("is a static fix and a stored settle; games without the fault are returned as they are", () => {
    expect(STORED_FIXES).toContain(runsDryFix);
    expect(KNOWN_IN_STORED.has("open.source_runs_dry")).toBe(true);
    expect(settleByCode(ferry(), new Set(["open.source_runs_dry"])).changes.join(" ")).toMatch(/scrap_heap: mined by hand/);
    for (const f of Object.values(OPEN_FIXTURES)) {
      expect(runsDry(f)).toEqual([]);
      expect(runsDryFix.apply(f).spec).toBe(f);
    }
  });
});

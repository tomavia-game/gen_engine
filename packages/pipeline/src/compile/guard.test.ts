/** #69 step e: Straw Sentinel ("keep the Lantern Pumpkins safe until dawn") gets the defence it promised. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { guardPylons } from "./guard";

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

});

import { describe, expect, it } from "vitest";
import type { GameSpec, SimState } from "@gen/spec";
import { GUIDE_UNDOABLE_SECONDS, GuideWatch, craftNamed, recipesNamed } from "./guidewatch";
import { guideIssues, type MissionRun } from "./playtest";

// Last Ferry Out's two recipes: a Plank costs Scrap, and the one recipe for Scrap costs Planks.
const spec = {
  items: [{ id: "plank", name: "Plank" }, { id: "scrap", name: "Scrap" }, { id: "stone_pick", name: "Stone Pick" }],
  recipes: [
    { id: "r_plank", item: "plank", n: 2, inputs: [{ item: "scrap", n: 1 }], station: "" },
    { id: "r_scrap", item: "scrap", n: 1, inputs: [{ item: "plank", n: 2 }], station: "" },
    { id: "r_pick", item: "stone_pick", n: 1, inputs: [{ item: "plank", n: 2 }], station: "workbench" },
  ],
  quests: [{ id: "m", title: "Boards and Nails", stages: [{}, {}] }],
} as unknown as GameSpec;
const at = (tick: number, instruction: string, inventory: Record<string, number>): SimState =>
  ({ tick, guide: { instruction, reason: "", target: null }, player: { inventory }, quests: [{ id: "m", state: "active", stage: 0 }] }) as unknown as SimState;

describe("the guide names only crafts the player can do", () => {
  it("reads the engine's craft line", () => {
    expect(craftNamed("Make 2 Planks.")).toBe("planks");
    expect(craftNamed("Make a Stone Pick at your Workbench.")).toBe("stone pick");
    expect(craftNamed("Chop 6 Scraps on Rope Street.")).toBeNull();
    expect(recipesNamed(spec, "planks").map((r) => r.id)).toEqual(["r_plank"]);
  });

  it("a craft line that stands without its inputs is a fault; one the player can do, or that passes at once, is not", () => {
    const w = new GuideWatch(spec, "m");
    const end = (GUIDE_UNDOABLE_SECONDS + 5) * 60;
    // "Make 2 Planks" with 4 Planks and no Scrap, as the player stood for hours.
    for (let t = 0; t <= end; t += 6) w.observe(at(t, "Make 2 Planks.", { plank: 4 }));
    // Then a line that can be done, and one that lacks its input for a moment only.
    for (let t = end; t <= 2 * end; t += 6) w.observe(at(t, "Make a Stone Pick at your Workbench.", { plank: 4 }));
    for (let t = 2 * end; t <= 2 * end + 60; t += 6) w.observe(at(t, "Make 2 Planks.", {}));
    const faults = w.faults();
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ stage: 0, line: "Make 2 Planks.", lacks: "1 scrap" });
    expect(faults[0]!.seconds).toBeGreaterThanOrEqual(GUIDE_UNDOABLE_SECONDS);
    const run = { quest: "m", kind: "story", seed: 7, order: 0, outcome: "done", seconds: 1, cpuMs: 1, deaths: 0, retries: 0, drove: 0, log: [], guideFaults: faults } as MissionRun;
    const issues = guideIssues(spec, [run, run]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "playtest.open_guide_undoable", severity: "warn", path: "quests[0].stages[0]" });
  });
});

import { describe, expect, it } from "vitest";
import { CODES } from "@gen/verify";
import type { Issue } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { CODE_TARGETS, openRepair, openTargetsFor } from "./open-repair";
import { decompile } from "../compile/decompile";
import { prepareRun } from "../run";
import { intake } from "./intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeActs, fakeHost } from "../testing/fake";
import type { MissionOut } from "../authoring/open";
import type { Sections } from "./context";

const issue = (code: string, path = ""): Issue => ({ code, severity: "error", path, message: "" });

describe("open-world repair mapping", () => {
  it("maps every open-world issue code V1 defines that a section can fix", () => {
    const codes = Object.keys(CODES).filter((c) => c.startsWith("open."));
    // Warnings that need no section change, and seal issues (connections live in the skeleton's regions part).
    // Also settled in compile rather than by a section: endings, the sneak ability and the exploration settings.
    // open.dialogue_promise sits on dialogue paths, which the regular mapping sends to the narrative.
    const elsewhere = new Set([
      "open.district_not_open", "open.special_unanchored", "open.seal_kind", "open.seal_leak", "open.seal_multiple",
      "open.story_ending", "open.story_no_sneak", "open.explore_ref", "open.explore_climb", "open.dialogue_promise",
    ]);
    for (const c of codes) {
      if (elsewhere.has(c)) continue;
      expect(CODE_TARGETS.some(([re]) => re.test(c)), c).toBe(true);
    }
  });

  it("sends missions, crafting and settings issues to their sections", () => {
    expect(openTargetsFor(issue("open.finale", "quests"))).toContainEqual({ stage: "missions", key: "missions" });
    expect(openTargetsFor(issue("open.recipe_input", "recipes[2].inputs[0].item"))).toContainEqual({ stage: "crafting", key: "recipes" });
    expect(openTargetsFor(issue("open.wanted_ranks", "factions[0].ranks"))).toContainEqual({ stage: "sandbox", key: "factions" });
    expect(openTargetsFor(issue("open.district_missing", "regions[2].district"))).toContainEqual({ stage: "briefOpen", key: "districts" });
    expect(openTargetsFor(issue("open.seal_leak", "regions[0].connections[2]"))).toEqual([]);
  });

  it("repairs a story in acts one act at a time and keeps the other acts as written", async () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const acts = fakeActs(spec);
    for (const q of spec.quests) if (q.mission) q.mission.act = acts.get(q.id);
    const d = decompile(spec);
    const written = d.open!.missions!.missions.map((m) => ({ ...m, act: acts.get(m.id) }));
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter, {
      answers: { repair_missions_act2: () => ({ missions: written.filter((m) => m.act === 2).map((m): MissionOut => ({ ...m, title: `${m.title} (fixed)` })) }) },
    });
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } });
    const i = await intake("a test game", h.host, { models, meter, clock });
    const { run } = await prepareRun({ jobId: "j", gameId: "g", prompt: "p", answers: {}, intake: i.state, seed: 1 }, h.host, { models, meter, clock });
    const sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: { ...d.open!, missions: { missions: written } } } as unknown as Sections;
    const witness = spec.quests.findIndex((q) => q.id === "m4_witness");
    const r = openRepair(run, sections, spec, [{ code: "open.stage_invalid", severity: "error", path: `quests[${witness}].stages[0]`, message: "the stage has no target" }]);
    expect(r.any).toBe(true);
    const next = { ...sections } as Sections;
    await r.run(next);
    expect(models.calls.filter((c) => c.startsWith("repair_"))).toEqual(["repair_missions_act2"]);
    // Only act 2's missions went to the model.
    const sent = models.requests.find((q) => q.label === "repair_missions_act2")!.user;
    expect(sent).toContain(JSON.stringify({ missions: written.filter((m) => m.act === 2) }));
    const after = next.open!.missions!.missions;
    expect(after.map((m) => m.id)).toEqual(expect.arrayContaining(written.map((m) => m.id)));
    for (const m of after) {
      const before = written.find((w) => w.id === m.id)!;
      if (m.act === 2) expect(m.title).toBe(`${before.title} (fixed)`);
      else expect(m).toEqual(before);
    }
    expect(after.at(-1)!.kind).toBe("finale");
  });
});

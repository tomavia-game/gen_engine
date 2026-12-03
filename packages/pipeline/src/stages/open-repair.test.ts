import { describe, expect, it } from "vitest";
import { CODES } from "@gen/verify";
import type { Issue } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { CODE_TARGETS, SETTLED_ELSEWHERE, openRepair, openTargetsFor } from "./open-repair";
import { decompile } from "../compile/decompile";
import { prepareRun } from "../run";
import { intake } from "./intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeActs, fakeHost } from "../testing/fake";
import type { MissionOut } from "../authoring/open";
import type { Sections } from "./context";

const issue = (code: string, path = ""): Issue => ({ code, severity: "error", path, message: "" });

describe("open-world repair mapping", () => {
  it("maps every open-world, wild, life and city code to a section, or says where compile settles it", () => {
    const codes = Object.keys(CODES).filter((c) => /^(open|wild|life|city)\./.test(c));
    expect(codes.some((c) => c.startsWith("wild."))).toBe(true);
    for (const c of codes) {
      const mapped = CODE_TARGETS.some(([re]) => re.test(c));
      expect(mapped || c in SETTLED_ELSEWHERE, c).toBe(true);
      // Never both: a code settled elsewhere must not also be sent to a model.
      expect(mapped && c in SETTLED_ELSEWHERE, c).toBe(false);
    }
    for (const c of Object.keys(SETTLED_ELSEWHERE)) expect(CODES, c).toHaveProperty([c]);
  });

  it("sends the fleshed-out systems' issues to the streets and wild sections (companions to the wild in a survival game)", () => {
    expect(openTargetsFor(issue("wild.ref", "creatures[1].vehicle"))).toContainEqual({ stage: "wild", key: "creatures" });
    expect(openTargetsFor(issue("wild.food", "open.needs.hunger"))).toContainEqual({ stage: "wild", key: "foods" });
    expect(openTargetsFor(issue("city.job_invalid", "jobs[0].vehicle"))).toEqual([{ stage: "streets", key: "jobs" }]);
    expect(openTargetsFor(issue("city.buy_unaffordable", "quests[3].stages[1]"))).toEqual(expect.arrayContaining([{ stage: "missions", key: "missions" }, { stage: "streets", key: "properties" }]));
    expect(openTargetsFor(issue("life.ref", "open.life.companions[0].npc"))).toContainEqual({ stage: "streets", key: "companions" });
    expect(openTargetsFor(issue("life.ref", "open.life.companions[0].npc"), "survival")).toContainEqual({ stage: "wild", key: "companions" });
    expect(openTargetsFor(issue("open.story_tail", "quests[2].stages[0]"))).toContainEqual({ stage: "missions", key: "missions" });
    expect(openTargetsFor(issue("life.event_unfit", "open.life.eventKinds[0]"))).toEqual([]);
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

  it("asks the streets section for only the systems an issue names, and skips systems the game does not have", async () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const d = decompile(spec);
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter);
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } });
    const i = await intake("a test game", h.host, { models, meter, clock });
    const { run } = await prepareRun({ jobId: "j", gameId: "g", prompt: "p", answers: {}, intake: i.state, seed: 1 }, h.host, { models, meter, clock });
    const sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: { ...d.open!, settings: undefined } } as unknown as Sections;
    const r = openRepair(run, sections, spec, [issue("city.job_invalid", "jobs[0].vehicle"), issue("wild.ref", "creatures[0].vehicle")]);
    const next = { ...sections } as Sections;
    await r.run(next);
    // A city with the default systems has side jobs but no animals: only the streets part is asked.
    expect(models.calls.filter((c) => c.startsWith("repair_"))).toEqual(["repair_streets"]);
    const req = models.requests.find((q) => q.label === "repair_streets")!;
    expect(Object.keys((req.schema as { properties: object }).properties)).toEqual(["jobs"]);
    expect(next.open!.streets?.jobs?.length).toBeGreaterThan(0);
  });
});

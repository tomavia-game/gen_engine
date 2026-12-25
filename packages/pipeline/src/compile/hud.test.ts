import { describe, expect, it } from "vitest";
import { HUD_AUTO_KITS, parseSpec, type GameSpec, type HudKitId } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { LOOK_SHEET, chooseHud, hudOf } from "@gen/design";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { keepHud } from "./hud";
import { build, type RepairResult } from "../stages/repair";
import { runRevisionDetailed, sectionsOf } from "../revise/run";
import { reviseSetup, settle, triageOut } from "../revise/testkit";
import { designChoices, type IntakeState } from "../authoring/axes";
import { preferenceLines } from "../prompts/preferences";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";

const ALL: Record<string, GameSpec> = { ...FIXTURES, ...OPEN_FIXTURES };

const asNew = (spec: GameSpec, seed = spec.meta.seed) => {
  const { hud: _stored, ...d } = decompile(spec);
  return { spec: compile({ seed, ...d }).spec, axes: d.axes };
};

describe("the HUD kit of a game (meta.hud)", () => {
  it("the fixtures, stored games, have none", () => {
    for (const [name, s] of Object.entries(ALL)) expect(s.meta.hud, name).toBeUndefined();
  });

  it("a new game is compiled with one of the automatic kits and nothing else in the field", () => {
    for (const [name, s] of Object.entries(ALL)) {
      const { spec, axes } = asNew(s);
      expect(Object.keys(spec.meta.hud ?? {}), name).toEqual(["kit"]);
      expect(HUD_AUTO_KITS as readonly HudKitId[], name).toContain(spec.meta.hud!.kit);
      expect(spec.meta.hud!.kit, name).toBe(chooseHud(spec, { genre: axes.genre, mature: axes.mature }).kit);
    }
  });

  it("the same job gets the same kit every time", () => {
    for (const [name, s] of Object.entries(ALL)) expect(asNew(s).spec.meta.hud, name).toEqual(asNew(s).spec.meta.hud);
  });

  it("one job on different seeds does not always get the same kit", () => {
    const kits = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) kits.add(asNew(FIXTURES.top_lanternfox!, seed).spec.meta.hud!.kit);
    expect(kits.size).toBeGreaterThan(1);
  });

  it("a stored game is rebuilt as it was stored: absent stays absent, a stored kit stays", () => {
    for (const [name, s] of Object.entries(ALL)) {
      const d = decompile(s);
      expect(d.hud, name).toBeNull();
      expect(compile({ seed: s.meta.seed, ...d }).spec.meta.hud, name).toBeUndefined();
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(s)).spec.meta.hud, name).toBeUndefined();
      const pinned = parseSpec({ ...structuredClone(s), meta: { ...s.meta, hud: { kit: "pixel", density: "full" } } });
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(pinned)).spec.meta.hud, name).toEqual({ kit: "pixel", density: "full" });
    }
  });
});

describe("the creator can choose the kit on the design sheet", () => {
  async function sheet(spec: GameSpec): Promise<IntakeState> {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter, { answers: { intake: () => fakeIntake(spec.meta.view) } });
    return (await intake("a test game", fakeHost().host, { models, meter, clock })).state as IntakeState;
  }

  it("the sheet asks how the game should be drawn instead, once, and lets the game decide unless told", async () => {
    const state = await sheet(FIXTURES.side_emberwake!);
    expect(state.questions.filter((q) => q.id === "hud")).toEqual([]);
    const asked = state.questions.filter((q) => q.id === "look");
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ kind: "one", group: "World", default: "auto", advanced: true });
    expect(asked[0]!.options.map((o) => o.id)).toEqual(LOOK_SHEET.map((o) => o.id));
    expect(designChoices(state, {}).axes.look).toBeUndefined();
    expect(designChoices(state, { look: "grit" }).axes.look).toBe("grit");
    expect(designChoices(state, { look: "crayon" }).axes.look).toBeUndefined();
  });

  it("a kit answered on an older sheet still reaches compile, and neither answer reaches a prompt", async () => {
    const now = await sheet(FIXTURES.side_emberwake!);
    const state: IntakeState = {
      ...now, questionAxis: { ...now.questionAxis, hud: "hud" },
      questions: [...now.questions, { id: "hud", kind: "one", group: "World", text: "How should the screen look?", default: "auto", options: ["auto", ...HUD_AUTO_KITS].map((id) => ({ id, label: id })) }],
    };
    const auto = designChoices(state, {});
    expect(auto.axes.hud).toBeUndefined();
    const picked = designChoices(state, { hud: "pixel" });
    expect(picked.axes.hud).toBe("pixel");
    expect(preferenceLines(picked)).toEqual(preferenceLines(auto));
    expect(designChoices(state, { hud: "classic" }).axes.hud).toBeUndefined();
    const { hud: _stored, ...d } = decompile(FIXTURES.side_emberwake!);
    for (const kit of HUD_AUTO_KITS) {
      expect(compile({ seed: 7, ...d, axes: { ...d.axes, hud: kit } }).spec.meta.hud).toEqual({ kit });
    }
  });
});

const staticVerify = async (run: Parameters<typeof build>[0], sections: Parameters<typeof build>[1]): Promise<RepairResult> => {
  const spec = build(run, sections).spec;
  return {
    spec, sections, rounds: 0, degraded: [], compileRepairs: [], changes: [],
    report: { ok: true, issues: [], playtests: [{ seed: 1, outcome: "won", seconds: 60, kills: 0, damageTaken: 0, questsDone: spec.quests.map((q) => q.id), regionsVisited: spec.regions.map((r) => r.id), bossFights: {} } as never], balance: {}, checklist: [], ms: 0 },
    ladder: { path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: spec.regions.length },
  };
};

describe("a revision keeps the kit the game was showing", () => {
  const ember = FIXTURES.side_emberwake!;
  const other = (() => {
    for (let seed = 1; seed < 400; seed++) {
      const moved = parseSpec({ ...structuredClone(ember), meta: { ...ember.meta, seed } });
      if (hudOf(moved).kit !== hudOf(ember).kit) return moved;
    }
    throw new Error("no seed moves the kit");
  })();

  it("writes nothing when the edit leaves the choice alone, writes the old kit when it would move it, and never drops a stored one", () => {
    const same = structuredClone(ember);
    same.meta.title = "Another Name";
    keepHud(ember, same);
    expect(same.meta.hud).toBeUndefined();
    const moved = structuredClone(other);
    keepHud(ember, moved);
    expect(moved.meta.hud).toEqual({ kit: hudOf(ember).kit });
    const stored = parseSpec({ ...structuredClone(ember), meta: { ...ember.meta, hud: { kit: "pixel", density: "full" } } });
    const edited = structuredClone(other);
    keepHud(stored, edited);
    expect(edited.meta.hud).toEqual({ kit: "pixel", density: "full" });
  });

  it("a game stored without meta.hud shows the same kit after a published edit", async () => {
    const ember = settle(FIXTURES.side_emberwake!);
    expect(ember.meta.hud).toBeUndefined();
    const shown = hudOf(ember).kit;
    const s = reviseSetup(ember, "Add a frost wolf enemy to the Pinewood", triageOut({ areas: ["enemies"] }), {
      revise_skeleton_fighters: () => ({ enemies: [{ id: "frost_wolf", name: "Frost Wolf", archetype: "charger", lookTags: "grey wolf with frosted fur", toughness: 2, speed: 3, power: 2, aggression: 3, element: "ice", flying: false, minion: "", drops: [] }] }),
    });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, verify: staticVerify as never });
    expect(r.output.outcome).toBe("published");
    expect(r.debug.path).toBe("sections");
    expect(hudOf(r.output.bundle!.spec).kit).toBe(shown);
    expect(s.input.bundle.spec.meta.hud).toBeUndefined();
  }, 240_000);
});

import { describe, expect, it } from "vitest";
import { FINALE_FLAG, SHAPE_FLAG, type GameSpec } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { runStatic, verify } from "@gen/verify";
import type { IdeaParts } from "../../idea/parts";
import { fakeConcept, fakeParts } from "../../testing/fakeIdea";
import { compile } from "../compile";
import { decompile } from "../decompile";

const STEP: GameSpec["quests"][number]["stages"][number] = { text: "Begin", objective: { type: "talk", ref: "", to: "", n: 1 }, then: [] };

function invented(full: GameSpec, change: (p: IdeaParts) => IdeaParts = (p) => p) {
  const spec = structuredClone(full);
  spec.quests = [{ id: "main_story", title: "The Night's Work", desc: "", main: true, auto: true, stages: [{ ...STEP, objective: { ...STEP.objective, ref: spec.npcs[0]!.id } }], rewards: [], next: "" }];
  spec.win = { ...spec.win, kind: "quest", ref: "main_story" };
  for (const k of ["shape", "endings", "signature", "scars"] as const) delete spec[k];
  const { idea: _idea, ...d } = decompile(spec);
  const concept = fakeConcept(full, { boss: "", power: { ...fakeConcept(full).power, id: "none" } });
  const first = compile({ seed: 7, ...d, hud: undefined, idea: { concept, parts: change(fakeParts(full)) } });
  const back = decompile(first.spec);
  const again = compile({ seed: 7, ...back, idea: { concept, ...back.idea } });
  return { ...again, preview: first.spec };
}

const main = (s: GameSpec) => s.quests.find((q) => q.main)!;
const errors = (s: GameSpec) => runStatic(s).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message}`);
const flags = (s: GameSpec) => main(s).stages.map((x) => x.objective.ref);

describe("a shape written by the model and built by the engine", () => {
  for (const [name, make] of Object.entries(shapeFixtures)) it(`${name} compiles twice, passes the check and is won by the bots`, async () => {
    const full = make();
    const { spec, preview } = invented(full);
    expect(spec.shape?.kind).toBe(full.shape!.kind);
    expect(flags(spec)).toEqual(flags(full));
    expect(main(spec)).toMatchObject({ id: "main_story", title: "The Night's Work" });
    expect(main(preview).stages.map((s) => s.text)).toEqual(main(spec).stages.map((s) => s.text));
    expect(errors(spec)).toEqual([]);
    const { report } = await verify(spec);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
  }, 90_000);

  it("the goal line of a clock is this game's own, not the engine's", () => {
    const own = invented(shapeFixtures.clock_top(), (p) => ({ ...p, clock: { ...p.clock, task: "Get the school out before the dam goes" } })).spec;
    expect(main(own).stages[0]).toMatchObject({ text: "Get the school out before the dam goes", objective: { type: "choice", ref: SHAPE_FLAG.clockOver } });
    const silent = invented(shapeFixtures.clock_top(), (p) => ({ ...p, clock: { ...p.clock, task: "" } })).spec;
    expect(main(silent).stages[0]!.text).toBe("Save what you can in time");
  });

  it("repairs what a model gets wrong before any check sees it", () => {
    const heist = invented(shapeFixtures.heist_top(), (p) => ({ ...p, heist: { ...p.heist, place: "salt_street", out: "counting_house", approaches: (p.heist!.approaches as { item: string }[]).map((a) => ({ ...a, item: "guard_coat" })) } })).spec;
    expect(heist.shape).toMatchObject({ kind: "heist" });
    expect(errors(heist).filter((e) => e.startsWith("shape."))).toEqual([]);
    const hold = invented(shapeFixtures.hold_top(), (p) => ({ ...p, hold: { ...p.hold, heart: "lamp_mound", material: "driftwood", builds: [{ id: "tar_lamp", name: "Tar Lamp", desc: "Slows them.", kind: "lamp", cost: 2, look: "" }] } })).spec;
    expect(hold.items.some((i) => i.name === "Driftwood")).toBe(true);
    expect(errors(hold)).toEqual([]);
    const mystery = invented(shapeFixtures.case_top(), (p) => ({ ...p, endings: p.endings!.map((e) => ({ ...e, when: e.when === "otherwise" ? "otherwise" as const : "deaths" as const, side: "few" as const })) })).spec;
    expect(mystery.endings!.some((e) => e.if.some((c) => c.ref === SHAPE_FLAG.caseRight))).toBe(true);
    expect(errors(mystery)).toEqual([]);
  });

  it("a day that repeats keeps what people told the player, or there is one day", () => {
    const loop = invented(shapeFixtures.loop_top(), (p) => ({ ...p, clock: { ...p.clock, keep: [] } }));
    expect(loop.spec.shape).toMatchObject({ mode: "loop", keep: ["knows_word"] });
  });
});

describe("last tasks decided by play", () => {
  const step = (text: string, ref: string) => [{ text, do: "reach" as const, ref, to: "" }];
  const two = (when: "clues" | "secrets" | "deaths") => (p: IdeaParts): IdeaParts => ({ ...p, finales: [
    { when, side: "few", ref: "", title: "Out by the Water", steps: step("Get to the water", "ANY") },
    { when: "otherwise", side: "few", ref: "", title: "Back to the Street", steps: step("Get to the street", "ANY") },
  ] });
  const at = (full: GameSpec, change: (p: IdeaParts) => IdeaParts) => invented(full, (p) => {
    const out = change(p);
    out.finales!.forEach((f, i) => (f.steps[0]!.ref = full.regions[i % full.regions.length]!.id));
    return out;
  });

  it("become real quests the bots reach, and survive a second compile", async () => {
    const full = shapeFixtures.case_top();
    const { spec } = at(full, two("deaths"));
    expect(spec.win).toMatchObject({ kind: "flag", ref: FINALE_FLAG });
    const last = spec.quests.filter((q) => q.main && q.id !== "main_story");
    expect(last.map((q) => [q.title, q.auto])).toEqual([["Out by the Water", false], ["Back to the Street", false]]);
    expect(spec.rules.filter((r) => /^finale_route_/.test(r.id)).map((r) => r.if.length)).toEqual([2, 1]);
    expect(errors(spec)).toEqual([]);
    const { report } = await verify(spec);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
  }, 90_000);

  it("are left out when nothing in the game decides between them", () => {
    const { spec } = at(shapeFixtures.heist_top(), two("clues"));
    expect(spec.win).toMatchObject({ kind: "quest", ref: "main_story" });
    expect(spec.quests.filter((q) => q.main).map((q) => q.id)).toEqual(["main_story"]);
    expect(spec.quests.some((q) => q.id.startsWith("last_"))).toBe(false);
  });
});

it("a clue the player could only pick up is found where it lay", () => {
  const full = shapeFixtures.case_top();
  const { spec } = invented(full, (p) => p);
  const mystery = spec.shape as Extract<NonNullable<GameSpec["shape"]>, { kind: "case" }>;
  const object = spec.objects.find((o) => mystery.clues.some((c) => c.from === "thing" && c.ref === o.id))!;
  const loose = structuredClone(full);
  loose.objects.find((o) => o.id === object.id)!.type = "pickup";
  const after = invented(loose).spec.shape as typeof mystery;
  expect(after.clues.some((c) => c.from === "thing" && c.ref === object.id)).toBe(false);
  expect(after.clues.length).toBe(mystery.clues.length);
});

it("what nobody can prevent stays that way, and an ending never waits for a change that always comes", () => {
  const { spec } = invented(shapeFixtures.clock_top(), (p) => ({
    ...p, clock: { ...p.clock, moments: (p.clock!.moments as { saved: string }[]).map((m, i, all) => ({ ...m, saved: i === all.length - 1 ? "" : m.saved })) },
    scars: [{ id: "yard_flooded", region: "valley_road", kind: "flooded", text: "The yard is under water." }],
    endings: [{ title: "Under Water", tone: "dark", text: "The yard is a lake.", when: "scarred", side: "many", ref: "yard_flooded" }, ...p.endings!],
  }));
  const clock = spec.shape as Extract<NonNullable<GameSpec["shape"]>, { kind: "clock" }>;
  expect(clock.moments.filter((m) => !m.saved).length).toBeGreaterThanOrEqual(1);
  expect(spec.endings!.some((e) => e.title === "Under Water")).toBe(false);
  expect(spec.endings!.length).toBeGreaterThan(1);
});

it("no last task waits for the fall of what is held, because the game ends there", () => {
  const steps = [{ text: "Talk to Wim Dekker", do: "talk" as const, ref: "wim", to: "" }];
  const { spec } = invented(shapeFixtures.hold_top(), (p) => ({ ...p, finales: [
    { when: "flag", side: "few", ref: "hold_lost", title: "Word at the Bench", steps }, { when: "otherwise", side: "few", ref: "", title: "The Last Approach", steps },
  ] }));
  expect(spec.quests.filter((q) => q.main).map((q) => q.id)).toEqual(["main_story"]);
  expect(errors(spec)).toEqual([]);
});

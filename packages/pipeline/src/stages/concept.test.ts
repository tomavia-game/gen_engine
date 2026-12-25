import { describe, expect, it, vi } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { artFamilyOf, type GameFingerprint, type GameSpec } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { fingerprint } from "@gen/design";
import { conceptFingerprint, pickConcept, type PickContext } from "../idea/pick";
import { runPipelineDetailed } from "../run";
import { CostMeter } from "../providers/cost";
import { RefusalError } from "../util/retry";
import { FakeModels, VirtualClock, fakeHost, type FakeOptions } from "../testing/fake";
import { ALL_READY, boldConcept, boldParts } from "../testing/ideas";
import { FAKE_FIGURE, fakeParts } from "../testing/fakeIdea";
import { drawingSubjects } from "../drawings/subjects";
import { settleDrawing } from "../drawings/check";
import { withDrawings } from "./drawings";
import { asksCute } from "./concept";
import { intake } from "./intake";

const side = FIXTURES.side_emberwake!;
const ctx: PickContext = { view: "side", open: false, ready: ALL_READY, recent: [], peaceful: false, cute: false, seed: 1 };

async function play(spec: GameSpec, opts: FakeOptions = {}, env: Record<string, string> = {}, more: { recent?: GameFingerprint[]; full?: boolean } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, opts);
  const h = fakeHost({ env: { PIPELINE_CONCEPT: "all", ...env } });
  if (more.recent) h.host.recentGames = async () => more.recent!;
  const i = await intake("a test game", h.host, { models, meter, clock });
  const run = runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock, ...(more.full ? {} : { stopAfter: "static" as const }) });
  return { models, h, ...(await run) };
}

describe("picking a concept", () => {
  it("prefers the one least like recent games", () => {
    const known = boldConcept(side);
    const fresh = boldConcept(side, { name: "Other", power: { ...known.power, id: "size_shift", price: "none", limit: "charges", finale: "mastery" }, steps: ["collect", "defend", "talk", "clear"], shape: "clock" });
    const r = pickConcept([known, fresh], { ...ctx, recent: [conceptFingerprint(known, "side", false)] })!;
    expect(r.picked.concept.name).toBe("Other");
  });

  it("marks down a power that is not built, fighting in a peaceful game, and a cute look nobody asked for", () => {
    const c = boldConcept(side, { boss: "A king", look: { ...boldConcept(side).look, family: "storybook" } });
    const r = pickConcept([c], { ...ctx, peaceful: true, ready: { ...ALL_READY, powers: ["recall"] } })!.picked;
    expect(r.faults).toEqual(expect.arrayContaining(["power", "fighting", "look"]));
    expect(r.concept).toMatchObject({ boss: "", power: { id: "none" }, look: { family: "ink" } });
  });

  it("knows when cute was asked for", () => {
    expect(asksCute("a cosy farm for my little daughter", { mood: "heroic" })).toBe(true);
    expect(asksCute("a heist in a flooded bank", { mood: "cozy" })).toBe(false);
    expect(asksCute("a heist in a flooded bank", { mood: "cozy", decided: ["tone"] })).toBe(true);
  });
});

describe("a whole game from a concept, without a model call", () => {
  vi.setConfig({ testTimeout: 240_000 });

  const answers = { concept: () => ({ concepts: [boldConcept(side)] }), skeleton_idea: () => boldParts(side) };
  const drawn = { ...answers, concept: () => ({ concepts: [boldConcept(side, { power: { ...boldConcept(side).power, id: "none" } })] }) };

  it("shows recent games to the concept stage and gives the concept to every later prompt", async () => {
    const { models, output } = await play(side, { answers }, {}, { recent: [fingerprint(side)] });
    const at = (l: string) => models.requests.find((r) => r.label === l)!;
    expect(models.calls.indexOf("concept")).toBeLessThan(models.calls.indexOf("brief"));
    expect(at("concept").role).toBe("top");
    expect(at("concept").user).toContain("journey");
    for (const l of ["brief", "skeleton_logic", "skeleton_regions", "narrative", "rules", "encounters", "tables"]) expect(at(l).user, l).toContain("The surprise: Everything stops except you");
    expect(output.bundle.spec.signature?.power ?? "none").toMatch(/time_stop|none/);
    expect(output.bundle.spec.bosses).toEqual([]);
  });

  it.each(["heist_top", "clock_side", "case_top", "hold_side"] as const)("%s: the shape comes through every stage and the bots win it", async (name) => {
    const spec = shapeFixtures[name]();
    const { models, output } = await play(spec, {}, {}, { full: true });
    const made = output.bundle.spec;
    expect(made.shape?.kind).toBe(spec.shape!.kind);
    expect(made.endings!.length).toBeGreaterThan(1);
    expect(output.report.ok).toBe(true);
    expect(models.requests.find((r) => r.label === "brief")!.user).toContain("What the shape needs");
    expect(models.requests.find((r) => r.label === "narrative")!.user).toContain("What this game's shape needs from you");
    for (const r of models.requests.filter((x) => x.label.startsWith("repair_"))) expect(r.user).not.toMatch(/\[(?:shape|ending|flag|quest)\./);
  });

  it("the goal line written for a shape is the one the finished game shows", async () => {
    const spec = shapeFixtures.clock_top();
    const parts = fakeParts(spec);
    const task = "Warn the valley before the dam goes";
    const { models, output } = await play(spec, { answers: { skeleton_idea: () => ({ ...parts, clock: { ...parts.clock, task } }) }, fail: ["repair_skeleton"] }, {}, { full: true });
    expect(output.bundle.spec.quests.find((q) => q.main)!.stages[0]!.text).toBe(task);
    expect(models.requests.find((r) => r.label === "text_editor")!.user).toContain(task);
  });

  it("a drawn game asks for no picture and carries its drawings", async () => {
    const { models, output } = await play(side, { answers: drawn }, {}, { full: true });
    expect(artFamilyOf(output.bundle.spec)).toBe("ink");
    expect(models.images).toEqual([]);
    expect(models.calls).not.toContain("asset_match");
    const refs = Object.keys(output.bundle.assets.drawings ?? {});
    expect(refs).toContain("player");
    expect(refs.some((r) => r.startsWith("enemy:"))).toBe(true);
    expect(output.changes ?? []).not.toEqual(expect.arrayContaining([expect.stringMatching(/image|picture/i)]));
  });

  it("a broken drawing is asked for once more and then left to the engine", async () => {
    const bad = () => ({ drawings: [] });
    const { models, output } = await play(side, { answers: { ...drawn, drawings_1: bad, drawings_1_again: bad } }, {}, { full: true });
    expect(models.calls.filter((c) => c === "drawings_1_again")).toHaveLength(1);
    expect(output.bundle.assets.drawings?.player).toBeUndefined();
  });

  it("deals a concept by code when the call fails, and stops when the provider declines", async () => {
    const { debug } = await play(side, { fail: ["concept"] });
    expect(debug.notes.some((n) => /code dealt one/.test(n))).toBe(true);
    await expect(play(side, { answers: { concept: () => { throw new RefusalError("declined"); } } })).rejects.toThrow(/can't be made into a game/);
  });

  it("PIPELINE_CONCEPT=0 leaves the stage out", async () => {
    const { models, output } = await play(side, {}, { PIPELINE_CONCEPT: "0" });
    expect(models.calls).not.toContain("concept");
    expect(output.bundle.spec.look.art).toBeUndefined();
  });

  it("an open world takes the look and the screen from its concept, and no power", async () => {
    const open = OPEN_FIXTURES.open_saltmarrow!;
    const { models, output } = await play(open, { answers: { concept: () => ({ concepts: [boldConcept(open, { boss: open.bosses[0]?.name ?? "" })] }) } }, { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" });
    expect(output.bundle.spec.signature).toBeUndefined();
    expect(artFamilyOf(output.bundle.spec)).toBe("ink");
    expect(output.bundle.spec.meta.hud?.kit).toBe("made");
  });

  it("somebody who talks and is fought later is drawn once and looks the same both times", () => {
    const spec = structuredClone(side);
    const boss = spec.bosses[0]!;
    spec.npcs[0]!.name = boss.name;
    const refs = drawingSubjects(spec).map((x) => x.ref);
    expect(refs).toContain(`boss:${boss.id}`);
    expect(refs).not.toContain(`npc:${spec.npcs[0]!.id}`);
    const figure = settleDrawing({ ref: "x", ...FAKE_FIGURE } as never)!;
    const out = withDrawings({} as never, spec, { asked: refs, drawn: { [`boss:${boss.id}`]: { ...figure, tiles: 5 } } });
    expect(out.drawings![`npc:${spec.npcs[0]!.id}`]).toEqual({ ...figure, tiles: 2.1 });
  });
});

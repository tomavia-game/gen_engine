import { describe, expect, it, vi } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec, type PipelineInput } from "@gen/spec";
import { checkNotesWith, isPlanState, runPlanDetailed } from "./plan";
import { runPipelineDetailed } from "./run";
import { intake } from "./stages/intake";
import { CostMeter } from "./providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake, type FakeOptions } from "./testing/fake";
import type { JsonRequest } from "./providers/types";
import { decompile } from "./compile/decompile";

const OPEN = { env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } };
/** The reference city's own act titles: the fake bible hands back the story the game was written with. */
const CITY_ACTS = OPEN_FIXTURES.open_saltmarrow!.open!.story!.acts.map((a) => a.title);

/** A fake intake that refuses any text mentioning "forbidden" (a stand-in for a content-limit refusal). */
const refusingIntake = (spec: GameSpec) => (req: JsonRequest) =>
  /forbidden/.test(req.user) ? { ...base(spec), safety: "refuse", refusal: "That change can't be made here." } : base(spec);
const base = (spec: GameSpec) => fakeIntake(spec.meta.view as "side" | "top", {}, decompile(spec).axes.genre);

async function setup(spec: GameSpec, opts: FakeOptions = {}, hostOpts: Parameters<typeof fakeHost>[0] = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, opts);
  const h = fakeHost(hostOpts);
  const i = await intake("a test game", h.host, { models, meter, clock });
  const input = (extra: Partial<PipelineInput> = {}): PipelineInput => ({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7, ...extra });
  return { clock, meter, models, h, input, deps: { models, meter, clock } };
}

describe("the plan phase", () => {
  vi.setConfig({ testTimeout: 180_000 });

  it("plans a regional game: the brief only, in plain words", async () => {
    const { models, h, input, deps } = await setup(FIXTURES.side_emberwake!);
    const before = models.calls.length;
    const out = await runPlanDetailed(input({ notes: "Make the second boss a giant moth." }), h.host, deps);
    expect(out.ok).toBe(true);
    expect(models.calls.slice(before)).toEqual(["brief"]);
    expect(isPlanState(out.state)).toBe(true);
    expect(out.plan.title).toBeTruthy();
    expect(out.plan.view).toBe("side");
    expect(out.plan.places.length).toBeGreaterThan(0);
    expect(out.plan.cast[0]!.role).toBe("You");
    // Creator notes reach the brief, and travel with the plan.
    expect(models.requests.find((r) => r.label === "brief")!.user).toMatch(/giant moth/);
    expect((out.state as { notes?: string }).notes).toMatch(/giant moth/);
  });

  it("plans an open world: the brief and the story bible, acts as the story", async () => {
    const { models, h, input, deps } = await setup(OPEN_FIXTURES.open_saltmarrow!, {}, OPEN);
    const before = models.calls.length;
    const out = await runPlanDetailed(input(), h.host, deps);
    expect(out.ok).toBe(true);
    expect(models.calls.slice(before)).toEqual(["brief", "story"]);
    expect(out.plan.view).toBe("open");
    expect(CITY_ACTS).toHaveLength(3);
    expect(out.plan.story.map((s) => s.title)).toEqual([...CITY_ACTS, expect.any(String)]);
    expect(out.plan.systems.some((s) => /3 acts/.test(s))).toBe(true);
    // The systems the sheet decided, in the player's words (a city's defaults: buildings, rooftops, side jobs...).
    expect(out.plan.systems).toEqual(expect.arrayContaining(["Buildings you can go into and search", "Side jobs for cash: fares, deliveries and bounties"]));
    expect(out.plan.cast[0]!.role).toBe("You");
    expect(out.plan.cast.length).toBeGreaterThan(2);
    // The loop has its own line, not a second one among the systems (#104); the camera is shown.
    expect(out.plan.loop).toBeTruthy();
    expect(out.plan.systems.filter((x) => x === out.plan.loop || out.plan.loop.startsWith(x))).toEqual([]);
    expect(out.plan.camera).toMatch(/^(overhead|chase|first)$/);
  });

  it("revises a plan from change requests, and keeps it when a change is refused", async () => {
    const { models, h, input, deps } = await setup(OPEN_FIXTURES.open_saltmarrow!, { answers: { intake: refusingIntake(OPEN_FIXTURES.open_saltmarrow!) } }, OPEN);
    const first = await runPlanDetailed(input(), h.host, deps);
    const n = models.calls.length;
    const revised = await runPlanDetailed(input({ plan: { state: first.state }, planChanges: ["Set it by a frozen harbour."] }), h.host, deps);
    expect(revised.ok).toBe(true);
    expect(models.calls.slice(n)).toEqual(["intake", "plan_revise", "story"]);
    expect(models.requests.find((r) => r.label === "plan_revise")!.user).toMatch(/frozen harbour/);
    expect((revised.state as { changes: string[] }).changes).toEqual(["Set it by a frozen harbour."]);

    const m = models.calls.length;
    const refused = await runPlanDetailed(input({ plan: { state: revised.state }, planChanges: ["Set it by a frozen harbour.", "Something forbidden."] }), h.host, deps);
    expect(refused.ok).toBe(false);
    expect(refused.refusal).toBe("That change can't be made here.");
    expect(refused.state).toEqual(revised.state);
    expect(models.calls.slice(m)).toEqual(["intake"]);
  });

  it("shows the design stage running with a plain note while the plan is written and revised (issue #113)", async () => {
    const { h, input, deps } = await setup(OPEN_FIXTURES.open_saltmarrow!, {}, OPEN);
    const from = h.progress.length;
    const first = await runPlanDetailed(input(), h.host, deps);
    const writing = h.progress.slice(from).filter((p) => p.stage !== "intake");
    expect(writing[0]).toMatchObject({ stage: "brief", status: "running", note: "Writing the plan" });
    expect(writing[0]!.pct).toBeGreaterThan(5);
    expect(writing.some((p) => p.note === "Writing the story")).toBe(true);
    expect(writing[writing.length - 1]).toMatchObject({ stage: "brief", status: "done", note: "Plan ready" });
    const pcts = writing.map((p) => p.pct);
    expect([...pcts].sort((a, b) => a - b)).toEqual(pcts);
    expect(pcts[pcts.length - 1]).toBeLessThan(20);

    const at = h.progress.length;
    await runPlanDetailed(input({ plan: { state: first.state }, planChanges: ["Set it by a frozen harbour."] }), h.host, deps);
    const revising = h.progress.slice(at).filter((p) => p.stage !== "intake");
    expect(revising[0]).toMatchObject({ stage: "brief", status: "running", note: "Revising the plan with your change" });
    expect(revising[revising.length - 1]).toMatchObject({ stage: "brief", status: "done" });
  });

  it("builds the reviewed plan without writing a new brief or bible", async () => {
    const { models, h, input, deps } = await setup(OPEN_FIXTURES.open_saltmarrow!, {}, OPEN);
    const planned = await runPlanDetailed(input(), h.host, deps);
    const n = models.calls.length;
    const r = await runPipelineDetailed(input({ plan: { state: planned.state } }), h.host, { ...deps, stopAfter: "static" });
    const calls = models.calls.slice(n);
    expect(calls).not.toContain("brief");
    expect(calls).not.toContain("story");
    expect(calls).not.toContain("intake");
    for (const act of [1, 2, 3]) expect(calls).toContain(`missions_act${act}`);
    const spec = r.output.bundle.spec;
    expect(() => parseSpec(spec)).not.toThrow();
    expect(spec.open?.story?.acts.map((a) => a.title)).toEqual(CITY_ACTS);
    expect(spec.meta.title).toBe((planned.state as { brief: { title: string } }).brief.title);
    // The plan states the play time and camera the spec ships (#117, #104).
    expect(planned.plan.minutes).toBe(spec.meta.minutes);
    expect(planned.plan.camera).toBe(spec.meta.camera ?? "overhead");
  });

  it("checks free text the way intake checks a prompt, and never rewrites it", async () => {
    const { models, h } = await setup(FIXTURES.side_emberwake!, { answers: { intake: refusingIntake(FIXTURES.side_emberwake!) } });
    const clock = new VirtualClock();
    expect((await checkNotesWith("  ", h.host, { models, clock })).cost.usd).toBe(0);
    const ok = await checkNotesWith("Give the fox a red scarf.", h.host, { models, clock });
    expect(ok).toMatchObject({ ok: true });
    expect(ok).not.toHaveProperty("text");
    const no = await checkNotesWith("Something forbidden.", h.host, { models, clock });
    expect(no.ok).toBe(false);
    expect(no.refusal).toBe("That change can't be made here.");
  });
});

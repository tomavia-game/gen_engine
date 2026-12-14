import { describe, expect, it, vi } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec, type PipelineInput } from "@gen/spec";
import { buildRecordOf, runPipelineDetailed, type RunDeps } from "./run";
import { intake } from "./stages/intake";
import { CostMeter } from "./providers/cost";
import { FakeModels, VirtualClock, fakeActs, fakeHost, fakeIntake, fakeStory, type FakeOptions } from "./testing/fake";
import { NARRATIVE_GROUP } from "./stages/fill";
import { decompile } from "./compile/decompile";
import { staticCheck } from "@gen/verify";
import { buildWorld, checkWorld, islandsJoined } from "@gen/worldgen";

async function runWith(spec: GameSpec, opts: FakeOptions, hostOpts: Parameters<typeof fakeHost>[0] = {}, deps: Pick<RunDeps, "stopAfter"> = {}, extra: Partial<PipelineInput> = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, opts);
  const h = fakeHost(hostOpts);
  const i = await intake("a test game", h.host, { models, meter, clock });
  const start = clock.now();
  const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7, ...extra }, h.host, { models, meter, clock, ...deps });
  return { ...r, models, h, elapsed: clock.now() - start, intake: i };
}

describe("runPipeline with a fake model layer", () => {
  // Verification now plays each candidate game with real bots, several times across repair rounds.
  vi.setConfig({ testTimeout: 180_000 });

  it("produces a valid bundle, title card and sprites when on schedule", async () => {
    const { output, models, h, intake: i } = await runWith(FIXTURES.side_emberwake!, {});
    expect(i.ok).toBe(true);
    const tone = i.questions.find((q) => q.id === "tone")!;
    expect(tone.options.map((o) => o.id)).toEqual(["heroic", "spooky"]);
    expect(tone.default).toBe("heroic");
    expect(() => parseSpec(output.bundle.spec)).not.toThrow();
    expect(output.thumbUrl).toContain("titlecard.jpg");
    // The server treats every cost it receives as the running total: non-decreasing, ending at the output's.
    const costs = h.progress.filter((p) => p.cost && p.stage !== "intake").map((p) => p.cost!.usd);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
    expect(costs[costs.length - 1]).toBeCloseTo(output.cost.usd, 6);
    expect(output.bundle.assets.slots.titlecard?.url).toBe(output.thumbUrl);
    expect(output.bundle.spec.look.titleCard).toBe("gen:titlecard");
    // Empty library: hero, final boss and top enemies get custom sprites within the cap of 4 images.
    expect(models.images).toHaveLength(4);
    expect(models.images).toContain("sprite:player");
    expect(models.images).toContain("sprite:boss:rime_warden");
    expect(output.bundle.spec.player.look.asset).toBe("gen:player");
    expect(output.cost.images).toBe(4);
    // Progress is monotonic and reveal data arrived early.
    const pcts = h.progress.map((p) => p.pct);
    expect([...pcts].sort((a, b) => a - b)).toEqual(pcts);
    const firstReveal = h.progress.find((p) => p.reveal?.title);
    expect(firstReveal?.stage).toBe("brief");
    expect(h.progress.some((p) => p.reveal?.titleCardUrl)).toBe(true);
    expect(output.report.issues.filter((x) => x.severity === "error")).toEqual([]);
  });

  it("closes the fill before verification and leaves no stage running at the end (issue #112)", async () => {
    // Narrative without the checklist's choice, so a repair round runs too.
    const { h } = await runWith(FIXTURES.side_emberwake!, { answers: { narrative: () => ({ dialogues: [] }) } });
    const seq = h.progress.filter((p) => p.stage !== "intake").map((p) => `${p.stage}:${p.status}`);
    const fillDone = seq.lastIndexOf("fill:done");
    const firstVerify = seq.findIndex((s) => s.startsWith("verify:"));
    expect(firstVerify).toBeGreaterThan(-1);
    expect(fillDone).toBeGreaterThan(-1);
    expect(fillDone).toBeLessThan(firstVerify);
    expect(seq.lastIndexOf("fill:running")).toBeLessThan(fillDone);
    // Every stage that ran ends done, and verify and repair end before packaging starts.
    const last = new Map<string, string>();
    for (const p of h.progress) last.set(p.stage, p.status);
    expect([...last].filter(([, st]) => st !== "done")).toEqual([]);
    const publishStart = seq.indexOf("publish:running");
    expect(seq.lastIndexOf("verify:done")).toBeLessThan(publishStart);
    if (seq.includes("repair:running")) expect(seq.lastIndexOf("repair:done")).toBeLessThan(publishStart);
  });

  it("hands the host a build record: the report, the ladder, the notes and the game as written (issue #47)", async () => {
    const { output, debug } = await runWith(FIXTURES.side_emberwake!, { answers: { narrative: () => ({ dialogues: [] }) } });
    const rec = buildRecordOf(output, debug);
    expect(rec.report).toBe(output.report);
    expect(rec.repair?.rounds).toBe(1);
    expect(rec.repair?.ladder).toMatchObject({ path: expect.any(String), runs: expect.any(Array) });
    expect(rec.sections).toMatchObject({ brief: expect.any(Object), skeleton: expect.any(Object) });
    expect(rec.notes).toBe(debug.notes);
    // Plain JSON, with nothing from the environment in it.
    const json = JSON.stringify(rec);
    expect(JSON.parse(json).repair.rounds).toBe(1);
    expect(json).not.toMatch(/routing|PIPELINE_|API_KEY/);
  });

  it("writes the design sheet's controls to the final spec, fitted to the kind built", async () => {
    const { output } = await runWith(FIXTURES.side_emberwake!, {}, {}, {}, { controls: { keyboard: { jump: ["KeyZ"], map: ["KeyN"] } } });
    expect(output.bundle.spec.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });
  });

  it("skips optional work instead of overrunning when behind schedule", async () => {
    const { output, models, debug, elapsed } = await runWith(FIXTURES.side_emberwake!, {
      latency: { brief: 55, skeleton: 70, narrative: 25, encounters: 20, tables: 5, titlecard: 30, sprite: 30 },
      // Narrative without the choice the checklist asks for, so repair is wanted.
      answers: { narrative: () => ({ dialogues: [] }) },
    }, { shots: [{ label: "start", dataUrl: "data:image/webp;base64,AAAA" }] });
    expect(() => parseSpec(output.bundle.spec)).not.toThrow();
    // 150 s gone after the fill: custom sprites, the second repair round and the visual check do not fit.
    expect(models.images).toEqual(["titlecard"]);
    expect(debug.notes.join("\n")).toMatch(/custom sprites skipped/);
    expect(debug.repair.rounds).toBeLessThanOrEqual(1);
    expect(debug.visual.skipped).toBe("behind schedule");
    expect(models.calls).not.toContain("visual");
    expect(elapsed).toBeLessThanOrEqual(175_000);
  });

  it("repairs a failing checklist item with the mid model when on schedule", async () => {
    const { models, output, debug } = await runWith(FIXTURES.side_emberwake!, { answers: { narrative: () => ({ dialogues: [] }) } });
    expect(models.calls).toContain("repair_narrative");
    expect(debug.repair.rounds).toBe(1);
    expect(output.report.checklist.every((c) => c.pass)).toBe(true);
  });

  it("writes the brief with the mid model when the top model's call fails", async () => {
    const { output, models, debug } = await runWith(FIXTURES.side_emberwake!, { fail: ["brief"] });
    expect(models.calls).toContain("brief_mid");
    expect(output.bundle.spec.regions.length).toBeGreaterThan(0);
    expect(debug.notes.some((n) => n.includes("fallback model"))).toBe(true);
  });

  it("degrades to code defaults when fill stages fail", async () => {
    const { output, debug } = await runWith(FIXTURES.top_lanternfox!, { fail: ["narrative", "encounters", "tables", "repair_narrative", "repair_skeleton", "repair_encounters", "repair_tables"] });
    expect(() => parseSpec(output.bundle.spec)).not.toThrow();
    expect(output.bundle.spec.bosses[0]!.phases.length).toBeGreaterThan(0);
    expect(output.bundle.spec.npcs.every((n) => n.dialogue)).toBe(true);
    expect(debug.notes.some((n) => n.includes("narrative stage failed"))).toBe(true);
  });

  it("applies the visual check's fixes", async () => {
    const { output, models } = await runWith(FIXTURES.top_lanternfox!, {
      answers: { visual: () => ({ playerReadable: false, uiLegible: true, cohesive: true, nothingMissing: true, notes: "dark", fixes: [{ kind: "lighting", target: "mill_cellars", value: "night" }, { kind: "palette", target: "lowmarsh", value: "nonexistent" }] }) },
    }, { shots: [{ label: "start", dataUrl: "data:image/webp;base64,AAAA" }] });
    expect(models.calls).toContain("visual");
    expect(output.bundle.spec.regions.find((r) => r.id === "mill_cellars")!.lighting).toBe("night");
    expect(output.bundle.spec.regions.find((r) => r.id === "lowmarsh")!.palette).toBe("golden_hour");
  });

  it("skips the visual check cleanly when the client could not render", async () => {
    const { debug, models } = await runWith(FIXTURES.side_emberwake!, {}, { shots: [] });
    expect(debug.visual.skipped).toBe("no screenshots");
    expect(models.calls).not.toContain("visual");
  });

  it("refuses when the intake model says so", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(FIXTURES.side_emberwake!, clock, meter, { answers: { intake: () => ({ ...baseIntake(), safety: "refuse", refusal: "Let's make something else." }) } });
    const r = await intake("something bad", fakeHost().host, { models, meter, clock });
    expect(r.ok).toBe(false);
    expect(r.refusal).toBe("Let's make something else.");
  });

  it("applies onboarding answers to the axes", async () => {
    const { debug } = await runWith(FIXTURES.side_emberwake!, {});
    expect(debug.sections.brief.title).toBe(decompile(FIXTURES.side_emberwake!).brief.title);
  });
});

describe("runPipeline for open worlds (docs/OPENWORLD.md)", () => {
  vi.setConfig({ testTimeout: 180_000 });
  const OPEN = { env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } };

  for (const [name, family, parts] of [["open_saltmarrow", "city", ["sandbox"]], ["open_sundered_vale", "survival", ["crafting"]]] as const) {
    it(`${name}: writes the open sections alongside the skeleton and compiles a ${family} open world`, async () => {
      const { output, models, debug } = await runWith(OPEN_FIXTURES[name]!, {}, OPEN, { stopAfter: "static" });
      const spec = output.bundle.spec;
      expect(() => parseSpec(spec)).not.toThrow();
      expect(spec.open?.family).toBe(family);
      expect(spec.meta.render).toBe("3d");
      expect(spec.quests.filter((q) => q.mission).length).toBe(OPEN_FIXTURES[name]!.quests.length);
      expect(models.calls).toContain("brief_open");
      expect(models.calls).toContain("story");
      // One missions call per act of the story bible, none for the whole game.
      for (const act of [1, 2, 3]) expect(models.calls).toContain(`missions_act${act}`);
      expect(models.calls).not.toContain("missions");
      for (const p of parts) expect(models.calls).toContain(p);
      expect(models.calls).not.toContain(family === "city" ? "crafting" : "sandbox");
      // The logic part writes no quests in an open world.
      expect(debug.sections.skeleton.quests ?? []).toEqual([]);
      expect(debug.sections.open?.missions?.missions.length).toBe(OPEN_FIXTURES[name]!.quests.length);
      // The settings and the bible run after the brief; the skeleton waits for the bible's cast; the acts follow both.
      const order = models.calls;
      expect(order.indexOf("brief_open")).toBeGreaterThan(order.indexOf("brief"));
      expect(order.indexOf("story")).toBeGreaterThan(order.indexOf("brief"));
      expect(order.indexOf("skeleton_people")).toBeGreaterThan(order.indexOf("story"));
      for (const act of [1, 2, 3]) expect(order.indexOf(`missions_act${act}`)).toBeGreaterThan(Math.max(order.indexOf("brief_open"), order.indexOf("story")));
      // The story compiles: three acts, every mission in one, in order along the chain, and an ending that always applies.
      const story = spec.open!.story!;
      // The fake bible hands back the reference game's own story: its act titles, its rival.
      const fixture = OPEN_FIXTURES[name]!;
      expect(story.acts.map((a) => a.title)).toEqual(fixture.open!.story!.acts.map((a) => a.title));
      expect(spec.quests.filter((q) => q.mission).every((q) => q.mission!.act! >= 1 && q.mission!.act! <= 3)).toBe(true);
      const chain = spec.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.mission!.act!);
      expect([...chain].sort()).toEqual(chain);
      expect(spec.quests.find((q) => q.mission?.kind === "finale")!.mission!.act).toBe(3);
      expect(story.endings.at(-1)!.if).toEqual([]);
      expect(story.rival).toBe(fixture.open!.story!.rival);
      expect(story.endings.map((e) => e.id)).toEqual(fixture.open!.story!.endings.map((e) => e.id));
      // The fleshed-out systems (docs/FLESHOUT.md): the family's defaults decide the parts and what compile builds.
      expect(models.calls).toContain(family === "city" ? "streets" : "wild");
      expect(models.calls).not.toContain(family === "city" ? "wild" : "streets");
      const actPrompt = models.requests.find((r) => r.label === "missions_act1")!.user;
      expect(actPrompt).toMatch(/New objectives you may use/);
      // Every system the reference game has survives the fake run.
      expect(spec.open!.explore).toBeTruthy();
      expect((spec.jobs ?? []).map((j) => j.id)).toEqual((fixture.jobs ?? []).map((j) => j.id));
      expect((spec.properties ?? []).map((p) => p.id)).toEqual((fixture.properties ?? []).map((p) => p.id));
      expect((spec.creatures ?? []).map((c) => c.id)).toEqual((fixture.creatures ?? []).map((c) => c.id));
      // Companions are on the sheet's defaults for a city, not for survival (FEATURE_DEFAULTS), so the Vale's goes.
      expect(spec.open!.life?.companions.map((c) => c.npc) ?? []).toEqual(family === "city" ? fixture.open!.life!.companions.map((c) => c.npc) : []);
      expect(!!spec.open!.needs).toBe(!!fixture.open!.needs);
      if (family === "city") {
        expect(spec.jobs?.length).toBeGreaterThan(0);
        expect(spec.properties?.length).toBeGreaterThan(0);
        expect(spec.open!.life?.talk).toBe(true);
        expect(spec.player.abilities).toEqual(expect.arrayContaining(["climb", "sneak"]));
        expect(actPrompt).not.toMatch(/- tame:/);
      } else {
        expect(spec.creatures?.map((c) => c.kind).sort()).toEqual(["fish", "herd", "pet", "prey", "steed"]);
        expect(spec.open!.needs?.hunger).toBeGreaterThan(0);
        expect(spec.blocks!.some((b) => b.kind === "crop")).toBe(true);
        expect(actPrompt).toMatch(/- tame:/);
      }
      const flesh = /^(wild\.|life\.|city\.|open\.explore_|open\.story_)/;
      expect(staticCheck(spec).issues.filter((i) => i.severity === "error" && flesh.test(i.code))).toEqual([]);
      // And the whole static check passes.
      expect(staticCheck(spec).issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.path}`)).toEqual([]);
    });
  }

  it("a brief that chooses islands builds a world of islands joined by bridges (issue #44)", async () => {
    const asked = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    asked.open!.layout = "islands";
    const { output, models } = await runWith(asked, {}, OPEN, { stopAfter: "static" });
    const spec = output.bundle.spec;
    expect(models.requests.find((r) => r.label === "brief_open")!.system).toMatch(/floating islands/);
    expect(spec.open!.layout).toBe("islands");
    const world = buildWorld(spec, spec.meta.seed);
    expect(islandsJoined(spec, world)).toEqual([]);
    expect(checkWorld(spec, world).ok).toBe(true);
    // The same world checked as land would be told apart: on land the districts share one ground.
    const land = structuredClone(spec);
    delete land.open!.layout;
    expect(islandsJoined(spec, buildWorld(land, spec.meta.seed)).length).toBeGreaterThan(0);
  });

  it("keeps the other acts when one act's missions call fails, and splits a large cast's conversations", async () => {
    const fixture = OPEN_FIXTURES.open_saltmarrow!;
    // Three more townsfolk than the fixture has, so the cast is over one call's share.
    const people = () => {
      const s = decompile(fixture).skeleton;
      const extra = s.npcs!.find((n) => !n.shop?.length)!;
      for (const name of ["Ada Brine", "Cole Ferris", "Mina Holt"]) s.npcs!.push({ ...extra, id: name.toLowerCase().replace(" ", "_"), name });
      return s;
    };
    const bible = () => {
      const s = fakeStory(fixture);
      for (const name of ["Ada Brine", "Cole Ferris", "Mina Holt"]) s.cast.push({ ...s.cast[0]!, name, role: "Dock worker" });
      return s;
    };
    const { output, models, debug } = await runWith(fixture, { fail: ["missions_act2"], answers: { skeleton_fighters: people, skeleton_people: people, skeleton_regions: people, skeleton_logic: people, story: bible } }, OPEN, { stopAfter: "static" });
    const spec = output.bundle.spec;
    expect(() => parseSpec(spec)).not.toThrow();
    expect(debug.notes.join("\n")).toMatch(/missions of act 2 failed/);
    const act2 = [...fakeActs(fixture)].filter(([, a]) => a === 2).map(([id]) => id);
    expect(act2.length).toBeGreaterThan(0);
    const ids = spec.quests.filter((q) => q.mission).map((q) => q.id);
    for (const id of act2) expect(ids).not.toContain(id);
    expect(spec.quests.find((q) => q.mission?.kind === "finale")).toBeDefined();
    // Every story mission still requires the one before it (compile reconnects the chain across the gap).
    const story = spec.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale");
    for (let i = 1; i < story.length; i++) expect(story[i]!.mission!.requires.map((g) => g.ref)).toContain(story[i - 1]!.id);
    // The cast grows with the bible's characters; more than six named people are written in two parallel calls.
    expect(spec.npcs.length).toBeGreaterThan(NARRATIVE_GROUP);
    expect(models.calls).toContain("narrative_cast");
  });

  it("makes an open world by default for an open-world request", async () => {
    const { output, models } = await runWith(OPEN_FIXTURES.open_saltmarrow!, {}, { env: { PIPELINE_NO_IMAGES: "1" } }, { stopAfter: "static" });
    expect(output.bundle.spec.open?.family).toBe("city");
    expect(models.calls).toContain("brief_open");
  });

  it("makes a regional top-view game when open worlds are switched off", async () => {
    const { output, models, debug } = await runWith(OPEN_FIXTURES.open_saltmarrow!, {}, { env: { PIPELINE_OPEN_WORLD: "0", PIPELINE_NO_IMAGES: "1" } }, { stopAfter: "static" });
    expect(output.bundle.spec.open).toBeUndefined();
    expect(output.bundle.spec.meta.view).toBe("top");
    expect(models.calls).not.toContain("brief_open");
    expect(debug.notes.join("\n")).toMatch(/open worlds are not enabled/);
  });
});

function baseIntake() {
  return fakeIntake("side");
}

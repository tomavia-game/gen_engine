/**
 * The core of the request (#38): the regional ladder's last rungs keep the genre's beats and the
 * structure, and a job whose only passing rung would lose them fails with a plain reason
 * instead of shipping one flat boss room.
 *
 * The platformer is a stored smoke result (a hard precision platformer, five regions with
 * platforming, hazards and vertical beats), not a hand-written spec.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type VerifyOptions, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { bareRegionsFix, spineFix } from "./fixes";
import { coreFailureReason, coreLost, coreOf, NO_CORE, CHALLENGE } from "./core";
import { creatorChanges } from "./changes";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";
import { PipelineError } from "../errors";

// The verifier: static checks find nothing; a full run is won only by a game of one region (the flat arena).
vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report: VerifyReport = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 };
    if (!options.staticOnly) {
      const won = spec.regions.length === 1;
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "lost", seconds: 60, deaths: 2, kills: 0, damageTaken: 100, questsDone: [], regionsVisited: [] } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "playtest.lost", severity: "error", path: "", message: `the mid bot lost in region ${spec.regions[spec.regions.length - 1]!.id}`, fixed: false });
      report.ok = won;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair } = await import("./repair");

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("../../smoke-results/regional-check/a_hard_precision_platformer_about_a_paper_bird_e.json", import.meta.url)), "utf8"));
const bird = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(stored.spec)));
const axes = stored.axes as Run["axes"];
const core = coreOf(bird(), axes);
const coreBeats = (r: GameSpec["regions"][number]) => r.beats.filter((b) => core.beats.includes(b.beat));

describe("the core of the request", () => {
  it("reads the genre's beats and the structure from the recipe and the authored game", () => {
    expect(axes.genre).toBe("precision_platformer");
    expect(core.beats).toEqual(expect.arrayContaining(["platforming", "hazards", "vertical"]));
    expect(core.minRegions).toBe(2);
    expect(core.regions.bell_tower).toBeUndefined();
    expect(coreLost(core, bird())).toEqual([]);
  });

  it("says in plain words what we would not ship", () => {
    expect(coreFailureReason(core, bird())).toMatch(/^We could not make the jumps, hazards and climbs in .+ playable, so we stopped instead of giving you a single Bell Tower\. Try again, or ask for a shorter or easier game\.$/);
  });

  it("is empty for an open world, a missing genre or a single-arena genre", () => {
    expect(coreOf(FIXTURES.open_saltmarrow!, { genre: "city_sandbox" })).toBe(NO_CORE);
    expect(coreOf(bird(), undefined)).toBe(NO_CORE);
    expect(coreOf(bird(), { genre: "" })).toBe(NO_CORE);
    expect(coreOf(bird(), { genre: "survivor_arena" }).minRegions).toBe(1);
  });
});

describe("the last rungs keep the core", () => {
  it("bare keeps exactly one core beat in each region written with one, the simplest", () => {
    const s = bird();
    const out = bareRegionsFix(s.regions.map((r) => r.id), core).apply(s).spec;
    for (const r of out.regions) {
      if (!core.regions[r.id]) continue;
      expect(coreBeats(r).length, r.id).toBe(1);
    }
    // The climb with hazards keeps its hazards, not the wall-jump shaft the bot fails on.
    expect(coreBeats(out.regions.find((r) => r.id === "burning_atrium")!)[0]!.beat).toBe("hazards");
    expect(coreLost(core, out)).toEqual([]);
  });

  it("spine keeps the start and the final place, the start with one core beat", () => {
    const out = spineFix(false, core).apply(bird()).spec;
    expect(out.regions.map((r) => r.id)).toEqual(["reading_room", "bell_tower"]);
    expect(coreBeats(out.regions[0]!).length).toBe(1);
    expect(coreLost(core, out)).toEqual([]);
  });

  it("single is refused for a game written with several places", () => {
    const s = bird();
    const r = spineFix(true, core).apply(s);
    expect(r.changes).toEqual([]);
    expect(r.spec).toBe(s);
  });

  it("without a core every rung gives exactly today's result", () => {
    const s = bird();
    const ids = s.regions.map((r) => r.id);
    expect(bareRegionsFix(ids, NO_CORE).apply(s)).toEqual(bareRegionsFix(ids).apply(s));
    expect(spineFix(false, NO_CORE).apply(s)).toEqual(spineFix(false).apply(s));
    const single = spineFix(true).apply(s).spec;
    expect(single.regions.length).toBe(1);
    // Today's bare leaves no genre beat at all: the fault #38 is about.
    expect(bareRegionsFix(ids).apply(s).spec.regions.some((r) => r.beats.some((b) => (CHALLENGE as readonly string[]).includes(b.beat)))).toBe(false);
  });

  it("the creator is told in plain words what a kept place lost", () => {
    const authored = bird();
    const out = bareRegionsFix(authored.regions.map((r) => r.id), core).apply(authored).spec;
    const changes = creatorChanges(authored, out);
    // Said once, by placeLines (#48): "<Place>" was made simpler …: it lost its hazard section …
    expect(changes.some((c) => /^".+" was made simpler to make the game playable: it lost .*(jumping section|hazard section|climb|moving platforms)/.test(c))).toBe(true);
  });
});

describe("the ladder fails honestly rather than ship another game", () => {
  const noModels = {
    json: async () => { throw new Error("no models"); },
    vision: async () => { throw new Error("no models"); },
    moderate: async () => { throw new Error("no models"); },
    image: async () => { throw new Error("no models"); },
    routing: () => ({ notes: [] }),
  } as unknown as Models;
  const clock: Clock = { now: () => 0, sleep: async () => {} };
  const run = (a: Run["axes"]): Run => ({
    host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
    prompt: "", gameId: "core-test", seed: stored.spec.meta.seed, axes: a, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
  });
  const sections = stored.sections as Sections;
  // The stored brief promises "no attack" (its checklist entry `uses_weapon_kind none`), so the build takes the
  // fights out before the ladder runs (stages/promises.ts). The same game without that promise keeps its boss.
  const armed = (): Sections => {
    const s = JSON.parse(JSON.stringify(stored.sections)) as Sections;
    s.brief.checklist = s.brief.checklist.filter((c) => !(c.check === "uses_weapon_kind" && c.ref === "none"));
    return s;
  };

  it("when only the single flat arena would pass, the job fails with a plain reason and structure.core_lost", async () => {
    const err = await verifyAndRepair(run(axes), armed()).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(PipelineError);
    const e = err as PipelineError;
    // What still failed was the final fight (the fake bot loses in the boss's place): the reason names it first.
    expect(e.message).toMatch(/^The test player could not beat .+, and cutting the game down further would lose .+, so we stopped instead of giving you a single Bell Tower\. Try again/);
    expect(e.detail?.code).toBe("structure.core_lost");
    expect(e.detail?.issues?.[0]).toMatch(/^structure\.core_lost /);
    // The bot lost in the boss's place, which has nothing to bare: spine was played and lost, single was not offered.
    expect(e.detail?.tried).toContain("spine");
    expect(e.detail?.issues?.[0]).toMatch(/single: not offered/);
    expect(e.detail?.tried).not.toContain("single");
  }, 120_000);

  it("a game that promises no attack has no final fight to blame: the reason names the place that failed", async () => {
    const err = await verifyAndRepair(run(axes), sections).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(PipelineError);
    const e = err as PipelineError;
    // The fights went first, to keep the promise, so no boss is left for the reason to name.
    expect((e.detail?.ladder as { fixes: string[] } | undefined)?.fixes.join("\n")).toMatch(/^peace: bosses removed: the_blaze$/m);
    expect((e.detail?.spec as GameSpec | undefined)?.bosses).toEqual([]);
    expect(e.message).toBe("We could not make Bell Tower playable: the test player kept losing there, so we stopped instead of giving you that one place alone. Try again, or ask for a shorter or easier game.");
    expect(e.detail?.code).toBe("structure.core_lost");
    expect(e.detail?.tried).toContain("spine");
    expect(e.detail?.tried).not.toContain("single");
  }, 120_000);

  it("a run without a genre recipe ships the single arena as it did before", async () => {
    const r = await verifyAndRepair(run({ ...axes, genre: "" as Run["axes"]["genre"] }), sections);
    expect(r.spec.regions.length).toBe(1);
    expect(r.ladder.steps).toContain("single");
  }, 120_000);
});

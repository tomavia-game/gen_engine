/**
 * The core for story games (gen-detective-1): a detective game written with four places, seven
 * people and an accusation where wrong names lose shipped as the spine, "talk -> reach" through
 * two places with one person. That husk must never ship.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { spineFix } from "./fixes";
import { coreLost, coreOf, NO_CORE, winQuest } from "./core";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";
import { PipelineError } from "../errors";

// Static checks find nothing; a full run is won only by a game whose winning quest has no choice (the spine).
vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report: VerifyReport = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 };
    if (!options.staticOnly) {
      const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
      const won = !q?.stages.some((s) => s.objective.type === "choice");
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "softlock", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [] } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "win.unreachable", severity: "error", path: "win", message: "The win condition can never be met: the choice stage is never completed.", fixed: false });
      report.ok = won;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair, build } = await import("./repair");

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("./testdata/gen-detective-1.json", import.meta.url)), "utf8"));
const noModels = {
  json: async () => { throw new Error("no models"); },
  vision: async () => { throw new Error("no models"); },
  moderate: async () => { throw new Error("no models"); },
  image: async () => { throw new Error("no models"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const run = (axes: Run["axes"]): Run => ({
  host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
  prompt: "", gameId: "story-core-test", seed: stored.seed, axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
});

describe("the core for story games", () => {
  it("reads the accusation, the cast and the quest's shape from the written game", () => {
    const authored = build(run(stored.axes), stored.sections as Sections).spec;
    const core = coreOf(authored, stored.axes);
    expect(core.story?.choice).toBe(true);
    expect(core.story?.people).toBeGreaterThanOrEqual(4);
    expect(core.story?.minPeople).toBe(Math.ceil(core.story!.people / 2));
    const spine = spineFix(false, core).apply(authored).spec;
    expect(coreLost(core, spine)).toEqual(expect.arrayContaining(["the final choice is gone", expect.stringMatching(/^only \d+ of the \d+ people are left to talk to$/)]));
  });

  it("when only the spine would pass, the job fails with a plain sentence instead of shipping it", async () => {
    const err = await verifyAndRepair(run(stored.axes), stored.sections as Sections).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(PipelineError);
    const e = err as PipelineError;
    expect(e.detail?.code).toBe("structure.core_lost");
    expect(e.detail?.reason).toBe(e.message);
    expect(e.message).toMatch(/^We could not make the conversations with all \w+ people and the final choice work, so we stopped instead of giving you a walk through two places\. Try again, or ask for fewer people\.$/);
    expect(e.detail?.tried).not.toContain("spine");
  }, 120_000);

  it("a spine that keeps the people and the choice is still accepted", () => {
    // Lanternfox: four people with conversations, three of them in the start and the final region.
    // Its brief names keys, which is a lock promise (#67) the spine's open ways would break: not what this test is about.
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.brief.checklist = s.brief.checklist.filter((c) => !/\b(keys?|locks?|locked)\b/i.test(c.text));
    const core = coreOf(s, { genre: "top_down_adventure" });
    expect(core.locks).toBeUndefined();
    expect(core.story?.minPeople).toBe(2);
    const spine = spineFix(false, core).apply(s).spec;
    expect(coreLost(core, spine)).toEqual([]);
  });

  it("no story core for a game without a cast or a final choice, for open worlds, or for callers that pass nothing", () => {
    expect(coreOf(FIXTURES.side_emberwake!, { genre: "action_platformer" }).story).toBeUndefined();
    expect(coreOf(FIXTURES.open_saltmarrow!, { genre: "city_sandbox" })).toBe(NO_CORE);
    expect(coreOf(FIXTURES.top_lanternfox!, undefined)).toBe(NO_CORE);
    expect(winQuest(FIXTURES.top_lanternfox!)).toBeDefined();
  });
});

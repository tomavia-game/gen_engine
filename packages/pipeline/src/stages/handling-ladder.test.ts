import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";

let wins: (spec: GameSpec) => boolean = () => true;
let played: (string | null)[] = [];

vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      const won = wins(spec);
      played.push(spec.feel?.model ?? null);
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "lost", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [] } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "playtest.lost", severity: "error", path: "", message: "the mid bot lost", fixed: false });
      report.ok = won;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair } = await import("./repair");

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("../../smoke-results/regional-check/a_hard_precision_platformer_about_a_paper_bird_e.json", import.meta.url)), "utf8"));
const noModels = {
  json: async () => { throw new Error("no models"); },
  vision: async () => { throw new Error("no models"); },
  moderate: async () => { throw new Error("no models"); },
  image: async () => { throw new Error("no models"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const run = (): Run => ({
  host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
  prompt: "", gameId: "handling-test", seed: stored.spec.meta.seed, axes: { ...stored.axes, handling: "side_heavy" }, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
});
const sections = (feel?: Sections["feel"]): Sections => ({ ...JSON.parse(JSON.stringify(stored.sections)), ...(feel === undefined ? {} : { feel }) });

describe("a game that fails only under its handling model", () => {
  beforeEach(() => void (played = []));

  it("keeps the model when the game passes with it", async () => {
    wins = () => true;
    const r = await verifyAndRepair(run(), sections());
    expect(r.spec.feel?.model).toBe("side_heavy");
    expect(r.ladder.steps).toEqual([]);
  }, 60_000);

  it("is played with the standard handling before anything is cut, and the creator is told", async () => {
    wins = (s) => !s.feel;
    const r = await verifyAndRepair(run(), sections());
    expect(played[0]).toBe("side_heavy");
    expect(r.spec.feel).toBeUndefined();
    expect(r.ladder.steps).toEqual(["handling"]);
    expect(r.spec.regions.length).toBe(stored.spec.regions.length);
    expect(r.changes).toContain('The game has the standard handling: the test player could not finish it with "Heavy and grounded".');
  }, 60_000);

  it("a game that fails with the standard handling too keeps its model through the rest of the ladder", async () => {
    wins = (s) => s.regions.length === 2;
    const r = await verifyAndRepair(run(), sections());
    expect(played).toContain(null);
    expect(r.spec.feel?.model).toBe("side_heavy");
    expect(r.ladder.steps).not.toContain("handling");
    expect(r.changes.some((c) => /standard handling/.test(c))).toBe(false);
  }, 60_000);

  it("an edited game keeps the model it holds", async () => {
    wins = () => false;
    const err = await verifyAndRepair(run(), sections({ model: "side_heavy" } as Sections["feel"])).then(() => null, (e: unknown) => e);
    expect(err).toBeTruthy();
    expect(played.every((m) => m === "side_heavy")).toBe(true);
  }, 60_000);
});

/**
 * #38 through a seam the round's base already had (`verifyAndRepair`): a precision platformer
 * written with five places, where the fake verifier lets only a one-region game pass, must not
 * ship as that one region with no jump, hazard or climb. This file imports only modules that
 * existed on the study round's base (f6758bc6), so on the base it fails by assertion (the ladder
 * ships the single arena) and passes once the ladder keeps the core of the request.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";

vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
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
// The brief's "no attack" promise is taken out, so the same game runs the same ladder on the base and now.
const sections = (): Sections => {
  const s = JSON.parse(JSON.stringify(stored.sections)) as Sections;
  s.brief.checklist = s.brief.checklist.filter((c) => !(c.check === "uses_weapon_kind" && c.ref === "none"));
  return s;
};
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
  prompt: "", gameId: "flat-arena", seed: stored.spec.meta.seed, axes: stored.axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
} as Run);

const CLIMB = ["platforming", "hazards", "vertical", "moving_platforms"];

describe("#38: a climbing platformer does not ship as one flat arena", () => {
  it("when only a one-region game would pass, the ladder fails the job or keeps several places with a climbing beat", async () => {
    let shipped: GameSpec | null = null;
    let failure: { message: string; detail?: { code?: string } } | null = null;
    try {
      shipped = (await verifyAndRepair(run(), sections())).spec;
    } catch (e) {
      failure = e as { message: string; detail?: { code?: string } };
    }
    if (shipped) {
      expect(shipped.regions.length, "shipped a single region").toBeGreaterThan(1);
      expect(shipped.regions.some((r) => r.beats.some((b) => CLIMB.includes(b.beat))), "no jump, hazard or climb left").toBe(true);
    } else {
      expect(failure?.detail?.code).toBe("structure.core_lost");
      expect(failure?.message).toMatch(/^(We could not make|The test player could not beat) .+ so we stopped instead of giving you/);
    }
  }, 120_000);
});

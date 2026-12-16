/**
 * A key door the world lets the player round on most seeds tried (two or more, and two thirds of those whose door checks ran) is opened (locks.ts leakingDoorsToOpen), even
 * when locks are core; a key door the bot is merely stuck at is not. Fake verifier on Emberwake, whose Summit Gate
 * (key) and the frozen_stair -> summit connection repeat the Beacon Key lock.
 */
import { describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";
import { decompile } from "../compile/decompile";
import { leakingDoorsToOpen } from "./locks";

let mode: "leak" | "stuck" = "leak";
vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      const locked = spec.objects.some((o) => o.id === "summit_gate" && o.gate);
      const ri = spec.regions.findIndex((r) => r.id === "frozen_stair");
      report.checklist.push({ id: "inject", pass: !locked, note: "" } as never);
      const stuck = locked && mode === "stuck";
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: stuck ? "softlock" : "won", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [], ...(stuck ? { stuck: { area: "frozen_stair", x: 1, y: 1, objective: "summit", note: "no progress" } } : {}) } as unknown as VerifyReport["playtests"][number]);
      if (locked && mode === "leak") report.issues.push({ code: "inject.gate_leaks", severity: "error", path: `regions[${ri}]`, message: "The key gate (beacon_key) door summit_gate in frozen_stair let the player through without beacon_key.", fixed: false });
      if (stuck) report.issues.push({ code: "playtest.softlock", severity: "error", path: `regions[${ri}]`, message: "made no progress at region frozen_stair by the Summit Gate", fixed: false });
      report.ok = !locked;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair } = await import("./repair");
const noModels = {
  json: async () => { throw new Error("no models"); },
  vision: async () => { throw new Error("no models"); },
  moderate: async () => { throw new Error("no models"); },
  image: async () => { throw new Error("no models"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const fixture = FIXTURES.side_emberwake!;
const d = decompile(fixture);
const run = (): Run => ({
  host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
  prompt: "", gameId: "leak", seed: fixture.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
} as Run);
const sections = (): Sections => {
  const s = JSON.parse(JSON.stringify({ brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables })) as Sections;
  // Locks are core: the checklist names the key door.
  s.brief.checklist = [...(s.brief.checklist ?? []), { text: "A key opens the Summit Gate.", check: "has_key_door", ref: "", n: 0 }] as never;
  return s;
};

describe("a leaking key door", () => {
  it("the decision: two seeds or more, leaked on (nearly) every one", () => {
    expect(leakingDoorsToOpen(new Map([["d", new Set([1])]]), new Set([1]))).toEqual([]);
    expect(leakingDoorsToOpen(new Map([["d", new Set([1, 2])]]), new Set([1, 2]))).toEqual(["d"]);
    expect(leakingDoorsToOpen(new Map([["d", new Set([1, 3, 4])]]), new Set([1, 2, 3, 4]))).toEqual(["d"]);
    expect(leakingDoorsToOpen(new Map([["d", new Set([1])]]), new Set([1, 2, 3]))).toEqual([]);
  });

  it("leaking on every seed tried: that door opens and the job ships, the creator told in the lock sentence", async () => {
    mode = "leak";
    const out = await verifyAndRepair(run(), sections());
    expect(out.ladder.steps).toContain("open_leak");
    expect(out.ladder.seeds.length).toBeGreaterThan(0);
    expect(out.spec.objects.find((o) => o.id === "summit_gate")?.gate).toBeUndefined();
    expect(out.spec.regions.map((r) => r.id)).toEqual(fixture.regions.map((r) => r.id));
    expect(out.changes).toContain('The way to "Beacon Summit" no longer needs the Beacon Key: it was opened to make the game playable.');
  }, 120_000);

  it("a softlock at the key door with no leak: the door is not opened by this rung", async () => {
    mode = "stuck";
    let steps: string[] = [];
    try {
      steps = (await verifyAndRepair(run(), sections())).ladder.steps;
    } catch (e) {
      steps = ((e as { detail?: { tried?: string[] } }).detail?.tried) ?? [];
    }
    expect(steps).not.toContain("open_leak");
  }, 120_000);
});

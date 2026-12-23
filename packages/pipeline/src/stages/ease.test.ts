import { describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";
import { decompile } from "../compile/decompile";

const HARD = "summit";
let passAt = 0;
vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      const ri = spec.regions.findIndex((r) => r.id === HARD);
      const won = ri < 0 || spec.regions[ri]!.difficulty <= passAt;
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "softlock", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [], ...(won ? {} : { stuck: { area: HARD, x: 10, y: 10, objective: "climb", note: "no jump route" } }) } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "playtest.unreachable", severity: "error", path: `regions[${ri}]`, message: `the bot cannot get through region ${HARD}`, fixed: false });
      report.ok = won;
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
  prompt: "", gameId: "ease", seed: fixture.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
} as Run);
const sections = (): Sections => JSON.parse(JSON.stringify({ brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }));

describe("ease rung", () => {
  it("builds the stuck place two tiers gentler and keeps every place and challenge beat", async () => {
    const r0 = run();
    const authored = (await import("../compile/compile")).compile({ seed: fixture.meta.seed, axes: d.axes, ...sections() } as never).spec;
    const tier = authored.regions.find((r) => r.id === HARD)!.difficulty;
    passAt = tier - 2;
    const out = await verifyAndRepair(r0, sections());
    expect(out.ladder.steps.filter((s) => s === "ease")).toHaveLength(2);
    expect(out.spec.regions.map((r) => r.id)).toEqual(authored.regions.map((r) => r.id));
    expect(out.spec.regions.find((r) => r.id === HARD)!.difficulty).toBe(tier - 2);
    expect(out.ladder.steps).not.toContain("bare");
    expect(out.ladder.steps.some((x) => x.startsWith("spine") || x === "single")).toBe(false);
    expect(out.ladder.steps.slice(-2)).toEqual(["ease", "ease"]);
    const summit = out.spec.regions.find((r) => r.id === HARD)!.beats.map((b) => b.beat);
    expect(summit).toContain("boss");
    expect(out.changes.some((c) => /was made simpler to make the game playable: it is easier to get through\./.test(c))).toBe(true);
  }, 120_000);
});

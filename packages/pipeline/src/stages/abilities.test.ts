/**
 * An abilities game keeps its ability gates through the repair ladder (#243, Tide Knight). The reduced
 * fixture is the shipped game with its gates put back (testdata/tide-knight.authored.json). A fake verifier
 * decides what passes; the real ladder (`verifyAndRepair`) runs.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { Deadline, type Clock } from "../util/clock";
import { decompile } from "../compile/decompile";
import { regionFix } from "./fixes";
import { abilityGates, coreOf } from "./core";

/** What the fake verifier lets pass; set per test. */
let passes: (s: GameSpec) => boolean = () => true;
/** Where the fake bot gets stuck when it does not pass. */
let stuckIn = "tidewhistle_village";

vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      const won = passes(spec);
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "softlock", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [],
        ...(won ? {} : { stuck: { area: stuckIn, x: 5, y: 5, objective: "", note: "no progress" } }) } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "playtest.softlock", severity: "error", path: "", message: `Playtest made no progress in region ${stuckIn}`, fixed: false });
      report.ok = won;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair } = await import("./repair");

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("./testdata/tide-knight.authored.json", import.meta.url)), "utf8"));
const tide = (): GameSpec => JSON.parse(JSON.stringify(stored.spec));
const noModels = {
  json: async () => { throw new Error("no models"); }, vision: async () => { throw new Error("no models"); },
  moderate: async () => { throw new Error("no models"); }, image: async () => { throw new Error("no models"); }, routing: () => ({ notes: [] }),
} as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const run = (spec: GameSpec, axes: Run["axes"]): Run => ({
  host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
  prompt: "", gameId: "abilities-test", seed: spec.meta.seed, axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
} as Run);
const ladderOn = (spec: GameSpec, axes: Run["axes"]) => {
  const d = decompile(spec);
  return verifyAndRepair(run(spec, axes), { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables } as Sections);
};
const hubIsHub = (s: GameSpec) => s.regions.find((r) => r.id === "tidewhistle_village")?.layout === "side_hub";

describe("ability gates on the repair ladder (#243)", () => {
  it("(i) flattening a hub keeps its ability gates", () => {
    const s = tide();
    const out = regionFix(["tidewhistle_village"]).apply(s).spec;
    const hub = out.regions.find((r) => r.id === "tidewhistle_village")!;
    expect(hub.layout).toBe("side_linear");
    expect(hub.connections.filter((c) => c.gate?.kind === "ability").map((c) => c.gate!.ref).sort()).toEqual(["dash", "swim"]);
  });

  it("the core of the abilities game holds its ability gates", () => {
    expect(coreOf(tide(), stored.axes).abilities).toBe(true);
    expect(abilityGates(tide())).toBeGreaterThanOrEqual(3);
  });

  it("(ii) navigation failing in the hub: the ladder flattens it and the result keeps ability gates", async () => {
    passes = (s) => !hubIsHub(s);
    stuckIn = "tidewhistle_village";
    const r = await ladderOn(tide(), stored.axes);
    expect(r.ladder.fixes.some((f) => f.startsWith("simplify:tidewhistle_village"))).toBe(true);
    expect(abilityGates(r.spec)).toBeGreaterThan(0);
    expect(r.spec.regions.find((x) => x.id === "tidewhistle_village")!.connections.some((c) => c.gate?.kind === "ability" && c.gate.ref === "dash")).toBe(true);
  }, 120_000);

  it("(iii) when only a game with no ability gate passes, it ships last and the creator reads which ability opens nothing", async () => {
    passes = (s) => abilityGates(s) === 0;
    stuckIn = "tidewhistle_village";
    const r = await ladderOn(tide(), stored.axes);
    expect(abilityGates(r.spec)).toBe(0);
    expect(r.ladder.path).toBe("last_resort");
    expect(r.changes).toContain("The dash no longer opens any way: every place it led to is open from the start.");
    expect(r.changes).toContain("The swim no longer opens any way: every place it led to is open from the start.");
  }, 120_000);

  it("(iv) a game without ability gates goes through the ladder as before", async () => {
    const lantern = JSON.parse(JSON.stringify(FIXTURES.top_lanternfox)) as GameSpec;
    const axes = { ...decompile(lantern).axes };
    expect(coreOf(lantern, axes).abilities).toBeUndefined();
    // Passes once the cellars lose their key door and puzzle (the narrow open on the stuck region).
    passes = (s) => !s.regions.find((x) => x.id === "mill_cellars")!.beats.some((b) => b.beat === "key_door" || b.beat === "puzzle");
    stuckIn = "mill_cellars";
    const r = await ladderOn(lantern, axes);
    expect(r.ladder.steps).toEqual(STEPS_BEFORE.steps);
    expect(r.ladder.fixes.map((f) => f.split(":")[0])).toEqual(STEPS_BEFORE.fixes);
  }, 120_000);
});

/** The ladder's steps and fixes for (iv), recorded by running the same test on the code before #243 (80ef67d9). */
const STEPS_BEFORE = { steps: ["trim", "open_here"], fixes: ["seed+1", "simplify", "seed+2", "seed+3", "trim", "open_here"] };

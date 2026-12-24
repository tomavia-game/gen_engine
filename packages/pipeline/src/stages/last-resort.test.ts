import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type VerifyOptions, type VerifyReport } from "@gen/spec";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { PipelineError } from "../errors";
import { Deadline, type Clock } from "../util/clock";
import { decompile } from "../compile/decompile";
import { abilityGates, coreLost, coreOf, keyGates, puzzleRegions } from "./core";
import { openAbilitiesFix, whereItFailed } from "./fixes";

let passes: (s: GameSpec) => boolean = () => true;
const played: GameSpec[] = [];

vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      played.push(spec);
      const won = passes(spec);
      const at = spec.regions.findIndex((r) => r.id === "med_lab");
      const area = spec.regions[Math.max(0, at)]!.id;
      const stage = spec.quests.find((q) => q.main)!.stages.length;
      report.playtests.push({ seed: spec.meta.seed, skill: "mid", outcome: won ? "won" : "softlock", seconds: 60, deaths: 0, kills: 0, damageTaken: 0, questsDone: [], regionsVisited: [],
        ...(won ? {} : { stuck: { area, x: 5, y: 5, objective: "", note: "no progress" } }) } as unknown as VerifyReport["playtests"][number]);
      if (!won) report.issues.push({ code: "playtest.unreachable", severity: "error", path: `regions[${Math.max(0, at)}]`, message: `Playtest (seed 1): from region ${area} at x 5, y 5 the bot cannot reach the next goal of "main stage ${stage}: Defeat the Bloom: defeat 1 bloom": no way.`, fixed: false });
      report.ok = won;
    }
    return { spec, report };
  },
}));

const { verifyAndRepair } = await import("./repair");

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/data/derelict-nine/repro/specs/cards-s1.json", import.meta.url)), "utf8"));
const station = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(stored.spec)));
const refuse = async () => { throw new Error("no models"); };
const noModels = { json: refuse, vision: refuse, moderate: refuse, image: refuse, routing: () => ({ notes: [] }) } as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const ladderOn = (spec: GameSpec) => {
  const d = decompile(spec);
  played.length = 0;
  const run = {
    host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
    prompt: "", gameId: "last-resort-test", seed: spec.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
  } as Run;
  return verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables } as Sections);
};

describe("a game that promises locked doors and new moves (#310)", () => {
  it("has both promises in its core", () => {
    const core = coreOf(station(), decompile(station()).axes);
    expect([core.locks, core.abilities]).toEqual([true, true]);
  });

  it("gets the last resort: the ability gates open, a key door stays, and the creator reads what opened", async () => {
    passes = (s) => abilityGates(s) === 0;
    const r = await ladderOn(station());
    expect(r.ladder.path).toBe("last_resort");
    expect(r.ladder.steps.at(-1)).toBe("open_abilities");
    expect(abilityGates(r.spec)).toBe(0);
    expect(keyGates(r.spec)).toBeGreaterThan(0);
    expect(r.changes).toContain("The wall jump no longer opens any way: every place it led to is open from the start.");
    expect(played.every((s) => keyGates(s) > 0)).toBe(true);
  }, 120_000);

  it("never ships without both: when only that would pass, the job fails and names the place and the step", async () => {
    passes = (s) => abilityGates(s) === 0 && keyGates(s) === 0;
    const e = await ladderOn(station()).then(() => null, (x: unknown) => x) as PipelineError;
    expect(e).toBeInstanceOf(PipelineError);
    expect(e.detail?.code).toBe("structure.core_lost");
    expect(played.some((s) => abilityGates(s) === 0 && keyGates(s) > 0)).toBe(true);
    expect(e.message).toBe('We could not make Med Lab playable: the test player got stuck there on the step "Defeat the Bloom", so we stopped instead of giving you a single Reactor Core. Try again, or ask for a shorter or easier game.');
  }, 120_000);

  it("keeps the locks away from the places that failed, and one lock when every lock touches them", () => {
    const core = coreOf(station(), decompile(station()).axes);
    const refs = (s: GameSpec) => [...new Set([...s.regions.flatMap((r) => r.connections), ...s.objects].flatMap((x) => (x.gate?.kind === "key" ? [x.gate.ref] : [])))].sort();
    expect(refs(openAbilitiesFix([], core).apply(station()).spec)).toEqual(["blue_card", "red_card"]);
    expect(refs(openAbilitiesFix(["docking_ring"], core).apply(station()).spec)).toEqual(["red_card"]);
    expect(refs(openAbilitiesFix(["med_lab"], core).apply(station()).spec)).toHaveLength(1);
    expect(coreLost(core, openAbilitiesFix(["med_lab"], core).apply(station()).spec)).toEqual(["no way needs an ability any more"]);
  });

  it("keeps the puzzles too when the game promised them, away from the places that failed (#296)", async () => {
    const s = station();
    s.brief.checklist.push({ id: "c_puzzles", text: "Power puzzles on the decks.", check: "manual", ref: "", n: 0 });
    for (const r of s.regions) if (["hydro_bay", "med_lab"].includes(r.id)) r.beats.splice(1, 0, { beat: "puzzle", ref: "" });
    passes = (x) => abilityGates(x) === 0;
    const r = await ladderOn(s);
    expect(r.ladder.path).toBe("last_resort");
    expect(keyGates(r.spec)).toBeGreaterThan(0);
    expect(puzzleRegions(r.spec)).toEqual(["hydro_bay"]);
  }, 120_000);

  it("says nothing about a place when the report names none", () => {
    expect(whereItFailed(station(), [{ code: "playtest.softlock", severity: "error", path: "", message: "no progress", fixed: false }])).toBeNull();
    expect(whereItFailed(station(), [{ code: "world.build_failed", severity: "error", path: "regions[0]", message: "", fixed: false }])).toBeNull();
  });
});

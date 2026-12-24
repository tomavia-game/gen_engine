import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type VerifyOptions, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Run, Sections } from "./context";
import type { Models } from "../providers/types";
import { CostMeter } from "../providers/cost";
import { PipelineError } from "../errors";
import { Deadline, type Clock } from "../util/clock";
import { decompile } from "../compile/decompile";
import { coreLost, coreOf, puzzleRegions } from "./core";
import { bareRegionsFix, openFix, puzzleKindFix, spineFix } from "./fixes";
import { puzzlePromised } from "./promises";

let passes: (s: GameSpec) => boolean = () => true;
let stuckIn = "hall_of_writing";
const played: GameSpec[] = [];

vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    const report = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } as unknown as VerifyReport;
    if (!options.staticOnly) {
      played.push(spec);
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

const stored = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/data/pharaoh-tiles/bundle.json", import.meta.url)), "utf8"));
const axes = { genre: "stealth_puzzle", progression: "collection", structure: "stages" };
const written = (): GameSpec => {
  const s = JSON.parse(JSON.stringify(stored.spec)) as GameSpec;
  for (const r of s.regions) r.beats.splice(r.beats.findIndex((b) => b.beat === "exit"), 0, { beat: "puzzle", ref: "" });
  const way = s.regions.find((r) => r.id === "dark_tombs")!.connections.find((c) => c.to === "hall_of_the_sun")!;
  way.gate = { kind: "items", ref: "golden_scarab", n: 6 };
  return parseSpec(s);
};
const puzzles = (s: GameSpec, id: string) => s.regions.find((r) => r.id === id)!.beats.filter((b) => b.beat === "puzzle").length;
const layout = (s: GameSpec, id: string) => s.regions.find((r) => r.id === id)!.layout;

const refuse = async () => { throw new Error("no models"); };
const noModels = { json: refuse, vision: refuse, moderate: refuse, image: refuse, routing: () => ({ notes: [] }) } as unknown as Models;
const clock: Clock = { now: () => 0, sleep: async () => {} };
const ladderOn = (spec: GameSpec) => {
  const d = decompile(spec);
  played.length = 0;
  const run = {
    host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 170_000),
    prompt: "", gameId: "puzzles-test", seed: spec.meta.seed, axes: { ...d.axes, ...axes }, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {},
  } as Run;
  return verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables } as Sections);
};

describe("a puzzle game keeps its puzzles (#296)", () => {
  it("holds the puzzles in its core, and opening every way loses it", () => {
    const core = coreOf(written(), axes);
    expect(core.puzzles).toEqual(["hall_of_writing", "dark_tombs", "hall_of_the_sun"]);
    expect(coreLost(core, written())).toEqual([]);
    expect(coreLost(core, openFix.apply(written()).spec)).toContain("no puzzle is left to solve");
  });

  it("counts what the world builds as a puzzle: not the sign an overworld gets, but a switch a way waits for", () => {
    const s = written();
    for (const r of s.regions) if (r.id !== "sand_gate") r.beats = r.beats.filter((b) => b.beat !== "puzzle");
    expect(puzzles(s, "sand_gate")).toBe(1);
    expect(puzzleRegions(s)).toEqual([]);
    s.objects.find((o) => o.id === "glyph_door")!.gate = { kind: "flag", ref: "water_glyph_right", n: 1 };
    expect(puzzleRegions(s)).toEqual(["hall_of_writing"]);
  });

  it("reads the promise from the genre or from a checklist line, in any genre", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    expect(puzzlePromised(s)).toBe(false);
    expect(coreOf(s, { genre: "top_down_adventure" }).puzzles).toBeUndefined();
    const line = (text: string) => ({ ...s, brief: { ...s.brief, checklist: [...s.brief.checklist, { id: "c_p", text, check: "manual", ref: "", n: 0 }] } }) as GameSpec;
    for (const t of ["Push bookcases onto floor plates to open doors.", "Push-block puzzles in each hall.", "Each room is a puzzle."]) expect(puzzlePromised(line(t)), t).toBe(true);
    for (const t of ["No fighting and no puzzles.", "The shop sells Heart Plates.", "Push the boss back."]) expect(puzzlePromised(line(t)), t).toBe(false);
    expect(coreOf(line("Each room is a puzzle."), { genre: "top_down_adventure" }).puzzles?.length).toBeGreaterThan(0);
  });

  it("a check that fails in one place builds that place's puzzles another way first, and touches nothing else", async () => {
    stuckIn = "hall_of_writing";
    passes = (s) => layout(s, "hall_of_writing") === "top_chambers";
    const r = await ladderOn(written());
    expect(r.ladder.steps.at(-1)).toBe("puzzle_kind");
    expect(["hall_of_writing", "dark_tombs", "hall_of_the_sun"].map((id) => puzzles(r.spec, id))).toEqual([1, 1, 1]);
    expect(layout(r.spec, "dark_tombs")).toBe("top_dungeon");
  }, 120_000);

  it("a puzzle made of the game's own switch gives way to one the level builds", () => {
    const s = written();
    for (const r of s.regions) r.beats = r.beats.filter((b) => b.beat !== "puzzle");
    s.objects.find((o) => o.id === "glyph_door")!.gate = { kind: "flag", ref: "water_glyph_right", n: 1 };
    const out = puzzleKindFix(() => ["hall_of_writing"]).apply(s);
    expect(out.spec.objects.find((o) => o.id === "glyph_door")!.gate).toBeUndefined();
    expect(puzzles(out.spec, "hall_of_writing")).toBe(1);
    expect(puzzleRegions(out.spec)).toEqual(["hall_of_writing"]);
    expect(puzzleKindFix(() => ["dark_tombs"]).apply(s).changes).toEqual([]);
  });

  it("then cuts the puzzle there only: the other places keep their puzzles and their gates", async () => {
    stuckIn = "hall_of_writing";
    passes = (s) => puzzles(s, "hall_of_writing") === 0;
    const r = await ladderOn(written());
    expect(r.ladder.steps.slice(-2)).toEqual(["puzzle_kind", "open_here"]);
    expect(["hall_of_writing", "dark_tombs", "hall_of_the_sun"].map((id) => puzzles(r.spec, id))).toEqual([0, 1, 1]);
    expect(r.spec.regions.find((x) => x.id === "dark_tombs")!.connections.find((c) => c.to === "hall_of_the_sun")!.gate?.kind).toBe("items");
    expect(r.changes.some((c) => c.startsWith('"Hall of Writing" was made simpler') && c.includes("its puzzle"))).toBe(true);
    expect(r.changes.some((c) => c.includes('"Dark Tombs"') && c.includes("puzzle"))).toBe(false);
  }, 120_000);

  it("fails instead of shipping when only a game without puzzles would pass", async () => {
    stuckIn = "hall_of_writing";
    passes = (s) => puzzleRegions(s).length === 0;
    const e = await ladderOn(written()).then(() => null, (x: unknown) => x) as PipelineError;
    expect(e).toBeInstanceOf(PipelineError);
    expect(e.detail?.code).toBe("structure.core_lost");
    expect(e.message).toMatch(/^We could not make Hall of Writing playable: the test player got stuck there, so we stopped instead of giving you a game without puzzles\./);
    expect(played.every((s) => puzzleRegions(s).length > 0)).toBe(true);
  }, 120_000);

  it("the last steps keep one puzzle in each place that still has one", () => {
    const core = coreOf(written(), axes);
    const spine = spineFix(false, core).apply(written()).spec;
    expect(coreLost(core, spine)).not.toContain("no puzzle is left to solve");
    expect(puzzles(spine, "hall_of_the_sun")).toBe(1);
    const bare = bareRegionsFix(written().regions.map((r) => r.id), core).apply(written()).spec;
    expect(puzzleRegions(bare)).toEqual(core.puzzles);
  });
});

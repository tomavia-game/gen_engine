import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { REPO } from "../../store";
import { SLOW_OPEN_CHANGE } from "@gen/pipeline/stages/pace-plan";
import { callStats, changesOf, collect, complexity, cutKind, degradedStages, firstRunErrors, pathName } from "./collect";
import { measure } from "./measure";
import { rawFromSmoke, type GameRaw, type RawLadder } from "./raw";

const ladder = (over: Partial<RawLadder> = {}): RawLadder => ({ path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: ["first: 10s, playtests won, pass"], steps: [], cut: [], authoredRegions: 3, ...over });
const repair = (L: RawLadder, over: Partial<NonNullable<GameRaw["repair"]>> = {}) => ({ rounds: 0, degraded: [], compileRepairs: [], ladder: L, ...over });
const spec = FIXTURES.top_lanternfox!;

const okRaw = (over: Partial<GameRaw> = {}): GameRaw => ({
  prompt: "p", seed: 1234, ok: true, seconds: 120.5, usd: 0.42, pipelineSeconds: 110,
  repair: repair(ladder()), verify: { ok: true, playtests: 2, errors: [], warns: ["text.wordy x"], checklist: [{ id: "a", pass: true }, { id: "b", pass: false }] },
  issues: [{ code: "text.wordy", severity: "warn" }, { code: "degraded", severity: "warn", fixed: true }],
  notes: [], text: { issuesBefore: ["a", "b"], issuesAfter: [], comprehension: [{ label: "first", pass: true }] },
  spec, bundleSlots: { "enemy:a": { asset: "x", alts: ["y", "z"] }, "npc:b": { asset: "x" }, "prop:c": { asset: "w", url: "https://gen/w.png" } },
  calls: [], meterNotes: [],
  ...over,
});

describe("path names", () => {
  it("maps every ladder path and the steps that decide spine and sure path", () => {
    const p = (path: string, steps: string[] = [], ok = true) => pathName({ ok, repair: repair(ladder({ path, steps })) });
    expect(p("first")).toBe("first time");
    expect(p("code")).toBe("code repairs");
    expect(p("model")).toBe("model repair");
    expect(p("simplified", ["trim", "open"])).toBe("simplified");
    expect(p("simplified", ["seed", "sure"])).toBe("sure path");
    expect(p("last_resort", ["trim", "spine"])).toBe("spine");
    expect(p("last_resort", ["spine", "single"])).toBe("sure path");
    expect(p("unplayed")).toBe("static only");
    expect(p("first", [], false)).toBe("failed");
    expect(pathName({ ok: true })).toBe("failed");
  });
});

describe("parsers", () => {
  it("reads the error codes the first full run listed", () => {
    expect(firstRunErrors(ladder({ runs: ["first: 14.2s, playtests won/softlock, fail: playtest.open_mission_stuck Mission \"A | B\" stuck | playtest.open_ladder x", "seed: 1s, pass"] }))).toEqual(["playtest.open_mission_stuck", "playtest.open_ladder"]);
    expect(firstRunErrors(ladder())).toEqual([]);
    expect(firstRunErrors(undefined)).toEqual([]);
  });

  it("tallies cuts by kind, without ids and numbers", () => {
    expect(cutKind("the way from flintback_hills to rustroot_caves is open (no tool gate pick)")).toBe("the way from <id> to <id> is open (no tool gate pick)");
    expect(cutKind("quest q1: asked for 12 ore, the game gives 4; lowered")).toBe("quest q1: asked for N ore, the game gives N; lowered");
  });

  it("finds stages that fell back in the pipeline's notes", () => {
    expect(degradedStages([
      "narrative stage failed; code defaults used", "open-world sandbox part failed; code defaults used", "skeleton world part failed; built from the brief and code defaults",
      "brief: written by the fallback model after the first call failed", "missions of act 2 failed; the story continues without them", "asset matching model failed; offline search picks used",
      "comprehension: first pass", "visual check skipped: no screenshots",
    ])).toEqual(["narrative", "open sandbox", "skeleton world", "brief by fallback model", "missions of act 2", "asset matching"]);
  });

  it("counts slips, retries, failures and cut-off replies", () => {
    const c = callStats(
      [
        { label: "brief", model: "m", kind: "text", ok: true, seconds: 1, tokensIn: 1, tokensOut: 100, usd: 0 },
        { label: "tables", model: "m", kind: "text", ok: false, seconds: 1, tokensIn: 1, tokensOut: 0, usd: 0, note: "Unexpected token in JSON" },
        { label: "tables", model: "m", kind: "text", ok: true, seconds: 1, tokensIn: 1, tokensOut: 50, usd: 0, stop: "max_tokens" },
        { label: "rules", model: "m", kind: "text", ok: false, seconds: 1, tokensIn: 1, tokensOut: 0, usd: 0, note: "HTTP 500: overloaded" },
        { label: "narrative", model: "m", kind: "text", ok: true, seconds: 1, tokensIn: 1, tokensOut: 10, usd: 0, stop: "incomplete", instructed: true },
      ],
      ['subq:x: narrative reply did not match the "narrative" schema (1 problems: a); asked again with them listed', 'strict schema "skeleton" rejected by openai:y at every level; instructed JSON used', "comprehension: pass"],
    );
    expect(c).toEqual({ calls: 5, failedCalls: 2, schemaSlips: 3, retries: 2, truncatedCalls: 2, tokensOut: 160 });
  });

  it("sums the complexity parts as documented", () => {
    expect(complexity({ distinctAssets: 100, distinctDecorSlots: 30, entityKinds: 12, decorPer1000Tiles: 27.6 })).toBe(170);
  });
});

describe("collect", () => {
  it("measures a game that shipped first time", () => {
    const out = collect(okRaw(), { before: { errors: 1, warns: 2, codes: ["text.wordy", "text.wordy", "ref.missing"], basis: "authored" }, world: { tiles: 2000, decor: 50, decorSlots: 7 }, slotsNeeded: ["enemy:a", "npc:b", "prop:c", "prop:d"] });
    expect(out.ok).toBe(true);
    expect(out.flags).toMatchObject({ path: "first time", beforeBasis: "authored", view: "top" });
    expect(out.metrics).toMatchObject({
      shipped: 1, gameUsd: 0.42, gameSeconds: 120.5, pipelineSeconds: 110, passedFirstTime: 1, fullRuns: 1, ladderSteps: 0,
      errorsBefore: 1, warnsBefore: 2, firstRunErrors: 0, errorsShipped: 0, warnsShipped: 1, issuesShipped: 1, cuts: 0, regionsAuthored: 3, regionsKept: spec.regions.length,
      textIssuesBefore: 2, textIssuesAfter: 0, comprehensionPassed: 1, slotsResolved: 3, slotsGenerated: 1, slotsMissing: 1, distinctAssets: 4,
      decorCount: 50, decorPer1000Tiles: 25, distinctDecorSlots: 7, checklistPassed: 0.5,
    });
    const kinds = spec.enemies.length + spec.npcs.length + spec.bosses.length + new Set(spec.objects.map((o) => o.type)).size;
    expect(out.metrics.entityKinds).toBe(kinds);
    expect(out.metrics.worldComplexity).toBe(4 + 7 + kinds + 25);
    expect(out.tallies?.issues).toEqual({ "text.wordy": 2, "ref.missing": 1 });
    expect(out.excerpt).toMatch(/path first time/);
  });

  it("reports a failed game with its costs and bugs, and no art or world numbers", () => {
    const L = ladder({ path: "failed", fullRuns: 6, steps: ["trim", "open", "spine"], cut: ["the side quest q2 was cut"], runs: ["first: 9s, playtests softlock, fail: playtest.softlock stuck"], codes: ["playtest.softlock"] });
    const raw: GameRaw = {
      prompt: "p", seed: 1234, ok: false, error: "PipelineError: We couldn't make that game playable this time.", seconds: 300, usd: 0.9,
      failure: { ladder: L, issues: ["playtest.softlock regions[0]: stuck", "boss.unwinnable bosses[0]: lost"] }, notes: ["tables stage failed; code defaults used"],
      spec, calls: [{ label: "brief", model: "m", kind: "text", ok: false, seconds: 1, tokensIn: 0, tokensOut: 0, usd: 0, note: "timeout" }], meterNotes: [],
    };
    const out = collect(raw, { before: { errors: 0, warns: 1, codes: ["flag.unused"], basis: "authored" } });
    expect(out.ok).toBe(false);
    expect(out.error).toMatch(/^PipelineError/);
    expect(out.flags?.path).toBe("failed");
    expect(out.metrics).toMatchObject({ shipped: 0, gameUsd: 0.9, gameSeconds: 300, fullRuns: 6, ladderSteps: 3, errorsBefore: 1, firstRunErrors: 1, cuts: 1, failedCalls: 1, degradedStages: 1 });
    for (const k of ["slotsResolved", "distinctAssets", "worldComplexity", "regionsKept", "errorsShipped", "issuesShipped", "pipelineSeconds", "changesTold"]) expect(out.metrics[k]).toBeUndefined();
    expect(out.tallies?.issues).toEqual({ "flag.unused": 1, "playtest.softlock": 1, "boss.unwinnable": 1 });
    expect(out.tallies?.degraded).toEqual({ tables: 1 });
  });

  it("counts the change lines the creator is told, from the output's list when the record keeps it", () => {
    const told = ["A place was cut to make the game playable: Pearfold.", "The game is shorter than asked: about 5 minutes for a first play, against the 14 minutes you chose."];
    const out = collect(okRaw({ changes: told, notes: ["changed: something the notes say"] }), {});
    expect(out.metrics.changesTold).toBe(2);
    // The excerpt is as before (from the notes); the run file carries the count, not the lines.
    expect(out.tallies?.changes).toBeUndefined();
    expect(collect(okRaw({ changes: [] }), {}).metrics.changesTold).toBe(0);
  });

  it("reads the change lines from the notes of a record that did not keep them", () => {
    const notes = ["open world (city) requested but the text model ran at 20 output tokens a second, so ...; made a regional top-view adventure", "simplified to make it playable: side quests cut: q2", "changed: A quest was cut to make the game playable: \"Q2\".", "changed: The game is shorter than asked.", "text: 2 names of removed things"];
    expect(changesOf({ notes })).toEqual([SLOW_OPEN_CHANGE, 'A quest was cut to make the game playable: "Q2".', "The game is shorter than asked."]);
    expect(collect(okRaw({ notes }), {}).metrics.changesTold).toBe(3);
    expect(collect(okRaw({ notes: [] }), {}).metrics.changesTold).toBe(0);
    expect(changesOf({})).toEqual([]);
  });

  it("reports no change count for a game that did not ship", () => {
    const raw: GameRaw = { prompt: "p", seed: 1, ok: false, error: "PipelineError: x", seconds: 3, usd: 0.1, notes: ["changed: A place was cut to make the game playable: X."], changes: ["A place was cut."], calls: [], meterNotes: [] };
    expect(collect(raw, {}).metrics.changesTold).toBeUndefined();
  });

  it("reports a refused prompt without crashing", () => {
    const out = collect({ prompt: "p", seed: 1, ok: false, error: "refused: no", seconds: 3, usd: 0.001, calls: [], meterNotes: [] }, {});
    expect(out).toMatchObject({ ok: false, usd: 0.001, error: "refused: no", flags: { path: "failed" } });
    expect(out.metrics.errorsBefore).toBeUndefined();
  });

  it("measures a stored smoke result (an open city that passed first time)", async () => {
    const file = path.join(REPO, "packages/pipeline/smoke-results/flesh-f/make_gta.json");
    const raw = rawFromSmoke(JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>);
    const m = await measure(raw, {});
    expect(m.before?.basis).toBe("after model repair");
    expect(m.authored?.regions).toBe(5);
    const out = collect(raw, m);
    expect(out.ok).toBe(true);
    expect(out.flags).toMatchObject({ path: "first time", family: "city", genre: "city_sandbox" });
    expect(out.metrics).toMatchObject({ shipped: 1, passedFirstTime: 1, fullRuns: 1, repairRounds: 1, regionsAuthored: 5, regionsKept: 5, textIssuesBefore: 3, textIssuesAfter: 1, slotsResolved: 211, slotsGenerated: 0 });
    expect(out.metrics.storyMissionsKept).toBeGreaterThan(5);
    expect(out.metrics.calls).toBeGreaterThan(10);
    expect(out.metrics.decorCount).toBeGreaterThan(0);
    // A smoke result keeps no bundle slots: no distinct assets, so no complexity score.
    expect(out.metrics.worldComplexity).toBeUndefined();
  });
});

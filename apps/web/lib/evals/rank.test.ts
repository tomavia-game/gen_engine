import { describe, expect, it } from "vitest";
import type { EvalIndex, IndexEntry, MetricDef, Stat, SuiteInfo } from "@gen/evals/record";
import { barMax, bestPerColumn, coverage, latestRuns, leaderboards, lineupsWith, overview, rankOf, rankRows, reportedMetrics } from "./rank";

const st = (mean: number, n = 4): Stat => ({ mean, min: mean, max: mean, n });
const metric = (id: string, better: MetricDef["better"], extra: Partial<MetricDef> = {}): MetricDef => ({ id, label: id, about: "", unit: "count", better, kind: "measured", ...extra });

const suite: SuiteInfo = {
  id: "vector", title: "Vector", about: "", subjectKind: "text", items: [{ id: "a", label: "A" }],
  metrics: [metric("usd", "lower", { unit: "usd", category: "cost" }), metric("valid", "higher", { unit: "share", category: "validity" }), metric("bytes", "none"), metric("judged.fit", "higher", { kind: "judged", unit: "score", category: "judged" }), metric("never", "higher")],
  limits: [],
};
const games: SuiteInfo = { ...suite, id: "games", subjectKind: "lineup", metrics: [metric("issues", "lower", { category: "bugs" })] };

function entry(subject: string, summary: Record<string, Stat>, extra: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: `vector--${subject}`, file: `runs/vector/${subject}.json`, suite: "vector",
    subject: { kind: "text", id: subject, label: subject.toUpperCase(), provider: "openai", models: { model: subject } },
    date: "2026-12-14T00:00:00.000Z", commit: "abcdef1", runner: "dry", reps: 2, items: 2, okItems: 2, spendUsd: 0.1, latest: true, summary, ...extra,
  };
}

const index: EvalIndex = {
  schema: 1, suites: [suite, games], totalSpendUsd: 0.4,
  runs: [
    entry("a", { usd: st(0.2), valid: st(0.5), bytes: st(900), "judged.fit": st(3.5, 8) }),
    entry("b", { usd: st(0.1), valid: st(1), bytes: st(400) }, { usdEstimated: true }),
    entry("c", { usd: st(0.1), valid: st(0.75) }),
    entry("b", { usd: st(0.01), valid: st(0) }, { id: "old-b", latest: false, date: "2026-12-01T00:00:00.000Z" }),
  ],
};

describe("rankRows", () => {
  it("ranks in the metric's direction and shares a rank on a tie", () => {
    const rows = rankRows([{ item: "a", stat: st(3) }, { item: "b", stat: st(1) }, { item: "c", stat: st(1) }, { item: "d", stat: undefined }], "lower");
    expect(rows.map((r) => [r.item, r.rank])).toEqual([["b", 1], ["c", 1], ["a", 3]]);
    expect(rankRows([{ item: "a", stat: st(3) }, { item: "b", stat: st(5) }], "higher").map((r) => r.item)).toEqual(["b", "a"]);
  });

  it("lists an unranked metric from high to low with no rank", () => {
    const rows = rankRows([{ item: "a", stat: st(1) }, { item: "b", stat: st(2) }], "none");
    expect(rows.map((r) => [r.item, r.rank])).toEqual([["b", null], ["a", null]]);
  });
});

describe("leaderboards", () => {
  it("has every category in order, built from latest runs only, and keeps empty categories", () => {
    const boards = leaderboards(index);
    expect(boards.map((b) => b.category)).toEqual(["cost", "complexity", "speed_generation", "speed_combination", "bugs", "validity", "judged"]);
    const cost = boards[0]!;
    expect(cost.blocks).toHaveLength(1);
    expect(cost.blocks[0]!.rows.map((r) => [r.item.subject.id, r.rank])).toEqual([["b", 1], ["c", 1], ["a", 3]]);
    expect(boards.find((b) => b.category === "complexity")!.blocks).toEqual([]);
    // games declares a bugs metric but has no runs: the block stays, with no rows.
    const bugs = boards.find((b) => b.category === "bugs")!;
    expect(bugs.blocks).toHaveLength(1);
    expect(bugs.blocks[0]!.rows).toEqual([]);
    const judged = boards.find((b) => b.category === "judged")!.blocks[0]!;
    expect(judged.rows.map((r) => r.item.subject.id)).toEqual(["a"]);
    expect(judged.max).toBe(5);
  });
});

describe("tables", () => {
  it("shows only metrics a latest run reports and highlights the best, all of them on a tie", () => {
    const latest = latestRuns(index, "vector");
    expect(latest).toHaveLength(3);
    expect(reportedMetrics(suite, latest).map((m) => m.id)).toEqual(["usd", "valid", "bytes", "judged.fit"]);
    const best = bestPerColumn(suite.metrics, latest);
    expect([...best.get("usd")!]).toEqual(["b", "c"]);
    expect([...best.get("valid")!]).toEqual(["b"]);
    expect(best.has("bytes")).toBe(false);
    // A single row is not "best" of anything.
    expect(best.has("judged.fit")).toBe(false);
  });

  it("says where a subject places", () => {
    const latest = latestRuns(index, "vector");
    expect(rankOf(latest, suite.metrics[1]!, "c")).toEqual({ rank: 2, of: 3 });
    expect(rankOf(latest, suite.metrics[2]!, "c")).toBeNull();
    expect(rankOf(latest, suite.metrics[1]!, "zz")).toBeNull();
  });

  it("scales bars to the unit", () => {
    expect(barMax(metric("s", "higher", { unit: "share" }), [0.2])).toBe(1);
    expect(barMax(metric("j", "higher", { unit: "score", kind: "judged" }), [3])).toBe(5);
    expect(barMax(metric("c", "higher"), [3, 9])).toBe(9);
    expect(barMax(metric("c", "higher"), [])).toBe(1);
  });
});

describe("coverage and line-ups", () => {
  it("lists expected subjects with no run and those with only a partial run", () => {
    const idx: EvalIndex = { ...index, runs: [...index.runs, entry("d", {}, { latest: false, id: "d-partial" })] };
    const expected = ["a", "b", "c", "d", "e"].map((id) => ({ id, label: id, kind: "text" as const, provider: "openai", models: { model: id } }));
    const cov = coverage(idx, [...expected, { id: "img", label: "img", kind: "image", provider: "openai", models: {} }]);
    const vector = cov.find((c) => c.suite.id === "vector")!;
    expect(vector.run.sort()).toEqual(["a", "b", "c"]);
    expect(vector.partial).toEqual(["d"]);
    expect(vector.missing.map((s) => s.id)).toEqual(["e"]);
    expect(cov.find((c) => c.suite.id === "games")!.missing).toEqual([]);
  });

  it("finds the line-ups a text model is part of", () => {
    const lineups = [
      { kind: "lineup", id: "l1", models: { small: "openai:gpt-6-luna", mid: "openai:gpt-6.2-sol", top: "openai:x" } },
      { kind: "lineup", id: "l2", models: { small: "anthropic:h", mid: "anthropic:s", top: "anthropic:o" } },
    ];
    expect(lineupsWith({ kind: "text", provider: "openai", models: { model: "gpt-6.2-sol" } }, lineups).map((l) => l.id)).toEqual(["l1"]);
    expect(lineupsWith({ kind: "image", provider: "openai", models: { model: "gpt-6.2-sol" } }, lineups)).toEqual([]);
  });

  it("summarises the index", () => {
    expect(overview(index)).toEqual({ runs: 4, latestRuns: 3, subjects: 3, newestDate: "2026-12-14T00:00:00.000Z", totalSpendUsd: 0.4, anyEstimated: true });
    expect(overview({ schema: 1, suites: [], runs: [], totalSpendUsd: 0 }).newestDate).toBeNull();
  });
});

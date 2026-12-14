import { describe, expect, it } from "vitest";
import type { EvalIndex, IndexEntry, MetricDef, Stat, SuiteInfo } from "@gen/evals/record";
import { barMax, bestPerColumn, CONTRACT_REASONS, contractReason, coverage, latestRuns, leaderboards, lineupsWith, overview, rankOf, rankOn, reportedMetrics, UNRANKED, unrankedRuns } from "./rank";

/** A stat with three repetitions and a narrow spread around the mean, so distinct means do not tie. */
const st = (mean: number, n = 4, reps = 3): Stat => ({ mean, min: mean, max: mean, n, reps, repMin: mean, repMax: mean });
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
    date: "2026-12-14T00:00:00.000Z", commit: "abcdef1", code: "tree", library: "lib", runner: "dry", reps: 2, items: 2, okItems: 2, spendUsd: 0.1, latest: true, summary, ...extra,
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

describe("leaderboards", () => {
  it("has every category in order, built from latest runs only, and keeps empty categories", () => {
    const boards = leaderboards(index);
    expect(boards.map((b) => b.category)).toEqual(["cost", "complexity", "speed_generation", "speed_combination", "bugs", "validity", "judged"]);
    const cost = boards[0]!;
    expect(cost.blocks).toHaveLength(1);
    // b's price is an estimate, so it is listed but not ranked on a dollar column; c then leads alone.
    expect(cost.blocks[0]!.ranked.map((r) => [r.entry.subject.id, r.rank, r.tied])).toEqual([["c", 1, false], ["a", 2, false]]);
    expect(cost.blocks[0]!.unranked.map((r) => [r.entry.subject.id, r.reason])).toEqual([["b", CONTRACT_REASONS.estimate]]);
    expect(boards.find((b) => b.category === "complexity")!.blocks).toEqual([]);
    // games declares a bugs metric but has no runs: the block stays, with no rows.
    const bugs = boards.find((b) => b.category === "bugs")!;
    expect(bugs.blocks).toHaveLength(1);
    expect(bugs.blocks[0]!.ranked).toEqual([]);
    expect(bugs.blocks[0]!.unranked).toEqual([]);
    const judged = boards.find((b) => b.category === "judged")!.blocks[0]!;
    // One judged run has nothing to be ranked against: listed with the reason, never "1st of 1".
    expect(judged.ranked).toEqual([]);
    expect(judged.unranked.map((r) => [r.entry.subject.id, r.reason])).toEqual([["a", "nothing to rank it against on the same items"]]);
    expect(judged.max).toBe(5);
  });
});

describe("tables", () => {
  it("shows only metrics a latest run reports and highlights the best, all of them on a tie", () => {
    const latest = latestRuns(index, "vector");
    expect(latest).toHaveLength(3);
    expect(reportedMetrics(suite, latest).map((m) => m.id)).toEqual(["usd", "valid", "bytes", "judged.fit"]);
    const best = bestPerColumn(suite.metrics, latest);
    // b's dollars are estimated: never the best on a dollar column.
    expect([...best.get("usd")!]).toEqual(["c"]);
    expect([...best.get("valid")!]).toEqual(["b"]);
    expect(best.has("bytes")).toBe(false);
    // A single row is not "best" of anything.
    expect(best.has("judged.fit")).toBe(false);
  });

  it("says where a subject places", () => {
    const latest = latestRuns(index, "vector");
    expect(rankOf(latest, suite.metrics[1]!, "c")).toEqual({ rank: 2, tied: false, of: 3 });
    expect(rankOf(latest, suite.metrics[2]!, "c")).toBeNull();
    expect(rankOf(latest, suite.metrics[2]!, "a")).toEqual({ reason: UNRANKED.direction });
    expect(rankOf(latest, suite.metrics[1]!, "zz")).toBeNull();
  });

  it("scales bars to the unit", () => {
    expect(barMax(metric("s", "higher", { unit: "share" }), [0.2])).toBe(1);
    expect(barMax(metric("j", "higher", { unit: "score", kind: "judged" }), [3])).toBe(5);
    expect(barMax(metric("c", "higher"), [3, 9])).toBe(9);
    expect(barMax(metric("c", "higher"), [])).toBe(1);
  });
});

describe("the ranking rule on the site", () => {
  const spread = (mean: number, lo: number, hi: number, reps = 3): Stat => ({ mean, min: lo, max: hi, n: reps * 2, reps, repMin: lo, repMax: hi });
  const idx: EvalIndex = {
    schema: 1, suites: [suite], totalSpendUsd: 0,
    runs: [
      entry("a", { valid: spread(0.9, 0.85, 0.95) }),
      entry("b", { valid: spread(0.8, 0.7, 0.86) }), // overlaps a: tie
      entry("c", { valid: spread(0.5, 0.45, 0.55) }),
      entry("few", { valid: spread(0.99, 0.99, 0.99, 2) }),
      entry("old", { valid: { mean: 1, min: 1, max: 1, n: 3 } }, { code: undefined, library: undefined, date: "2026-12-01T00:00:00.000Z" }),
      entry("art", { valid: spread(0.3, 0.3, 0.3) }, { library: "lib0" }),
      entry("wip", { valid: spread(0.7, 0.7, 0.7) }, { dirty: true }),
    ],
  };

  it("ranks with ties and lists the rest with plain reasons", () => {
    const block = leaderboards(idx).find((b) => b.category === "validity")!.blocks[0]!;
    expect(block.ranked.map((r) => [r.entry.subject.id, r.rank, r.tied])).toEqual([["a", 1, true], ["b", 1, true], ["c", 3, false]]);
    expect(block.unranked.map((r) => [r.entry.subject.id, r.reason])).toEqual([
      ["old", "run on older code"], ["few", "fewer than three repetitions"], ["wip", "run with uncommitted changes"], ["art", "run on a different art library"],
    ]);
    expect(rankOf(latestRuns(idx), suite.metrics[1]!, "b")).toEqual({ rank: 1, tied: true, of: 3 });
    expect(rankOf(latestRuns(idx), suite.metrics[1]!, "few")).toEqual({ reason: "fewer than three repetitions" });
    // Both rows tied at the top are best; an unranked row is never best, even with a higher mean.
    expect(bestPerColumn(suite.metrics, latestRuns(idx)).get("valid")).toEqual(new Set(["a", "b"]));
  });

  it("lists, for the method page, runs ranked on nothing and why", () => {
    const rows = unrankedRuns(idx, suite);
    expect(rows.map((r) => [r.entry.subject.id, r.reasons])).toEqual(expect.arrayContaining([["old", ["run on older code"]], ["few", ["fewer than three repetitions"]]]));
    expect(rows.some((r) => r.entry.subject.id === "a")).toBe(false);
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

describe("the contract's extra reasons", () => {
  const usd = metric("usd", "lower", { unit: "usd" });
  it("names why a run is kept off a metric", () => {
    const e = entry("a", { usd: { ...st(1), itemsKey: "k2" } });
    expect(contractReason(e, metric("x", "higher", { notRankedFor: ["a"], notRankedWhy: "it wrote these labels" }))).toBe("it wrote these labels");
    expect(contractReason(e, metric("x", "higher", { notRankedFor: ["a"] }))).toBe(CONTRACT_REASONS.fallback);
    expect(contractReason({ ...e, usdEstimated: true }, usd)).toBe(CONTRACT_REASONS.estimate);
    expect(contractReason(e, usd, "k1")).toBe(CONTRACT_REASONS.items);
    expect(contractReason(e, usd, "k2")).toBeUndefined();
    expect(contractReason(e, usd)).toBeUndefined();
  });

  it("ranks only runs on the newest run's item set, never a subject that wrote the labels, and keeps the others with the reason", () => {
    const m = metric("agree", "higher", { notRankedFor: ["d"], notRankedWhy: "it wrote these labels" });
    const rows = [
      entry("a", { agree: { ...st(0.9), itemsKey: "nine" } }, { date: "2026-12-14T02:00:00.000Z" }),
      entry("b", { agree: { ...st(0.8), itemsKey: "nine" } }),
      entry("c", { agree: { ...st(0.99), itemsKey: "fifteen" } }),
      entry("d", { agree: { ...st(0.95), itemsKey: "nine" } }),
    ];
    const r = rankOn(rows, m);
    expect(r.ranked.map((x) => [x.entry.subject.id, x.rank])).toEqual([["a", 1], ["b", 2]]);
    expect(r.unranked.map((x) => [x.entry.subject.id, x.reason])).toEqual([["c", CONTRACT_REASONS.items], ["d", "it wrote these labels"]]);
    expect(bestPerColumn([m], rows).get("agree")).toEqual(new Set(["a"]));
    expect(rankOf(rows, m, "d")).toEqual({ reason: "it wrote these labels" });
  });
});

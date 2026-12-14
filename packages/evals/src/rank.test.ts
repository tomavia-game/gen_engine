import { describe, expect, it } from "vitest";
import type { Stat } from "./record";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIN_REPS, placeOf, rankMetric, referenceOf, UNRANKED, type RankEntry, type RankMetric } from "./rank";

const st = (mean: number, repMin = mean, repMax = mean, reps = 3): Stat => ({ mean, min: repMin, max: repMax, n: reps * 4, reps, repMin, repMax });

let day = 10;
function run(id: string, stat: Stat | undefined, extra: Partial<RankEntry> = {}): RankEntry {
  return { id, date: `2026-12-${day++}T00:00:00.000Z`, latest: true, code: "tree1", library: "lib1", summary: stat ? { m: stat } : {}, ...extra };
}

const lower = { id: "m", better: "lower" as const };
const higher = { id: "m", better: "higher" as const };
const ids = <T extends { entry: RankEntry }>(rows: T[]) => rows.map((r) => r.entry.id);

describe("rankMetric", () => {
  it("ranks by mean in the metric's direction, with distinct spreads", () => {
    const r = rankMetric([run("a", st(3, 2.9, 3.1)), run("b", st(1, 0.9, 1.1)), run("c", st(2, 1.9, 2.1))], lower);
    expect(r.ranked.map((x) => [x.entry.id, x.rank, x.tied])).toEqual([["b", 1, false], ["c", 2, false], ["a", 3, false]]);
    expect(ids(rankMetric([run("a", st(3, 2.9, 3.1)), run("b", st(1, 0.9, 1.1))], higher).ranked)).toEqual(["a", "b"]);
  });

  it("ties neighbours whose spreads overlap, and chains ties down the list", () => {
    // a [0.8, 1.2], b [1.1, 1.5] overlap a; c [1.4, 1.9] overlaps b but not a; d [3, 3] overlaps nobody.
    const r = rankMetric([run("a", st(1, 0.8, 1.2)), run("b", st(1.3, 1.1, 1.5)), run("c", st(1.6, 1.4, 1.9)), run("d", st(3)), run("e", st(3.5, 3, 4))], lower);
    expect(r.ranked.map((x) => [x.entry.id, x.rank, x.tied])).toEqual([["a", 1, true], ["b", 1, true], ["c", 1, true], ["d", 4, true], ["e", 4, true]]);
    // Touching ends count as overlapping.
    expect(rankMetric([run("x", st(1, 1, 2)), run("y", st(3, 2, 4))], lower).ranked.map((x) => x.rank)).toEqual([1, 1]);
  });

  it("lists runs outside the ranking set with the reason, ranked rows above", () => {
    const entries = [
      run("old-code", st(0.1), { code: "tree0" }),
      run("other-lib", st(0.2), { library: "lib0" }),
      run("two-reps", st(0.3, 0.3, 0.3, 2)),
      run("pre-rule", { mean: 0.4, min: 0, max: 1, n: 9 }, { code: undefined, library: undefined }),
      run("good", st(0.9)),
      run("mate", st(0.95)),
      run("dirty", st(0.5), { code: "tree9", dirty: true }),
    ];
    const r = rankMetric(entries, lower);
    expect(r.reference).toEqual({ code: "tree1", library: "lib1", date: entries[5]!.date });
    expect(ids(r.ranked)).toEqual(["good", "mate"]);
    expect(r.unranked.map((x) => [x.entry.id, x.reason])).toEqual([
      ["old-code", UNRANKED.code],
      ["other-lib", UNRANKED.library],
      ["two-reps", UNRANKED.reps],
      ["pre-rule", UNRANKED.code],
      ["dirty", UNRANKED.dirty],
    ]);
  });

  it("takes the newest clean run as the reference, never a dirty one", () => {
    const entries = [run("a", st(1)), run("b", st(2), { code: "tree2" }), run("b2", st(2.5), { code: "tree2" }), run("c", st(3), { code: "tree3", dirty: true })];
    expect(referenceOf(entries)?.code).toBe("tree2");
    const r = rankMetric(entries, lower);
    expect(ids(r.ranked)).toEqual(["b", "b2"]);
    expect(r.unranked.map((x) => x.reason)).toEqual([UNRANKED.code, UNRANKED.dirty]);
  });

  it("ranks nothing when no run recorded its code (old files), and lists them all", () => {
    const r = rankMetric([run("a", st(1), { code: undefined }), run("b", { mean: 2, min: 2, max: 2, n: 3 }, { code: undefined, library: undefined })], lower);
    expect(r.ranked).toEqual([]);
    expect(r.reference).toBeUndefined();
    expect(r.unranked.map((x) => x.reason)).toEqual([UNRANKED.code, UNRANKED.code]);
  });

  it("uses only each subject's newest complete run, skips runs without the metric, and never ranks a direction-less metric", () => {
    const r = rankMetric([run("a", st(1)), run("a-old", st(0), { latest: false }), run("b", st(2)), run("none", undefined)], lower);
    expect(ids(r.ranked)).toEqual(["a", "b"]);
    expect(r.unranked).toEqual([]);
    const n = rankMetric([run("a", st(1)), run("b", st(2))], { id: "m", better: "none" });
    expect(n.ranked).toEqual([]);
    expect(n.unranked.map((x) => x.reason)).toEqual([UNRANKED.direction, UNRANKED.direction]);
  });

  it("needs three repetitions", () => {
    expect(MIN_REPS).toBe(3);
    const r = rankMetric([run("three", st(1, 1, 1, 3)), run("three-b", st(2, 2, 2, 3)), run("one", st(0, 0, 0, 1))], lower);
    expect(ids(r.ranked)).toEqual(["three", "three-b"]);
    expect(r.unranked[0]!.reason).toBe(UNRANKED.reps);
  });
});

describe("placeOf", () => {
  it("gives a rank with ties, or the reason", () => {
    const entries = [run("a", st(1, 0.5, 1.5)), run("b", st(1.2, 1, 1.4)), run("c", st(5)), run("d", st(0, 0, 0, 1))];
    expect(placeOf(entries, lower, "b")).toEqual({ rank: 1, tied: true, of: 3 });
    expect(placeOf(entries, lower, "c")).toEqual({ rank: 3, tied: false, of: 3 });
    expect(placeOf(entries, lower, "d")).toEqual({ reason: UNRANKED.reps });
    expect(placeOf(entries, lower, "zz")).toBeNull();
  });
});

describe("item sets, estimated prices and subjects never ranked", () => {
  const keyed = (mean: number, itemsKey: string | undefined): Stat => ({ ...st(mean), ...(itemsKey ? { items: 9, itemsKey } : {}) });

  it("never ranks two runs measured on different sets of items together", () => {
    const entries = [run("nine", keyed(1, "aaa")), run("fifteen", keyed(0.5, "bbb")), run("nine-too", keyed(2, "aaa"))];
    const r = rankMetric(entries, lower);
    // The newest run ("nine-too") sets the item set.
    expect(ids(r.ranked)).toEqual(["nine", "nine-too"]);
    expect(r.unranked.map((x) => [x.entry.id, x.reason])).toEqual([["fifteen", UNRANKED.items]]);
    expect(UNRANKED.items).toBe("measured on a different set of items");
  });

  it("treats a Stat without itemsKey as an unknown set: ranked only beside others without one", () => {
    const r = rankMetric([run("old", st(1)), run("new", keyed(2, "aaa")), run("new2", keyed(3, "aaa"))], lower);
    expect(ids(r.ranked)).toEqual(["new", "new2"]);
    expect(r.unranked.map((x) => [x.entry.id, x.reason])).toEqual([["old", UNRANKED.items]]);
    expect(ids(rankMetric([run("x", st(1)), run("y", st(2))], lower).ranked)).toEqual(["x", "y"]);
  });

  it("keeps a run whose price is an estimate out of every dollars rank, and only those", () => {
    const entries = [run("listed", st(2)), run("listed2", st(3)), run("guessed", st(1), { usdEstimated: true })];
    const usd = rankMetric(entries, { id: "m", better: "lower", unit: "usd" });
    expect(ids(usd.ranked)).toEqual(["listed", "listed2"]);
    expect(usd.unranked.map((x) => [x.entry.id, x.reason])).toEqual([["guessed", UNRANKED.estimate]]);
    expect(UNRANKED.estimate).toBe("its price is an estimate");
    expect(ids(rankMetric(entries, { id: "m", better: "lower", unit: "share" }).ranked)).toEqual(["guessed", "listed", "listed2"]);
  });

  it("leaves a subject in notRankedFor out with the metric's own reason, and does not let it set the item set", () => {
    const metric = { id: "m", better: "higher" as const, notRankedFor: ["labeller"], notRankedWhy: "it wrote these labels" };
    const entries = [run("a", keyed(0.9, "aaa"), { subject: { id: "model-a" } }), run("b", keyed(0.95, "aaa"), { subject: { id: "model-b" } }), run("c", keyed(0.99, "zzz"), { subject: { id: "labeller" } })];
    const r = rankMetric(entries, metric);
    expect(ids(r.ranked)).toEqual(["b", "a"]);
    expect(r.unranked.map((x) => [x.entry.id, x.reason])).toEqual([["c", "it wrote these labels"]]);
    expect(placeOf(entries, metric, "c")).toEqual({ reason: "it wrote these labels" });
  });
});

describe("the item set a metric is ranked on", () => {
  const on = (mean: number, itemsKey: string, items: number): Stat => ({ ...st(mean), items, itemsKey });
  it("is the set most runs share, not the newest run's", () => {
    const r = rankMetric([run("a", on(1, "both", 2)), run("b", on(2, "both", 2)), run("newest", on(0, "one", 1))], lower);
    expect(ids(r.ranked)).toEqual(["a", "b"]);
    expect(r.unranked.map((u) => [u.entry.id, u.reason])).toEqual([["newest", UNRANKED.items]]);
  });
  it("is the larger set when two sets are equally common, so the runs over more items are the ones ranked", () => {
    const r = rankMetric([run("both-a", on(6, "both", 2)), run("both-b", on(7, "both", 2)), run("one-a", on(8, "one", 1)), run("one-b", on(9, "one", 1))], lower);
    expect(ids(r.ranked)).toEqual(["both-a", "both-b"]);
    expect(r.unranked.map((u) => [u.entry.id, u.reason])).toEqual([["one-a", UNRANKED.items], ["one-b", UNRANKED.items]]);
  });

  it("gives no rank to a run with nothing to be ranked against: one run left on the item set is listed, not first", () => {
    // A line-up that shipped both games against one that shipped only one of them (the other failed on the engine).
    const entries = [run("both-games", on(6, "both", 2)), run("one-game", on(8, "one", 1))];
    const r = rankMetric(entries, lower);
    expect(r.ranked).toEqual([]);
    expect(r.unranked.map((u) => [u.entry.id, u.reason])).toEqual([["both-games", UNRANKED.alone], ["one-game", UNRANKED.items]]);
    expect(placeOf(entries, lower, "both-games")).toEqual({ reason: UNRANKED.alone });
    expect(rankMetric([run("only", st(1))], lower).ranked).toEqual([]);
  });
});

describe("a single sample", () => {
  it("ranks nobody when the numbers stand on one item, however far apart they are", () => {
    const one = (mean: number): Stat => ({ ...st(mean), items: 1, itemsKey: "top" });
    const r = rankMetric([run("a", one(382)), run("b", one(290))], higher);
    expect(r.ranked).toEqual([]);
    expect(r.unranked.map((u) => [u.entry.id, u.reason])).toEqual([["a", UNRANKED.single], ["b", UNRANKED.single]]);
    const two = (mean: number): Stat => ({ ...st(mean), items: 2, itemsKey: "side,top" });
    expect(ids(rankMetric([run("a", two(382)), run("b", two(290))], higher).ranked)).toEqual(["a", "b"]);
  });

  it("holds on the committed results: whole games over the one game every line-up shipped are shown, not ranked", () => {
    const index = JSON.parse(readFileSync(path.resolve(__dirname, "../../../evals/index.json"), "utf8")) as { suites: { id: string; metrics: (RankMetric & { scope?: string })[] }[]; runs: (RankEntry & { suite: string })[] };
    const games = index.runs.filter((x) => x.suite === "games");
    const common = index.suites.find((x) => x.id === "games")!.metrics.filter((m) => m.scope === "common" && m.better !== "none");
    expect(common.length).toBeGreaterThan(5);
    const onOne = common.filter((m) => games.some((g) => g.latest && g.summary[m.id]?.items === 1));
    expect(onOne.map((m) => m.id)).toContain("common.worldComplexity");
    for (const m of onOne) {
      const r = rankMetric(games, m);
      expect(r.ranked, m.id).toEqual([]);
      expect(r.unranked.length, m.id).toBeGreaterThan(0);
    }
    const cx = rankMetric(games, common.find((m) => m.id === "common.worldComplexity")!);
    expect(cx.unranked.map((u) => u.reason)).toEqual([UNRANKED.single, UNRANKED.single]);
  });
});


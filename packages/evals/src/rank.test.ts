import { describe, expect, it } from "vitest";
import type { Stat } from "./record";
import { MIN_REPS, placeOf, rankMetric, referenceOf, UNRANKED, type RankEntry } from "./rank";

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
      run("dirty", st(0.5), { code: "tree9", dirty: true }),
    ];
    const r = rankMetric(entries, lower);
    expect(r.reference).toEqual({ code: "tree1", library: "lib1", date: entries[4]!.date });
    expect(ids(r.ranked)).toEqual(["good"]);
    expect(r.unranked.map((x) => [x.entry.id, x.reason])).toEqual([
      ["old-code", UNRANKED.code],
      ["other-lib", UNRANKED.library],
      ["two-reps", UNRANKED.reps],
      ["pre-rule", UNRANKED.code],
      ["dirty", UNRANKED.dirty],
    ]);
  });

  it("takes the newest clean run as the reference, never a dirty one", () => {
    const entries = [run("a", st(1)), run("b", st(2), { code: "tree2" }), run("c", st(3), { code: "tree3", dirty: true })];
    expect(referenceOf(entries)?.code).toBe("tree2");
    const r = rankMetric(entries, lower);
    expect(ids(r.ranked)).toEqual(["b"]);
    expect(r.unranked.map((x) => x.reason)).toEqual([UNRANKED.code, UNRANKED.dirty]);
  });

  it("ranks nothing when no run recorded its code (old files), and lists them all", () => {
    const r = rankMetric([run("a", st(1), { code: undefined }), run("b", { mean: 2, min: 2, max: 2, n: 3 }, { code: undefined, library: undefined })], lower);
    expect(r.ranked).toEqual([]);
    expect(r.reference).toBeUndefined();
    expect(r.unranked.map((x) => x.reason)).toEqual([UNRANKED.code, UNRANKED.code]);
  });

  it("uses only each subject's newest complete run, skips runs without the metric, and never ranks a direction-less metric", () => {
    const r = rankMetric([run("a", st(1)), run("a-old", st(0), { latest: false }), run("none", undefined)], lower);
    expect(ids(r.ranked)).toEqual(["a"]);
    expect(r.unranked).toEqual([]);
    const n = rankMetric([run("a", st(1)), run("b", st(2))], { id: "m", better: "none" });
    expect(n.ranked).toEqual([]);
    expect(n.unranked.map((x) => x.reason)).toEqual([UNRANKED.direction, UNRANKED.direction]);
  });

  it("needs three repetitions", () => {
    expect(MIN_REPS).toBe(3);
    const r = rankMetric([run("three", st(1, 1, 1, 3)), run("one", st(0, 0, 0, 1))], lower);
    expect(ids(r.ranked)).toEqual(["three"]);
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

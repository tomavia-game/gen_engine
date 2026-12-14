import { describe, expect, it } from "vitest";
import type { StageStatus } from "@gen/spec";
import { buildChanges, CHANGES_SHOWN, displayPct, formatClock, isRefusal, mergeReveal, newReveals, nextPollDelay, opensGameItself, REUSE_SHOWN, reuseLines, screenFor, stageRows, timing } from "./progress";

const st = (id: StageStatus["id"], status: StageStatus["status"]): StageStatus => ({ id, label: id, status });

describe("screenFor", () => {
  it("maps every job status to a screen", () => {
    expect(screenFor({ status: "questions" })).toBe("questions");
    expect(screenFor({ status: "running" })).toBe("progress");
    expect(screenFor({ status: "needs_shots" })).toBe("progress");
    expect(screenFor({ status: "review" })).toBe("review");
    expect(screenFor({ status: "done" })).toBe("done");
    expect(screenFor({ status: "failed" })).toBe("failed");
  });
});

describe("isRefusal", () => {
  it("is a failure before the pipeline started", () => {
    expect(isRefusal({ status: "failed", stages: [st("intake", "failed"), st("brief", "pending")] })).toBe(true);
  });
  it("is not a refusal once answers were given or stages ran", () => {
    expect(isRefusal({ status: "failed", answers: { a: "b" }, stages: [st("intake", "done")] })).toBe(false);
    expect(isRefusal({ status: "failed", stages: [st("intake", "done"), st("brief", "done"), st("verify", "failed")] })).toBe(false);
    expect(isRefusal({ status: "running", stages: [] })).toBe(false);
  });
});

describe("nextPollDelay", () => {
  it("polls about once a second while running and stops when finished", () => {
    expect(nextPollDelay({ status: "running" }, 0)).toBe(1000);
    expect(nextPollDelay({ status: "needs_shots" }, 0)).toBe(1000);
    expect(nextPollDelay({ status: "done" }, 0)).toBeNull();
    expect(nextPollDelay({ status: "failed" }, 0)).toBeNull();
    expect(nextPollDelay({ status: "questions" }, 0)).toBeNull();
    expect(nextPollDelay({ status: "review" }, 0)).toBeNull();
  });
  it("backs off on consecutive errors up to ten seconds", () => {
    expect(nextPollDelay({ status: "running" }, 1)).toBe(2000);
    expect(nextPollDelay({ status: "running" }, 3)).toBe(8000);
    expect(nextPollDelay({ status: "running" }, 9)).toBe(10000);
    expect(nextPollDelay(undefined, 0)).toBe(1000);
  });
});

describe("timing", () => {
  it("measures elapsed time against the six-minute target", () => {
    expect(formatClock(67_900)).toBe("1:07");
    const t = timing(1_000, 181_000);
    expect(t.label).toBe("3:00 / 6:00");
    expect(t.targetFraction).toBeCloseTo(0.5);
    expect(t.overTarget).toBe(false);
    const over = timing(0, 400_000);
    expect(over.overTarget).toBe(true);
    expect(over.targetFraction).toBe(1);
    expect(timing(5_000, 1_000).elapsedMs).toBe(0);
  });
});

describe("displayPct", () => {
  it("eases toward the server value and never goes backwards", () => {
    const a = displayPct(10, 50, 500, false);
    expect(a).toBeGreaterThan(10);
    expect(a).toBeLessThan(50);
    const b = displayPct(a, 50, 5000, false);
    expect(b).toBeCloseTo(50, 0);
    expect(displayPct(60, 40, 1000, false)).toBeGreaterThanOrEqual(60);
  });
  it("creeps a little past a stalled server value but holds below 100 until done", () => {
    let v = 97;
    for (let i = 0; i < 500; i++) v = displayPct(v, 98, 1000, false);
    expect(v).toBeLessThanOrEqual(99);
    expect(v).toBeGreaterThan(98);
    expect(displayPct(40, 40, 0, true)).toBe(100);
  });
});

describe("stageRows", () => {
  it("marks the running stage current and hides an unused repair stage", () => {
    const rows = stageRows([st("intake", "done"), st("brief", "running"), st("repair", "skipped"), st("publish", "pending")]);
    expect(rows.map((r) => r.id)).toEqual(["intake", "brief", "publish"]);
    expect(rows.find((r) => r.current)?.id).toBe("brief");
  });
  it("shows repair when it ran, and points at a failed stage", () => {
    const rows = stageRows([st("verify", "failed"), st("repair", "running")]);
    expect(rows.map((r) => r.id)).toEqual(["verify", "repair"]);
    expect(rows.find((r) => r.current)?.id).toBe("repair");
    expect(stageRows([st("verify", "failed"), st("publish", "pending")]).find((r) => r.current)?.id).toBe("verify");
  });
});

describe("reveals", () => {
  it("reports newly arrived fields and grown lists", () => {
    expect(newReveals(undefined, { title: "A", cast: ["x"] })).toEqual(["title", "cast"]);
    expect(newReveals({ title: "A", notes: ["1"] }, { title: "A", notes: ["1", "2"], titleCardUrl: "u" })).toEqual(["titleCardUrl", "notes"]);
    expect(newReveals({ title: "A" }, { title: "A" })).toEqual([]);
  });
  it("never loses something already shown", () => {
    const merged = mergeReveal({ title: "A", notes: ["1", "2"], cast: ["x"] }, { notes: ["1"], cast: ["x", "y"], tagline: "t" });
    expect(merged).toEqual({ title: "A", tagline: "t", titleCardUrl: undefined, notes: ["1", "2"], cast: ["x", "y"], regions: undefined });
  });
});

describe("what the build changed (#3)", () => {
  const cut = ["Cut to make the game playable: Pip earns the double jump from the Wind Ribbon.", "A place was cut to make the game playable: Harbor Town."];
  it("lists the changes once the game is done, and nothing while it runs", () => {
    expect(buildChanges({ status: "done", changes: cut })).toEqual(cut);
    expect(buildChanges({ status: "running", changes: cut })).toEqual([]);
    expect(buildChanges({ status: "done" })).toEqual([]);
    expect(buildChanges({ status: "done", changes: ["  ", cut[0]!, cut[0]!] })).toEqual([cut[0]]);
  });
  it("sums up a long list in one last line", () => {
    const many = Array.from({ length: CHANGES_SHOWN + 3 }, (_, i) => `Change ${i + 1}.`);
    const shown = buildChanges({ status: "done", changes: many });
    expect(shown).toHaveLength(CHANGES_SHOWN + 1);
    expect(shown.at(-1)).toBe("And 3 more changes like these.");
  });
  it("opens the game by itself only when nothing was cut, so the creator reads what changed", () => {
    expect(opensGameItself({ status: "done", gameId: "g1" })).toBe(true);
    expect(opensGameItself({ status: "done", gameId: "g1", changes: [] })).toBe(true);
    expect(opensGameItself({ status: "done", gameId: "g1", changes: cut })).toBe(false);
    expect(opensGameItself({ status: "running", gameId: "g1" })).toBe(false);
  });
});

describe("reuseLines", () => {
  const reuse = (lines: string[]) => ({ lines, games: 2, art: 5, sprites: 1, combinations: 1 });
  const said = ["Used art that worked in 2 similar games for 5 characters.", "Reused 1 sprite made for a similar game."];
  it("lists what the finished game reused, in plain words", () => {
    expect(reuseLines({ status: "done", reuse: reuse(said) })).toEqual(said);
  });
  it("shows nothing while the job runs or when nothing was reused", () => {
    expect(reuseLines({ status: "running", reuse: reuse(said) })).toEqual([]);
    expect(reuseLines({ status: "done" })).toEqual([]);
    expect(reuseLines({ status: "done", reuse: reuse([]) })).toEqual([]);
    expect(reuseLines({ status: "done", reuse: reuse(["  ", ""]) })).toEqual([]);
  });
  it("drops repeats and keeps the list short", () => {
    expect(reuseLines({ status: "done", reuse: reuse([said[0]!, ` ${said[0]!} `]) })).toEqual([said[0]]);
    const many = Array.from({ length: REUSE_SHOWN + 4 }, (_, i) => `Line ${i + 1}.`);
    expect(reuseLines({ status: "done", reuse: reuse(many) })).toHaveLength(REUSE_SHOWN);
  });
  it("does not keep the creator on the progress screen: the play page shows the same lines", () => {
    expect(opensGameItself({ status: "done", gameId: "g1", reuse: reuse(said) } as Parameters<typeof opensGameItself>[0])).toBe(true);
  });
});

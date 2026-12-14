import { describe, expect, it } from "vitest";
import { TelemetryBatch } from "@gen/spec";
import { canonical, foldBatch as foldSanitized, mergeAcc, newGameAcc, withoutEarlyPositions, type GameAcc } from "./acc";
import { sanitizeBatch } from "./closed";
import { summarizeGame } from "./summary";
import { SAMPLE_GAME as GAME, closedFor, shuffled, synthSessions } from "./testing";

const CLOSED = closedFor(GAME);
CLOSED.stages.m_x = ["escort"];
CLOSED.main = [...CLOSED.main, "m_x"].sort();
const foldBatch = (acc: GameAcc, b: TelemetryBatch) => foldSanitized(acc, sanitizeBatch(b, CLOSED).batch);


describe("fold", () => {
  const batches = synthSessions(GAME, 40, 11);

  it("makes valid batches", () => {
    for (const b of batches) expect(TelemetryBatch.safeParse(b).success).toBe(true);
  });

  it("gives the same accumulator in any order", () => {
    const a = newGameAcc(GAME.id);
    for (const b of batches) foldBatch(a, b);
    for (const seed of [1, 2, 3]) {
      const b = newGameAcc(GAME.id);
      for (const x of shuffled(batches, seed)) foldBatch(b, x);
      expect(canonical(b)).toEqual(canonical(a));
    }
  });

  it("gives the same accumulator split in two and merged, in either merge order", () => {
    const whole = newGameAcc(GAME.id);
    for (const b of batches) foldBatch(whole, b);
    const mixed = shuffled(batches, 9);
    for (const cut of [1, 17, Math.floor(mixed.length / 2), mixed.length - 1]) {
      const x = newGameAcc(GAME.id);
      const y = newGameAcc(GAME.id);
      mixed.slice(0, cut).forEach((b) => foldBatch(x, b));
      mixed.slice(cut).forEach((b) => foldBatch(y, b));
      expect(canonical(mergeAcc(structuredClone(x), y))).toEqual(canonical(whole));
      expect(canonical(mergeAcc(structuredClone(y), x))).toEqual(canonical(whole));
    }
  });

  it("takes a resumed quit back out exactly", () => {
    const acc = newGameAcc(GAME.id);
    for (const b of batches) foldBatch(acc, b);
    const v = acc.versions["1"]!;
    expect(v.resumes).toBeGreaterThan(0);
    expect(v.resumesBare).toBe(0);
    // Every synthetic session ends with a win or with exactly one quit not taken back.
    const terminal = Object.values(v.quitHist).reduce((s, n) => s + n, 0);
    expect(terminal + v.won).toBe(40);
    expect(v.quits - v.resumes + v.won).toBe(40);
  });

  it("keeps the smallest grid shape whatever the order and counts the others", () => {
    const base = batches.slice(0, 3);
    const odd = { ...base[1]!, grid: [{ ...base[1]!.grid![0]!, cs: 4, w: 30, h: 20 }] };
    const one = newGameAcc(GAME.id);
    [base[0]!, odd, base[2]!].forEach((b) => foldBatch(one, b));
    const two = newGameAcc(GAME.id);
    [base[2]!, base[0]!, odd].forEach((b) => foldBatch(two, b));
    expect(canonical(one)).toEqual(canonical(two));
    expect(one.versions["1"]!.grid.field!.cs).toBe(4);
    expect(one.versions["1"]!.gridDrop).toBe(2);
  });

  it("holds positions back below the session floor", () => {
    const acc = newGameAcc(GAME.id);
    for (const b of synthSessions(GAME, 2, 3)) foldBatch(acc, b);
    const out = withoutEarlyPositions(acc, 3);
    expect(out.versions["1"]!.grid).toEqual({});
    expect(out.versions["1"]!.hot).toEqual({});
    expect(out.versions["1"]!.posHeld).toBeGreaterThan(0);
    expect(acc.versions["1"]!.grid).not.toEqual({});
  });

  it("refuses a batch of another game", () => {
    expect(() => foldBatch(newGameAcc("othergame1"), batches[0]!)).toThrow();
  });

  it("counts a page closed mid-fight as walking away, until a resume takes it back", () => {
    const head = { ...batches[0]!, seq: 1, grid: undefined, acts: undefined, fps: undefined, rebound: undefined };
    const left = newGameAcc(GAME.id);
    foldBatch(left, { ...head, ev: [{ e: "quit", t: 50, played: 40, boss: "boss_wyrm" }] });
    expect(left.versions["1"]!.bosses.boss_wyrm!.left).toBe(1);
    const back = newGameAcc(GAME.id);
    foldBatch(back, { ...head, ev: [{ e: "resume", t: 90, played: 40, boss: "boss_wyrm" }] });
    foldBatch(back, { ...head, ev: [{ e: "quit", t: 50, played: 40, boss: "boss_wyrm" }] });
    expect(back.versions["1"]!.bosses.boss_wyrm!.left).toBe(0);
    expect(back.versions["1"]!.quitHist).toEqual({});
  });

  it("counts a mission retry once: as a start beyond the first", () => {
    const head = { ...batches[0]!, seq: 0, grid: undefined, acts: undefined, fps: undefined, rebound: undefined };
    const acc = newGameAcc(GAME.id);
    foldBatch(acc, {
      ...head,
      ev: [
        { e: "begin", t: 1 },
        { e: "stage", t: 2, q: "m_x", i: 0, k: "escort", n: 1, main: true },
        { e: "mission", t: 30, q: "m_x", i: 0, s: "failed" },
        { e: "mission", t: 31, q: "m_x", i: 0, s: "retry" },
        { e: "stage", t: 31, q: "m_x", i: 0, k: "escort", n: 2, main: true },
        { e: "stage_done", t: 60, q: "m_x", i: 0, k: "escort", dt: 29, falls: 0, n: 2 },
      ],
    });
    const st = summarizeGame(acc, 0).stages.find((x) => x.quest === "m_x")!;
    expect(st).toMatchObject({ reached: 1, finished: 1, retries: 1, fails: 1 });
  });
});

import { describe, expect, it } from "vitest";
import { TelemetryBatch } from "@gen/spec";
import { canonical, foldBatch, mergeAcc, newGameAcc, withoutEarlyPositions } from "./acc";
import { SAMPLE_GAME as GAME, shuffled, synthSessions } from "./testing";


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
    // Every synthetic session ends with exactly one quit not taken back.
    const terminal = Object.values(v.quitHist).reduce((s, n) => s + n, 0);
    expect(terminal).toBe(40);
    expect(v.quits - v.resumes).toBe(40);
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
});

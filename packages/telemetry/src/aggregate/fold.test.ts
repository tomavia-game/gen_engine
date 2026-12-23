import { describe, expect, it } from "vitest";
import { TelemetryBatch } from "@gen/spec";
import { canonical, foldBatch as foldSanitized, mergeAcc, newGameAcc, type GameAcc } from "./acc";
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
    const terminal = Object.values(v.quitHist).reduce((s, n) => s + n, 0);
    expect(terminal + v.won).toBe(40);
    expect(v.quits - v.resumes + v.won).toBe(40);
  });

  it("keeps only grids of the area's one allowed shape, so a hostile shape cannot displace honest grids", () => {
    const base = batches.slice(0, 3);
    const tiny = { ...base[1]!, grid: [{ ...base[1]!.grid![0]!, cs: 1, w: 1, h: 1, c: [0, 5] }] };
    expect(sanitizeBatch(tiny, CLOSED).batch.grid).toBeUndefined();
    const one = newGameAcc(GAME.id);
    [base[0]!, tiny, base[2]!].forEach((b) => foldBatch(one, b));
    const two = newGameAcc(GAME.id);
    [base[2]!, base[0]!, tiny].forEach((b) => foldBatch(two, b));
    expect(canonical(one)).toEqual(canonical(two));
    const g = one.versions["1"]!.grid.field!;
    expect({ cs: g.cs, w: g.w, h: g.h }).toEqual({ cs: base[0]!.grid![0]!.cs, w: base[0]!.grid![0]!.w, h: base[0]!.grid![0]!.h });
    expect(g.n).toBe(2);
    expect(one.versions["1"]!.gridDrop).toBe(0);
    const outside = { ...base[0]!, grid: [{ ...base[0]!.grid![0]!, c: [g.w * g.h, 7, 0, 3] }] };
    expect(sanitizeBatch(outside, CLOSED).batch.grid![0]!.c).toEqual([0, 3]);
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

describe("people", () => {
  const batches = synthSessions(GAME, 12, 5);
  const fold = (acc: GameAcc, b: TelemetryBatch, newSender: boolean) => foldSanitized(acc, sanitizeBatch(b, CLOSED).batch, { newSender });

  it("count the batches the route marked newSender, whatever their number, in people's section only, and merge by adding", () => {
    const whole = newGameAcc(GAME.id);
    const halves = [newGameAcc(GAME.id), newGameAcc(GAME.id)];
    let s = 0;
    for (const [i, b] of batches.entries()) {
      if (b.seq === 0) s++;
      const mark = s % 2 === 1 && batches[i + 1]?.s !== b.s;
      fold(whole, b, mark);
      fold(halves[s % 2]!, b, mark);
    }
    expect(whole.versions["1"]!.people).toBe(6);
    expect(canonical(mergeAcc(structuredClone(halves[0]!), halves[1]!))).toEqual(canonical(whole));
    const auto = newGameAcc(GAME.id);
    for (const b of batches) fold(auto, { ...b, auto: true }, true);
    expect(auto.auto!["1"]!.people).toBe(0);
    expect(auto.versions).toEqual({});
  });

  it("read as 0 in accumulators stored before the count existed", () => {
    const old = newGameAcc(GAME.id);
    for (const b of batches) fold(old, b, false);
    delete old.versions["1"]!.people;
    const merged = mergeAcc(structuredClone(old), old);
    expect(merged.versions["1"]!.people).toBe(0);
    const s = summarizeGame(old, 0);
    expect(s.fared.people).toBe(0);
    expect(s.fared.confidence).toBe("low");
  });
});

describe("what the page reports about itself", () => {
  const closed = { ...CLOSED, vehicles: ["car_a"], weapons: ["w_sword"] };
  const head = { ...synthSessions(GAME, 1, 7)[0]!, grid: undefined, acts: undefined, fps: undefined, rebound: undefined, played: 60, wall: 80 };
  const page: TelemetryBatch[] = [
    {
      ...head, seq: 0, scr: "l", load: "slow", hid: 20, idle: 10, menu: 5.5, veh: { car_a: 12.5 }, wpn: { w_sword: 3 }, dmg: { hazard: 4, grunt: 6 },
      ev: [{ e: "begin", t: 0 }, { e: "ui", t: 5, w: "map", dt: 4 }, { e: "fault", t: 9, why: "audio_failed" }],
    },
    { ...head, seq: 1, scr: "l", wall: 100, lost: 2, veh: { car_a: 7.5 }, wpn: { w_sword: 1 }, ev: [{ e: "ui", t: 50, w: "map", dt: 2 }, { e: "cam", t: 55, to: "first" }] },
  ];
  const acc = (batches: TelemetryBatch[]) => {
    const a = newGameAcc(GAME.id);
    for (const b of batches) foldSanitized(a, sanitizeBatch(b, closed).batch);
    return a;
  };

  it("fills the summary's sections, in any fold or merge order", () => {
    const s = summarizeGame(acc(page), 0);
    expect(s.devices.screen).toEqual({ l: 1 });
    expect(s.devices.load).toEqual({ slow: 1 });
    expect(s.faults).toEqual({ audio_failed: 1 });
    expect(s.panels).toEqual({ map: { opens: 2, seconds: 6 } });
    expect(s.time).toEqual({ hidden: 0.1, idle: 0.05, menu: 0.0275 });
    expect(s.uses).toEqual({ vehicles: { car_a: 20 }, weapons: { w_sword: 4 }, damage: { hazard: 4, grunt: 6 } });
    expect(s.lostBatches).toBe(2);
    expect(canonical(acc([page[1]!, page[0]!]))).toEqual(canonical(acc(page)));
    expect(canonical(mergeAcc(acc([page[1]!]), acc([page[0]!])))).toEqual(canonical(acc(page)));
  });

  it("an accumulator stored before these counts existed loads, merges and leaves the sections out", () => {
    const old = acc([{ ...head, ev: [{ e: "begin", t: 0 }] }]);
    delete old.versions["1"]!.page;
    const s = summarizeGame(old, 0);
    for (const k of ["faults", "panels", "time", "uses", "lostBatches"] as const) expect(s[k], k).toBeUndefined();
    expect(s.devices.screen).toBeUndefined();
    expect(summarizeGame(mergeAcc(old, acc(page)), 0).panels).toEqual({ map: { opens: 2, seconds: 6 } });
    const older = acc([head]);
    delete older.versions["1"]!.page;
    expect(summarizeGame(mergeAcc(acc(page), older), 0).lostBatches).toBe(2);
  });
});

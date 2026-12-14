/**
 * The per-session guard (session.ts): one accepted session that repeats its first finishes in
 * every batch is one finish of six, not most of them, and the session id never reaches a file.
 */
import { describe, expect, it } from "vitest";
import { GameSummary, TELEMETRY_LIMITS, type TelemetryBatch, type TelemetryEvent } from "@gen/spec";
import { foldBatch, newGameAcc, type GameAcc } from "./acc";
import { allowedGridShape, sanitizeBatch } from "./closed";
import { memoryFs, runExport, utcDay, type ExportOptions } from "./export";
import { SESSION_CAPS, SessionGuard, fitSessionState } from "./session";
import { closedFor, synthSessions, type SynthGame } from "./testing";

const NOW = Date.UTC(2026, 11, 14, 12);
const DIR = "/t";
const ID = "dedupegame01";
const AREA = { id: "field", w: 120, h: 80 };
const GAME: SynthGame = {
  id: ID,
  kind: "top",
  quests: [
    { id: "q_intro", stages: [{ k: "reach", medianS: 60, drop: 0, falls: 0.3 }, { k: "talk", medianS: 60, drop: 0 }] },
    { id: "q_main", stages: [{ k: "collect", medianS: 60, drop: 0, falls: 0.5, stuck: 0.3 }, { k: "reach", medianS: 60, drop: 0 }] },
  ],
  boss: { ref: "boss_wyrm", winP: 1, medianWinS: 60, patience: 1 },
  area: AREA,
};
const CLOSED = closedFor(GAME);
const HOSTILE = "hostileXsessionXXXXXX";

function hostileBatch(seq: number): TelemetryBatch {
  const ev: TelemetryEvent[] = seq === 0 ? [{ e: "begin", t: 1 }] : [];
  for (const q of GAME.quests) {
    q.stages.forEach((st, i) => {
      ev.push({ e: "stage", t: 2, q: q.id, i, k: st.k, n: 1 });
      ev.push({ e: "stage_done", t: 3, q: q.id, i, k: st.k, dt: 10_800, falls: 0, n: 1 });
    });
  }
  for (let j = 0; j < 20; j++) ev.push({ e: "fall", t: 4, a: AREA.id, x: 1, y: 1, by: "hazard" });
  for (let j = 0; j < 12; j++) ev.push({ e: "stuck", t: 5, a: AREA.id, x: 1, y: 1, how: "idle", dt: 60 });
  ev.push({ e: "boss", t: 6, ref: "boss_wyrm", n: 1, r: "won", dt: 10_800, hp: 0 });
  const shape = allowedGridShape(AREA.w, AREA.h);
  const c: number[] = [];
  for (let k = 0; k < Math.min(shape.w * shape.h, TELEMETRY_LIMITS.gridCells); k++) c.push(k, 10_800);
  return {
    v: 1, s: HOSTILE, g: ID, gv: 1, seq, dev: "desktop", inp: "keyboard", kind: "top", diff: "standard", r: "2d",
    played: 30, wall: 30, ev, grid: [{ a: AREA.id, ...shape, c }],
  };
}

interface Row { day: string; key: string; receivedAt: number; batch: unknown; newSender?: boolean }
function rows(): Row[] {
  const honest = synthSessions(GAME, 5, 77);
  const hostile = Array.from({ length: 300 }, (_x, seq) => hostileBatch(seq));
  const all = [...honest, ...hostile];
  return all.map((batch, i) => {
    const receivedAt = NOW - 20 * 3_600_000 + i * 1000;
    return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#h${i}`, receivedAt, batch, newSender: batch.seq === 0 };
  });
}
const sourceOf = (rs: Row[]): ExportOptions["source"] => async (day, after, limit) =>
  rs.filter((r) => r.day === day && (after === null || r.key > after)).slice(0, limit) as never;

const run = (rs: Row[], fs = memoryFs()) =>
  runExport({ source: sourceOf(rs), dir: DIR, now: NOW, fs, closed: async () => CLOSED }).then((report) => ({ fs, report }));

function summaryOf(fs: { files: Map<string, string> }) {
  return GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/${ID}.json`)!));
}
const gridTotal = (v: GameAcc["versions"][string]) =>
  Object.values(v.grid).reduce((t, g) => t + Object.values(g.c).reduce((a, n) => a + n, 0), 0);

describe("the per-session guard", () => {
  const rs = rows();
  const honestBatches = rs.slice(0, rs.length - 300).map((r) => r.batch as TelemetryBatch);
  const honestFalls = honestBatches.flatMap((b) => b.ev).filter((e) => e.e === "fall").length;
  const honestGrid = honestBatches.flatMap((b) => b.grid ?? []).reduce((t, g) => t + g.c.filter((_x, j) => j % 2 === 1).reduce((a, n) => a + n, 0), 0);

  it("one accepted session sending 300 batches of every first finish at three hours is one finish of six", async () => {
    const { fs, report } = await run(rs);
    const sum = summaryOf(fs);
    expect(sum.stages).toHaveLength(4);
    for (const s of sum.stages) {
      expect(s.reached).toBe(6);
      expect(s.finished).toBe(6);
      // The hostile value is one sample of six: the median is an honest one (around 60 s).
      expect(s.medianS!).toBeLessThan(100);
    }
    const acc = sum.acc as GameAcc;
    const v = acc.versions["1"]!;
    expect(v.falls).toBeLessThanOrEqual(honestFalls + SESSION_CAPS.falls);
    expect(v.stuck).toBeLessThanOrEqual(honestBatches.flatMap((b) => b.ev).filter((e) => e.e === "stuck").length + SESSION_CAPS.stuck);
    expect(v.bosses.boss_wyrm!.won[0]).toBe(6);
    expect(Object.values(v.bosses.boss_wyrm!.winDt).reduce((a, n) => a + n, 0)).toBe(6);
    // The grid: the hostile session adds at most its own session cap (it sent 300 x 10,800 x cells).
    expect(gridTotal(v)).toBeLessThanOrEqual(honestGrid + TELEMETRY_LIMITS.maxSessionSeconds);
    expect(v.played10).toBeLessThanOrEqual(10 * (honestBatches.reduce((t, b) => t + b.played, 0) + TELEMETRY_LIMITS.maxSessionSeconds) + 1);
    expect(report.dropped).toBeGreaterThan(299 * 8);
  });

  it("gives the same files when the same batches are split across two runs (the guard's state persists)", async () => {
    const one = await run(rs);
    const fs = memoryFs();
    await run(rs.slice(0, rs.length - 150), fs);
    expect(fs.files.get(`${DIR}/pending/sessions.json`)).toContain(HOSTILE);
    await run(rs, fs);
    const pick = (f: Map<string, string>) => [...f.entries()].filter(([k]) => !k.endsWith("state.json") && !k.includes("/pending/")).sort();
    expect(pick(fs.files)).toEqual(pick(one.fs.files));
  });

  it("drops a repeated seq, and replays (n 2..99) do not enter the median histogram", () => {
    const guard = new SessionGuard(NOW);
    const acc = newGameAcc(ID);
    const base = { v: 1 as const, s: HOSTILE, g: ID, gv: 1, dev: "desktop" as const, inp: "keyboard" as const, kind: "top" as const, diff: "standard" as const, r: "2d" as const, played: 30, wall: 30 };
    const done = (n: number, dt: number): TelemetryEvent => ({ e: "stage_done", t: 1, q: "q_intro", i: 0, k: "reach", dt, falls: 0, n });
    const send = (seq: number, ev: TelemetryEvent[]) => {
      const b = guard.admit(sanitizeBatch({ ...base, seq, ev }, CLOSED).batch);
      if (b) foldBatch(acc, b);
      return b;
    };
    expect(send(0, [done(1, 50)])).not.toBeNull();
    expect(send(0, [done(1, 9_000)])).toBeNull();
    for (let n = 2; n < 100; n++) send(n - 1, [done(n, 10_800)]);
    const s = acc.versions["1"]!.stages["q_intro#0"]!;
    expect(Object.values(s.dt).reduce((a, n) => a + n, 0)).toBe(1);
    expect(s.replays).toBe(SESSION_CAPS.replaysPerStage);
    expect(guard.repeats).toBe(1);
  });

  it("keeps session ids only in the private state under pending/, and forgets the oldest sessions to fit a size", async () => {
    const { fs } = await run(rs);
    const ids = [HOSTILE, ...new Set(honestBatches.map((b) => b.s))];
    const holding = [...fs.files.entries()].filter(([, text]) => ids.some((id) => text.includes(id))).map(([k]) => k);
    expect(holding).toEqual([`${DIR}/pending/sessions.json`]);
    const state = JSON.parse(fs.files.get(`${DIR}/pending/sessions.json`)!);
    const fit = fitSessionState(state, 1_000);
    expect(fit.kept).toBeLessThan(6);
    expect(JSON.stringify(fit.state).length).toBeLessThanOrEqual(1_000);
    // The newest (the hostile session, last to arrive) is kept first.
    if (fit.kept > 0) expect(JSON.stringify(fit.state)).toContain(HOSTILE);
  });
});

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { TelemetryBatch } from "@gen/spec";
import { parseCalibration, parseGameSummary, parseLessons, parseTelemetryIndex } from "@gen/spec";
import { canonical, newGameAcc, type GameAcc } from "./acc";
import { PositionMismatch, memoryFs, runExport as runWith, startCursor, utcDay, type ExportFs, type ExportOptions, type PendingStore, type RawSource } from "./export";
import { SAMPLE_GAME, closedFor, foldThrough, synthNewSender, synthSessions, totalPlay, type SynthGame } from "./testing";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 10, 6);
const CITY: SynthGame = {
  id: "citygame7", kind: "open_city",
  quests: [{ id: "m_a", mission: "story", stages: [{ k: "reach", medianS: 40 }, { k: "escort", medianS: 120, drop: 0.3, fail: 0.3 }] }],
};

const CLOSED = { [SAMPLE_GAME.id]: closedFor(SAMPLE_GAME), [CITY.id]: closedFor(CITY) };
const runExport = (o: Omit<ExportOptions, "closed">) => runWith({ closed: async (g) => CLOSED[g] ?? null, ...o });
const foldBatch = (acc: GameAcc, b: TelemetryBatch) => foldThrough(acc, [b], CLOSED[acc.game]!);

interface Row { day: string; key: string; receivedAt: number; batch: TelemetryBatch; newSender?: boolean }

/** Batches of both games interleaved, one every 20 minutes from T0 (so they span several days). */
function rows(): Row[] {
  const a = synthSessions(SAMPLE_GAME, 30, 1);
  const b = synthSessions(CITY, 20, 2);
  // Spread both games evenly over the whole span, keeping each one's own order.
  const all: TelemetryBatch[] = [
    ...a.map((x, i) => ({ x, at: i / a.length })),
    ...b.map((x, i) => ({ x, at: (i + 0.5) / b.length })),
  ].sort((p, q) => p.at - q.at).map((p) => p.x);
  return all.map((batch, i) => {
    const receivedAt = T0 + i * 20 * 60_000;
    return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#r${i}`, receivedAt, batch, newSender: synthNewSender(batch) };
  });
}

function sourceOf(data: Row[]): RawSource & { calls: number } {
  const f = (async (day: string, after: string | null, limit: number) => {
    f.calls++;
    return data.filter((r) => r.day === day && (after === null || r.key > after)).sort((x, y) => (x.key < y.key ? -1 : 1)).slice(0, limit);
  }) as RawSource & { calls: number };
  f.calls = 0;
  return f;
}

const DATA = rows();
const END = DATA[DATA.length - 1]!.receivedAt + 10 * 60_000;
const DIR = "/t";

/** Every file but state.json; a game file without its write time and cursor (a game untouched by a later run keeps the earlier ones). */
function snapshot(fs: { files: Map<string, string> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fs.files) {
    if (k.endsWith("state.json")) continue;
    if (k.includes("/games/")) {
      const { generatedAt: _g, cursor: _c, ...rest } = JSON.parse(v);
      out[k] = rest;
    } else out[k] = v;
  }
  return out;
}

describe("runExport", () => {
  it("folds every batch once and writes all files, state last", async () => {
    const fs = memoryFs();
    const order: string[] = [];
    const spy: ExportFs = { ...fs, write: async (p, t) => { order.push(p); await fs.write(p, t); } };
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: END, pageSize: 7, fs: spy });
    expect(r.read).toBe(DATA.length);
    expect(r.skipped).toBe(0);
    expect(r.sessions).toBe(50);
    expect(r.games).toEqual(["citygame7", "gamealpha1"]);
    expect(r.cursor).toEqual({ day: DATA[DATA.length - 1]!.day, key: DATA[DATA.length - 1]!.key });
    expect(order[order.length - 1]).toBe("/t/state.json");
    expect(order).toEqual(expect.arrayContaining(["/t/games/gamealpha1.json", "/t/index.json", "/t/lessons.json", "/t/LESSONS.md", "/t/calibration.json"]));
    const game = parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!;
    const direct = newGameAcc("gamealpha1");
    for (const x of DATA) if (x.batch.g === "gamealpha1") foldBatch(direct, x.batch);
    expect(game.acc).toEqual(canonical(direct));
    expect(parseTelemetryIndex(JSON.parse(fs.files.get("/t/index.json")!)).sessions).toBe(50);
    expect(parseCalibration(JSON.parse(fs.files.get("/t/calibration.json")!)).generatedAt).not.toBeNull();
    expect(parseLessons(JSON.parse(fs.files.get("/t/lessons.json")!)).games).toBe(2);
    const text = fs.files.get("/t/games/gamealpha1.json")!;
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.indexOf('"acc"')).toBeGreaterThan(text.indexOf('"devices"'));
    // The missions section comes from the version's closed set: the city game's mission, none for the other.
    expect(game.missions).toBeUndefined();
    const city = parseGameSummary(JSON.parse(fs.files.get("/t/games/citygame7.json")!))!;
    expect(city.missions!.map((m) => [m.quest, m.kind, m.stages.length])).toEqual([["m_a", "story", 2]]);
    expect(city.missions![0]!.started).toBe(20);
    expect(city.missions![0]!.stages[1]!.failed).toBeGreaterThan(0);
  });

  it("gives the same files over two runs with a moving cursor as over one (exactly once)", async () => {
    const one = memoryFs();
    await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs: one });
    const two = memoryFs();
    const mid = DATA[Math.floor(DATA.length * 0.6)]!.receivedAt;
    const first = await runExport({ source: sourceOf(DATA), dir: DIR, now: mid, fs: two });
    expect(first.unsettled).toBe(true);
    expect(first.read).toBeLessThan(DATA.length);
    const second = await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs: two });
    expect(first.read + second.read).toBe(DATA.length);
    // What is released when depends on the split (a file changes only in groups of new people);
    // the play itself, released plus held, does not.
    expect(totalPlay(two.files, DIR)).toEqual(totalPlay(one.files, DIR));
    expect(JSON.parse(two.files.get("/t/state.json")!).exports).toBe(2);
  });

  it("leaves batches inside the settle window for the next run", async () => {
    const fs = memoryFs();
    const last = DATA[DATA.length - 1]!;
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: last.receivedAt + 60_000, fs });
    expect(r.unsettled).toBe(true);
    expect(r.read).toBe(DATA.length - 1);
    expect(r.cursor!.key).toBe(DATA[DATA.length - 2]!.key);
  });

  it("writes nothing when nothing is new", async () => {
    const fs = memoryFs();
    await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs });
    const before = new Map(fs.files);
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: END + DAY, fs });
    expect(r.read + r.skipped).toBe(0);
    expect(r.wrote).toEqual([]);
    expect(fs.files).toEqual(before);
    const empty = memoryFs();
    const r2 = await runExport({ source: sourceOf([]), dir: DIR, now: END, fs: empty });
    expect(r2.wrote).toEqual([]);
    expect(empty.files.size).toBe(0);
  });

  it("counts batches that do not parse and moves past them", async () => {
    const bad = { ...DATA[0]!, key: `${DATA[0]!.key}x`, batch: { ...DATA[0]!.batch, s: "no" } as TelemetryBatch };
    const fs = memoryFs();
    const r = await runExport({ source: sourceOf([...DATA, bad]), dir: DIR, now: END, fs });
    expect(r.skipped).toBe(1);
    expect(r.read).toBe(DATA.length);
  });

  it("recovers from a corrupted state.json without counting twice", async () => {
    const half = DATA.slice(0, 60);
    const fs = memoryFs();
    await runExport({ source: sourceOf(half), dir: DIR, now: END, fs });
    fs.files.set("/t/state.json", "{ not json");
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs });
    expect(r.problems.join(" ")).toMatch(/state.json could not be read/);
    expect(r.read).toBe(DATA.length - 60);
    const ref = memoryFs();
    await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs: ref });
    expect(totalPlay(fs.files, DIR)).toEqual(totalPlay(ref.files, DIR));
  });

  it("starts a corrupted game file over and says so", async () => {
    const fs = memoryFs();
    await runExport({ source: sourceOf(DATA.slice(0, 30)), dir: DIR, now: END, fs });
    fs.files.set("/t/games/citygame7.json", "garbage");
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs });
    expect(r.problems.join(" ")).toMatch(/games\/citygame7.json could not be read/);
    const city = parseGameSummary(JSON.parse(fs.files.get("/t/games/citygame7.json")!))!;
    const expected = newGameAcc("citygame7");
    for (const x of DATA.slice(30)) if (x.batch.g === "citygame7") foldBatch(expected, x.batch);
    expect((city.acc as { versions: Record<string, { batches: number }> }).versions["1"]!.batches).toBe(expected.versions["1"]!.batches);
  });

  it("does not count twice after a run that failed before writing its state", async () => {
    const fs = memoryFs();
    await runExport({ source: sourceOf(DATA.slice(0, 40)), dir: DIR, now: END, fs });
    const failing: ExportFs = {
      ...fs,
      write: async (p, t) => {
        if (p.endsWith("state.json")) throw new Error("disk full");
        await fs.write(p, t);
      },
    };
    await expect(runExport({ source: sourceOf(DATA.slice(0, 70)), dir: DIR, now: END, fs: failing })).rejects.toThrow("disk full");
    const r = await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs });
    // The failed run stored its private position but its state.json never landed, so the next
    // run is made from where the failed one started; the held play's own cursors skip what the
    // failed run had already saved there.
    expect(r.read + r.skipped).toBe(DATA.length - 40);
    const ref = memoryFs();
    await runExport({ source: sourceOf(DATA), dir: DIR, now: END, fs: ref });
    expect(totalPlay(fs.files, DIR)).toEqual(totalPlay(ref.files, DIR));
  });

  it("writes real files through Node's file system", async () => {
    const { mkdtemp, readFile, readdir, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "telemetry-export-"));
    try {
      const r = await runExport({ source: sourceOf(DATA), dir, now: END, baselines: async () => null });
      expect(r.wrote.length).toBe(7);
      expect((await readdir(join(dir, "games"))).sort()).toEqual(["citygame7.json", "gamealpha1.json"]);
      // The committed state names the day only; the exact position is in the private folder.
      expect(JSON.parse(await readFile(join(dir, "state.json"), "utf8")).cursor).toEqual({ day: utcDay(DATA[DATA.length - 1]!.receivedAt), key: "" });
      expect(JSON.parse(await readFile(join(dir, "pending", "cursor.json"), "utf8")).cursor.key).toBe(DATA[DATA.length - 1]!.key);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

function memoryPending(): PendingStore & { map: Map<string, GameAcc> } {
  const map = new Map<string, GameAcc>();
  return {
    map,
    async load(g) { return map.has(g) ? structuredClone(map.get(g)!) : null; },
    async save(g, acc) { map.set(g, structuredClone(acc)); },
    async remove(g) { map.delete(g); },
  };
}

/** Rows of the given batches, one a minute from `start`. */
function rowsOf(batches: TelemetryBatch[], start: number): Row[] {
  return batches.map((batch, i) => {
    const receivedAt = start + i * 60_000;
    return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#p${i}`, receivedAt, batch, newSender: synthNewSender(batch) };
  });
}

describe("games under the floor", () => {
  const batches = synthSessions(SAMPLE_GAME, 3, 21);
  const ids = [...new Set(batches.map((b) => b.s))];
  const of = (i: number) => batches.filter((b) => b.s === ids[i]);

  it("leave no trace but state.json until the third session, then appear with all three", async () => {
    const fs = memoryFs();
    const pending = memoryPending();
    const early = rowsOf([...of(0), ...of(1)], T0);
    const r1 = await runExport({ source: sourceOf(early), dir: DIR, now: T0 + DAY, fs, pending });
    expect(r1.games).toEqual([]);
    expect(r1.pending).toEqual(["gamealpha1"]);
    // The per-session guard's private state sits beside the pending store (never committed).
    expect([...fs.files.keys()].filter((k) => !k.startsWith("/t/pending/"))).toEqual(["/t/state.json"]);
    expect(pending.map.get("gamealpha1")!.versions["1"]!.began).toBe(2);
    // Repeating the run (state lost) folds nothing twice.
    fs.files.delete("/t/state.json");
    await runExport({ source: sourceOf(early), dir: DIR, now: T0 + DAY, fs, pending });
    expect(pending.map.get("gamealpha1")!.versions["1"]!.began).toBe(2);

    const all = [...early, ...rowsOf(of(2), T0 + 2 * DAY)];
    const r2 = await runExport({ source: sourceOf(all), dir: DIR, now: T0 + 3 * DAY, fs, pending });
    expect(r2.games).toEqual(["gamealpha1"]);
    // Nothing is held any more; the entry keeps only the position and the release it belongs to.
    expect(pending.map.get("gamealpha1")).toMatchObject({ versions: {}, base: 1 });
    const game = parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!;
    expect(game.fared.sessions).toBe(3);
    expect(game.heat.length).toBe(1);
    const direct = newGameAcc("gamealpha1");
    for (const b of batches) foldBatch(direct, b);
    expect(game.acc).toEqual(canonical(direct));
    expect(parseTelemetryIndex(JSON.parse(fs.files.get("/t/index.json")!)).games.map((g) => g.game)).toEqual(["gamealpha1"]);
  });

  it("a released file changes only when three new people have arrived, never by one person's play (review m2-telemetry M2)", async () => {
    const fs = memoryFs();
    const first = synthSessions(SAMPLE_GAME, 4, 31);
    const later = synthSessions(SAMPLE_GAME, 3, 32);
    const sid = [...new Set(later.map((b) => b.s))];
    const day = (n: number) => T0 + n * DAY;
    let data = rowsOf(first, T0);
    const r1 = await runExport({ source: sourceOf(data), dir: DIR, now: day(1), fs });
    expect(r1.games).toEqual(["gamealpha1"]);
    const committed = () => [...fs.files.entries()].filter(([k]) => !k.includes("/pending/") && !k.endsWith("/state.json")).sort();
    const before = committed();
    const file1 = parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!;
    expect(file1.releases).toBe(1);

    // One more person plays: no committed file of the game changes, the play waits privately.
    data = [...data, ...rowsOf(later.filter((b) => b.s === sid[0]), day(2))];
    const r2 = await runExport({ source: sourceOf(data), dir: DIR, now: day(3), fs });
    expect(r2.read).toBeGreaterThan(0);
    expect(r2.games).toEqual([]);
    expect(r2.pending).toEqual(["gamealpha1"]);
    expect(r2.wrote).toEqual(["state.json"]);
    expect(committed()).toEqual(before);
    // A second: still nothing.
    data = [...data, ...rowsOf(later.filter((b) => b.s === sid[1]), day(4))];
    const r3 = await runExport({ source: sourceOf(data), dir: DIR, now: day(5), fs });
    expect(r3.games).toEqual([]);
    expect(committed()).toEqual(before);
    // The third: the three are released together, and nothing is left held.
    data = [...data, ...rowsOf(later.filter((b) => b.s === sid[2]), day(6))];
    const r4 = await runExport({ source: sourceOf(data), dir: DIR, now: day(7), fs });
    expect(r4.games).toEqual(["gamealpha1"]);
    const file2 = parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!;
    expect(file2.releases).toBe(2);
    expect(file2.fared.sessions).toBe(7);
    expect(file2.fared.people! - file1.fared.people!).toBe(3);
    const direct = newGameAcc("gamealpha1");
    for (const b of [...first, ...later]) foldBatch(direct, b);
    expect(file2.acc).toEqual(canonical(direct));
  });

  it("a play on another version does not ride along with a release: each version needs its own three new people (review m2-telemetry-tip2, MJ2)", async () => {
    const fs = memoryFs();
    const v1: SynthGame = { ...SAMPLE_GAME, version: 1 };
    const v2: SynthGame = { ...SAMPLE_GAME, version: 2 };
    const opts = { dir: DIR, fs, epochs: async () => [1, 2] as const };
    const held = () => JSON.parse(fs.files.get("/t/pending/gamealpha1.json")!) as GameAcc;
    const file = () => parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!.acc as GameAcc;
    // Version 1 has a file from four people. After a republish three people play version 2 and a fourth plays one session of version 1.
    let data = rowsOf(synthSessions(v1, 4, 61), T0);
    await runExport({ ...opts, source: sourceOf(data), now: T0 + DAY });
    const v1Before = file().versions["1"]!;
    const straggler = synthSessions(v1, 1, 62);
    data = [...data, ...rowsOf([...synthSessions(v2, 3, 63), ...straggler], T0 + 2 * DAY)];
    const r = await runExport({ ...opts, source: sourceOf(data), now: T0 + 3 * DAY });
    expect(r.games).toEqual(["gamealpha1"]);
    // Version 2 is released; version 1's committed numbers do not move, and the one session is still held.
    expect(file().versions["2"]!.people).toBe(3);
    expect(file().versions["1"]).toEqual(v1Before);
    expect(Object.keys(held().versions)).toEqual(["1"]);
    expect(held().versions["1"]).toMatchObject({ began: 1, people: 1 });
    // The game released one version and still holds another: it is in both lists.
    expect(r.pending).toEqual(["gamealpha1"]);
    // One more on version 1: two are still not a group.
    data = [...data, ...rowsOf(synthSessions(v1, 1, 64), T0 + 4 * DAY)];
    const r2 = await runExport({ ...opts, source: sourceOf(data), now: T0 + 5 * DAY });
    expect(r2.games).toEqual([]);
    expect(file().versions["1"]).toEqual(v1Before);
    // The third: version 1's three are released together.
    data = [...data, ...rowsOf(synthSessions(v1, 1, 65), T0 + 6 * DAY)];
    const r3 = await runExport({ ...opts, source: sourceOf(data), now: T0 + 7 * DAY });
    expect(r3.games).toEqual(["gamealpha1"]);
    expect(file().versions["1"]!.people! - v1Before.people!).toBe(3);
    expect(held().versions).toEqual({});
  });

  it("commits the day it read to and never the key, which holds the minute a batch arrived", async () => {
    const fs = memoryFs();
    const data = rowsOf(synthSessions(SAMPLE_GAME, 4, 33), T0);
    const r = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs });
    const last = data[data.length - 1]!;
    expect(r.cursor).toEqual({ day: last.day, key: last.key });
    for (const [path, text] of fs.files) {
      if (path.includes("/pending/")) continue;
      expect(text, path).not.toContain(last.key);
      expect(text, path).not.toContain(last.key.split("#")[0]!);
    }
    // No committed file carries a time finer than a day: not the arrival, and not the run's own clock.
    for (const [path, text] of fs.files) {
      if (path.includes("/pending/")) continue;
      expect(text, path).not.toMatch(/\d{2}:\d{2}/);
      expect(text, path).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    }
    expect(JSON.parse(fs.files.get("/t/state.json")!).lastExportAt).toBe(utcDay(T0 + DAY));
    expect(parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!.generatedAt).toBe(utcDay(T0 + DAY));
    expect(JSON.parse(fs.files.get("/t/state.json")!).cursor).toEqual({ day: last.day, key: "" });
    expect(parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!.cursor).toEqual({ day: last.day, key: "" });
    expect(JSON.parse(fs.files.get("/t/pending/cursor.json")!)).toEqual({ v: 1, exports: 1, cursor: { day: last.day, key: last.key }, prev: null });
  });

  it("a run whose files were never committed is made again from where it started; a state written with the exact key is still read", async () => {
    // A failed push: the private position is one export ahead of the committed state.
    const data = rowsOf(synthSessions(SAMPLE_GAME, 6, 34), T0);
    const fs = memoryFs();
    const cut = Math.floor(data.length / 2);
    await runExport({ source: sourceOf(data.slice(0, cut)), dir: DIR, now: T0 + DAY, fs });
    const pushed = new Map(fs.files);
    await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs });
    // The second run's files and private writes are lost, all but its private position.
    const position = fs.files.get("/t/pending/cursor.json")!;
    fs.files.clear();
    for (const [k, v] of pushed) fs.files.set(k, v);
    fs.files.set("/t/pending/cursor.json", position);
    const again = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs });
    expect(again.read + again.skipped).toBe(data.length - cut);
    const ref = memoryFs();
    await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: ref });
    expect(totalPlay(fs.files, DIR)).toEqual(totalPlay(ref.files, DIR));

    // A state.json from before the exact position became private, and no private position yet.
    const old = memoryFs();
    old.files.set("/t/state.json", JSON.stringify({ v: 1, cursor: { day: data[cut - 1]!.day, key: data[cut - 1]!.key }, exports: 1, lastExportAt: null }));
    const r = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: old });
    expect(r.read + r.skipped).toBe(data.length - cut);
    expect(JSON.parse(old.files.get("/t/state.json")!)).toMatchObject({ exports: 2, cursor: { key: "" } });
  });

  it("two failed pushes in a row still start again from the first start: the position never advances twice on unpushed work", async () => {
    const data = rowsOf(synthSessions(SAMPLE_GAME, 9, 41), T0);
    const a = Math.floor(data.length / 3);
    const b = 2 * a;
    const fs = memoryFs();
    await runExport({ source: sourceOf(data.slice(0, a)), dir: DIR, now: T0 + DAY, fs });
    const pushed = new Map(fs.files);
    const position = () => JSON.parse(fs.files.get("/t/pending/cursor.json")!);
    const startKey = position().cursor.key;
    // Each failed push: the files and the private writes go back, only the private position stays.
    const lose = () => {
      const kept = fs.files.get("/t/pending/cursor.json")!;
      fs.files.clear();
      for (const [k, v] of pushed) fs.files.set(k, v);
      fs.files.set("/t/pending/cursor.json", kept);
    };
    const r2 = await runExport({ source: sourceOf(data.slice(0, b)), dir: DIR, now: T0 + DAY, fs });
    expect(r2.read + r2.skipped).toBe(b - a);
    expect(position()).toMatchObject({ exports: 2, prev: { key: startKey }, cursor: { key: data[b - 1]!.key } });
    lose();
    const r3 = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs });
    expect(r3.read + r3.skipped).toBe(data.length - a);
    // Still export 2, still starting where the first failed run started.
    expect(position()).toMatchObject({ exports: 2, prev: { key: startKey }, cursor: { key: data[data.length - 1]!.key } });
    lose();
    const r4 = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs });
    expect(r4.read + r4.skipped).toBe(data.length - a);
    expect(r4.exports).toBe(2);
    const ref = memoryFs();
    await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: ref });
    expect(totalPlay(fs.files, DIR)).toEqual(totalPlay(ref.files, DIR));
  });

  it("stops and reads nothing when the private position is more than one export ahead of state.json, behind it, or missing; a person may resume from the next day", async () => {
    const data = rowsOf(synthSessions(SAMPLE_GAME, 4, 42), T0);
    const fs = memoryFs();
    await runExport({ source: sourceOf(data.slice(0, 2)), dir: DIR, now: T0 + DAY, fs });
    await runExport({ source: sourceOf(data.slice(0, 4)), dir: DIR, now: T0 + DAY, fs });
    expect(data.length).toBeGreaterThan(4);
    const state = JSON.parse(fs.files.get("/t/state.json")!);
    const priv = JSON.parse(fs.files.get("/t/pending/cursor.json")!);
    expect([state.exports, priv.exports]).toEqual([2, 2]);
    const attempt = async (stateExports: number | null, position: object | null) => {
      const f = memoryFs(new Map(fs.files));
      if (stateExports === null) f.files.delete("/t/state.json");
      else f.files.set("/t/state.json", JSON.stringify({ ...state, exports: stateExports }));
      if (position === null) f.files.delete("/t/pending/cursor.json");
      else f.files.set("/t/pending/cursor.json", JSON.stringify(position));
      const before = new Map(f.files);
      const source = sourceOf(data);
      const run = runExport({ source, dir: DIR, now: T0 + DAY, fs: f });
      await expect(run).rejects.toBeInstanceOf(PositionMismatch);
      await expect(run).rejects.toThrow(/nothing was read/);
      expect(source.calls).toBe(0);
      expect(f.files).toEqual(before);
      return f;
    };
    await attempt(2, { ...priv, exports: 4 }); // two ahead: a reverted commit
    await attempt(2, { ...priv, exports: 1 }); // behind: a restored table
    await attempt(2, null); // the private position is gone and state.json names only a day
    await attempt(null, priv); // state.json deleted after two exports
    // The decision of a person: go on from the day after the committed one. Nothing of that day is read again.
    const f = await attempt(2, { ...priv, exports: 4 });
    const later = [...data, ...rowsOf(synthSessions(SAMPLE_GAME, 1, 43), T0 + 2 * DAY)];
    const r = await runExport({ source: sourceOf(later), dir: DIR, now: T0 + 3 * DAY, fs: f, resume: "next-day" });
    expect(r.read + r.skipped).toBe(later.length - data.length);
    expect(JSON.parse(f.files.get("/t/pending/cursor.json")!).exports).toBe(3);
    // The plain cases, as a table.
    const c = (key: string) => ({ day: "2026-12-10", key });
    const st = (exports: number, cursor: { day: string; key: string } | null) => ({ v: 1 as const, cursor, exports, lastExportAt: null });
    expect(startCursor(st(0, null), null)).toBeNull();
    expect(startCursor(st(3, c("")), { v: 1, exports: 3, cursor: c("k3"), prev: c("k2") })).toEqual(c("k3"));
    expect(startCursor(st(3, c("")), { v: 1, exports: 4, cursor: c("k4"), prev: c("k3") })).toEqual(c("k3"));
    expect(startCursor(st(1, c("old-exact-key")), null)).toEqual(c("old-exact-key"));
    expect(() => startCursor(st(3, c("")), { v: 1, exports: 5, cursor: c("k5"), prev: c("k4") })).toThrow("the export's private position belongs to export 5 but state.json is at export 3; nothing was read");
    expect(() => startCursor(st(3, c("")), null)).toThrow("state.json is at export 3 but the export's private position is missing; nothing was read");
  });

  it("writes state.json's new number only together with the files it describes: last, and not at all when a file write fails", async () => {
    const data = rowsOf(synthSessions(SAMPLE_GAME, 4, 44), T0);
    const fs = memoryFs();
    const order: string[] = [];
    const logging: ExportFs = { ...fs, write: async (p, t) => { order.push(p); await fs.write(p, t); } };
    await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: logging });
    const committed = order.filter((p) => !p.includes("/pending/"));
    expect(committed[committed.length - 1]).toBe("/t/state.json");
    expect(committed.filter((p) => p === "/t/state.json")).toHaveLength(1);
    const broken = memoryFs();
    const failing: ExportFs = { ...broken, write: async (p, t) => { if (p.endsWith("index.json")) throw new Error("disk full"); await broken.write(p, t); } };
    await expect(runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: failing })).rejects.toThrow("disk full");
    expect(broken.files.has("/t/state.json")).toBe(false);
  });

  it("drops held play that a lost run already released into the file, instead of counting it twice", async () => {
    const fs = memoryFs();
    const pending = memoryPending();
    const data = rowsOf(synthSessions(SAMPLE_GAME, 2, 35), T0);
    await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs, pending });
    const stale = structuredClone(pending.map.get("gamealpha1")!);
    const more = [...data, ...rowsOf(synthSessions(SAMPLE_GAME, 2, 36), T0 + 2 * DAY)];
    const r2 = await runExport({ source: sourceOf(more), dir: DIR, now: T0 + 3 * DAY, fs, pending });
    expect(r2.games).toEqual(["gamealpha1"]);
    // The release's private writes were lost: the store still holds the two sessions the file now has.
    pending.map.set("gamealpha1", stale);
    const third = [...more, ...rowsOf(synthSessions(SAMPLE_GAME, 3, 37), T0 + 4 * DAY)];
    const r3 = await runExport({ source: sourceOf(third), dir: DIR, now: T0 + 5 * DAY, fs, pending });
    expect(r3.problems.join(" ")).toMatch(/belong to an earlier release of its file; all of them are dropped, also of versions that were not released/);
    expect(parseGameSummary(JSON.parse(fs.files.get("/t/games/gamealpha1.json")!))!.fared.sessions).toBe(7);
  });

  it("stops at the row budget with the cursor on the last row read, and the next runs work the backlog off", async () => {
    const data = rowsOf(synthSessions(SAMPLE_GAME, 8, 38), T0);
    const fs = memoryFs();
    const budget = Math.ceil(data.length / 3);
    const r1 = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs, maxRows: budget, pageSize: 7 });
    expect(r1.more).toBe(true);
    expect(r1.read + r1.skipped).toBe(budget);
    expect(r1.cursor!.key).toBe(data[budget - 1]!.key);
    let runs = 1;
    for (;;) {
      const r = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs, maxRows: budget, pageSize: 7 });
      runs++;
      if (!r.more) break;
      expect(runs).toBeLessThan(10);
    }
    expect(runs).toBe(3);
    const ref = memoryFs();
    const whole = await runExport({ source: sourceOf(data), dir: DIR, now: T0 + DAY, fs: ref });
    expect(whole.more).toBe(false);
    expect(totalPlay(fs.files, DIR)).toEqual(totalPlay(ref.files, DIR));
  });

  it("are kept in dir/pending/ without a pending store, and left out of the index", async () => {
    const fs = memoryFs();
    const other = synthSessions(CITY, 5, 3);
    await runExport({ source: sourceOf(rowsOf([...of(0), ...other], T0)), dir: DIR, now: T0 + DAY, fs });
    expect(fs.files.has("/t/pending/gamealpha1.json")).toBe(true);
    expect(fs.files.has("/t/games/gamealpha1.json")).toBe(false);
    expect(fs.files.has("/t/games/citygame7.json")).toBe(true);
    expect(fs.files.get("/t/index.json")).not.toContain("gamealpha1");
    expect(fs.files.get("/t/calibration.json")!).not.toContain("gamealpha1");
    // citygame7 is listed (5 sessions, 5 people) at low confidence and, under the confidence floors, not used across games.
    expect(JSON.parse(fs.files.get("/t/index.json")!).games.map((g: { game: string; confidence: string }) => [g.game, g.confidence])).toEqual([["citygame7", "low"]]);
    expect(JSON.parse(fs.files.get("/t/calibration.json")!).games).toBe(0);
  });
});

describe("what the files may contain", () => {
  /** Strings the aggregator's and the contract's code contain: any non-input string in a file must come from there. */
  const here = dirname(fileURLToPath(import.meta.url));
  const code = [
    ...readdirSync(here).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "testing.ts" && f !== "samples.ts").map((f) => readFileSync(join(here, f), "utf8")),
    readFileSync(join(here, "../../../spec/src/telemetry.ts"), "utf8"),
  ].join("\n");
  /** Prose and times written by code from numbers. */
  const PROSE = new Set(["notes", "text", "generatedAt", "lastExportAt"]);

  function inputStrings(batches: TelemetryBatch[]): Set<string> {
    const out = new Set<string>();
    const walk = (v: unknown, key: string) => {
      if (key === "s") return;
      if (typeof v === "string") out.add(v);
      else if (Array.isArray(v)) v.forEach((x) => walk(x, ""));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add(k); walk(x, k); }
    };
    batches.forEach((b) => walk(b, ""));
    return out;
  }

  it("hold no session id and no string that is neither an input id or enum nor written by code", async () => {
    const batches = [...synthSessions(SAMPLE_GAME, 25, 31), ...synthSessions(CITY, 25, 32)];
    const sessionIds = new Set(batches.map((b) => b.s));
    const input = inputStrings(batches);
    const fs = memoryFs();
    const pending = memoryPending();
    await runExport({ source: sourceOf(rowsOf(batches, T0)), dir: DIR, now: T0 + 10 * DAY, fs, pending });
    const fromCode = (s: string) => /^[A-Za-z][A-Za-z0-9_]*$/.test(s) && code.includes(s);
    const allowed = (s: string): boolean => {
      if (s === "" || input.has(s) || /^-?[0-9.]+$/.test(s) || /^[.1-9]+$/.test(s) || /^[<0-9+-]+$/.test(s)) return true;
      // Composite keys and ids: "<quest>#<stage>", "<what>:<id>", "<cx>,<cy>", "<topic>.<subject>.<kind>".
      const parts = s.split(/[#:,@|.]/);
      if (parts.length > 1 && parts.every((p) => input.has(p) || /^[0-9]+$/.test(p) || fromCode(p))) return true;
      return fromCode(s);
    };
    const bad: string[] = [];
    const walk = (v: unknown, key: string, path: string) => {
      if (PROSE.has(key) || key === "cursor") return;
      if (typeof v === "string") { if (!allowed(v)) bad.push(`${path}=${v}`); }
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, key, `${path}[${i}]`));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if (!allowed(k)) bad.push(`${path}.${k}`); walk(x, k, `${path}.${k}`); }
    };
    expect(fs.files.size).toBeGreaterThan(4);
    for (const [path, text] of fs.files) {
      for (const id of sessionIds) expect(text).not.toContain(id);
      if (path.endsWith(".json")) walk(JSON.parse(text), "", path);
    }
    expect(bad).toEqual([]);
  });
});

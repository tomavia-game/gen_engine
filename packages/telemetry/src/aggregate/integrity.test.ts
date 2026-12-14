/**
 * Integrity of the fold against a hostile client (code review M1, M3, m1): one batch cannot
 * invent sessions, client grid shapes and coordinates cannot grow a game file without bound or
 * displace honest grids, and spec ids that are names of Object.prototype members fold like any
 * other id.
 */
import { describe, expect, it } from "vitest";
import { GameSummary, TelemetryBatch, type GameSpec, type TelemetryEvent } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { MAX_GUIDE_CELLS, MAX_HOT_CELLS, foldBatch, newGameAcc, type GameAcc } from "./acc";
import { baselineKey, type Baseline } from "./baseline";
import { BATCH_CAPS, allowedGridShape, closedSetFromSpec, sanitizeBatch } from "./closed";
import { memoryFs, runExport, utcDay, type ExportOptions } from "./export";
import { sampleStepKind } from "./samples";
import { summarizeGame } from "./summary";
import { getOwn } from "./util";
import { foldThrough, synthFromSpec, synthNewSender, synthSessions } from "./testing";

const NOW = Date.UTC(2026, 11, 14, 12);
const DIR = "/t";
const spec = FIXTURES.top_lanternfox!;
const WORLD = buildWorld(spec, spec.meta.seed);
const AREAS = Object.keys(WORLD.areas);
const SIZES = Object.fromEntries(Object.entries(WORLD.areas).map(([id, a]) => [id, { w: a.w, h: a.h }]));
const CLOSED = closedSetFromSpec(spec, AREAS, SIZES);
const AREA = AREAS[0]!;

interface Row { day: string; key: string; receivedAt: number; batch: unknown; newSender?: boolean }
function rowsOf(batches: { batch: unknown; newSender: boolean }[], start = NOW - 20 * 3_600_000): Row[] {
  return batches.map(({ batch, newSender }, i) => {
    const receivedAt = start + i * 10;
    return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#i${String(i).padStart(6, "0")}`, receivedAt, batch, newSender };
  });
}
const sourceOf = (rows: Row[]): ExportOptions["source"] => async (day, after, limit) =>
  rows.filter((r) => r.day === day && (after === null || r.key > after)).slice(0, limit) as never;
const honestRows = (bs: TelemetryBatch[]) => bs.map((batch) => ({ batch, newSender: synthNewSender(batch) }));

function header(game: string, seq: number, s = "integritysession0001") {
  return {
    v: 1 as const, s, g: game, gv: 1, seq, dev: "desktop" as const, inp: "keyboard" as const, kind: "top" as const,
    diff: "standard" as const, r: "2d" as const, played: 30, wall: 30,
  };
}

describe("M1: one batch cannot invent sessions", () => {
  const q = spec.quests[0]!.id;
  const boss = spec.bosses[0]!.id;

  it("the review's batch (seq 1, 240 begin) adds no session and no began", () => {
    const b: TelemetryBatch = { ...header("integrity01", 1), ev: Array.from({ length: 240 }, () => ({ e: "begin" as const, t: 1 })) };
    expect(TelemetryBatch.safeParse(b).success).toBe(true);
    const { batch, dropped } = sanitizeBatch(b, CLOSED);
    expect(batch.ev).toEqual([]);
    expect(dropped).toBe(240);
    const acc = newGameAcc("integrity01");
    foldBatch(acc, batch, { newSender: true });
    expect(acc.versions["1"]).toMatchObject({ ses: 0, began: 0, won: 0, lost: 0, people: 0 });
  });

  it("a seq 0 batch with 240 begin, 240 end won and 240 first reaches of one stage adds exactly one of each", () => {
    // 720 events is over the schema's 240, so this batch could not even arrive; the fold holds anyway.
    const ev: TelemetryEvent[] = [
      ...Array.from({ length: 240 }, () => ({ e: "begin" as const, t: 1 })),
      ...Array.from({ length: 240 }, () => ({ e: "stage" as const, t: 2, q, i: 0, k: "x", n: 1 })),
      ...Array.from({ length: 240 }, () => ({ e: "stage_done" as const, t: 3, q, i: 0, k: "x", dt: 5, falls: 0, n: 1 })),
      ...Array.from({ length: 240 }, (_x, n) => ({ e: "boss" as const, t: 4, ref: boss, n: 1 + (n % 3), r: "lost" as const, dt: 5, hp: 50 })),
      ...Array.from({ length: 240 }, () => ({ e: "quit" as const, t: 5, played: 10 })),
      ...Array.from({ length: 240 }, () => ({ e: "fall" as const, t: 6, a: AREA, x: 1, y: 1, by: "hazard" })),
      ...Array.from({ length: 240 }, () => ({ e: "end" as const, t: 7, r: "won" as const, played: 60, falls: 0 })),
    ];
    const { batch, dropped } = sanitizeBatch({ ...header("integrity02", 0), ev }, CLOSED);
    const count = (e: string) => batch.ev.filter((x) => x.e === e).length;
    expect([count("begin"), count("end"), count("stage"), count("stage_done"), count("boss"), count("quit"), count("fall")])
      .toEqual([1, 1, 1, 1, 3, 1, BATCH_CAPS.fall]);
    expect(dropped).toBe(ev.length - batch.ev.length);
    const acc = newGameAcc("integrity02");
    foldBatch(acc, batch, { newSender: true });
    const v = acc.versions["1"]!;
    expect(v).toMatchObject({ ses: 1, began: 1, won: 1, lost: 0, quits: 1, falls: BATCH_CAPS.fall });
    expect(v.stages[`${q}#0`]).toMatchObject({ reach: 1, done: 1 });
    expect(v.bosses[boss]!.at.slice(0, 3)).toEqual([1, 1, 1]);
  });

  it("quit and resume pairs cancel inside a batch; a resume of an earlier batch's quit counts once", () => {
    const ev: TelemetryEvent[] = [
      ...Array.from({ length: 5 }, () => ({ e: "resume" as const, t: 1, played: 10 })),
      ...Array.from({ length: 3 }, (): TelemetryEvent[] => [{ e: "quit", t: 2, played: 20 }, { e: "resume", t: 3, played: 20 }]).flat(),
      { e: "quit", t: 4, played: 30 },
    ];
    const acc = newGameAcc("integrity03");
    foldBatch(acc, sanitizeBatch({ ...header("integrity03", 2), ev }, CLOSED).batch);
    const v = acc.versions["1"]!;
    // One bare resume, three pairs, the last quit: net quits 1 - 1 = 0 against an earlier batch's quit.
    expect([v.resumes, v.quits]).toEqual([4, 4]);
  });

  it("won + lost is capped at began when summarised", () => {
    const acc = newGameAcc("integrity04");
    // Ends arrive in later batches without a begin (as from a session whose first batch was lost).
    foldThrough(acc, synthSessions(synthFromSpec("integrity04", spec, AREA, { areaSize: SIZES[AREA] }), 3, 5), CLOSED);
    for (let n = 1; n <= 10; n++) foldBatch(acc, sanitizeBatch({ ...header("integrity04", n), ev: [{ e: "end", t: 9, r: "won", played: 60, falls: 0 }] }, CLOSED).batch);
    const s = GameSummary.parse(summarizeGame(acc, NOW));
    expect(s.fared.wins).toBeLessThanOrEqual(s.fared.sessions);
    expect(s.all.wins).toBeLessThanOrEqual(s.all.sessions);
  });
});


describe("M3: grid shapes and positions are the recorder's", () => {
  it("a hostile day leaves the game file small, and honest heat still shows", async () => {
    const id = "hostileday01";
    const honest = synthFromSpec(id, spec, AREA, { areaSize: SIZES[AREA] });
    const honestBatches = synthSessions(honest, 20, 7);
    // Hostile: 3,000 invented sessions, each one batch with the worst allowed grid in every area
    // (as many distinct cells as the schema allows) and 12 stuck reports on distinct cells.
    const areas = AREAS.slice(0, 6);
    const hostile: TelemetryBatch[] = [];
    let cell = 0;
    for (let n = 0; n < 3_000; n++) {
      const grid = areas.map((a) => {
        const z = SIZES[a]!;
        const shape = allowedGridShape(z.w, z.h);
        const c: number[] = [];
        for (let i = 0; i < Math.min(600, shape.w * shape.h); i++) c.push((i + n) % (shape.w * shape.h), 10_000);
        return { a, ...shape, c };
      });
      const ev: TelemetryEvent[] = [{ e: "begin", t: 1 }];
      for (let k = 0; k < 12; k++, cell++) {
        const a = areas[cell % areas.length]!;
        const z = SIZES[a]!;
        const x = (cell * 8) % z.w;
        const y = (Math.floor((cell * 8) / z.w) * 8) % z.h;
        ev.push({ e: "stuck", t: 2, a, x, y, gx: (cell * 16) % z.w, gy: (cell * 24) % z.h, how: "wander", dt: 60 });
      }
      hostile.push({ ...header(id, 0, `hostileday${String(n).padStart(10, "0")}`), ev, grid });
    }
    for (const b of hostile.slice(0, 3)) expect(TelemetryBatch.safeParse(b).success).toBe(true);
    const fs = memoryFs();
    const rows = rowsOf([...honestRows(honestBatches), ...hostile.map((batch) => ({ batch, newSender: false }))]);
    const report = await runExport({ source: sourceOf(rows), dir: DIR, now: NOW, fs, closed: async () => CLOSED, pageSize: 5_000 });
    expect(report.games).toEqual([id]);
    const text = fs.files.get(`${DIR}/games/${id}.json`)!;
    const bytes = text.length;
    console.log(`[hostile day] ${hostile.length} hostile batches + ${honestBatches.length} honest: games/${id}.json is ${bytes} bytes`);
    expect(bytes).toBeLessThan(600_000);
    const acc = (JSON.parse(text) as { acc: GameAcc }).acc;
    const v = acc.versions["1"]!;
    for (const cells of Object.values(v.hot)) {
      expect(Object.keys(cells).length).toBeLessThanOrEqual(MAX_HOT_CELLS);
      for (const c of Object.values(cells)) expect(Object.keys(c.g).length).toBeLessThanOrEqual(MAX_GUIDE_CELLS);
    }
    // Every grid is the area's allowed shape, and every cell an honest session touched is there.
    for (const [a, g] of Object.entries(v.grid)) expect({ cs: g.cs, w: g.w, h: g.h }).toEqual(allowedGridShape(SIZES[a]!.w, SIZES[a]!.h));
    const g = v.grid[AREA]!;
    for (const b of honestBatches) for (let j = 0; j < b.grid![0]!.c.length; j += 2) expect(g.c[b.grid![0]!.c[j]!]).toBeGreaterThan(0);
    const sum = GameSummary.parse(JSON.parse(text));
    expect(sum.heat.find((h) => h.area === AREA)!.rows.join("")).toMatch(/[1-9]/);
  });

  it("a 1 by 1 grid for a real area is dropped; grids and positions of an area without a known size are dropped", () => {
    const b: TelemetryBatch = {
      ...header("integrity05", 0),
      ev: [{ e: "fall", t: 1, a: AREA, x: 1, y: 1, by: "hazard" }, { e: "stuck", t: 2, a: AREA, x: 1, y: 1, how: "idle", dt: 50 }],
      grid: [{ a: AREA, cs: 1, w: 1, h: 1, c: [0, 5] }],
    };
    expect(sanitizeBatch(b, CLOSED).batch.grid).toBeUndefined();
    const noSizes = closedSetFromSpec(spec, AREAS);
    const shape = allowedGridShape(SIZES[AREA]!.w, SIZES[AREA]!.h);
    const out = sanitizeBatch({ ...b, grid: [{ a: AREA, ...shape, c: [0, 5] }] }, noSizes);
    expect(out.batch.grid).toBeUndefined();
    expect(out.batch.ev).toEqual([]);
    expect(out.dropped).toBe(2);
  });
});

describe("m1: ids named like Object.prototype members", () => {
  /** The reference spec with a quest, a boss and an enemy named constructor, toString and valueOf, and a second quest named __proto__. */
  const weird: GameSpec = structuredClone(spec);
  weird.quests[0]!.id = "constructor";
  if (weird.quests[1]) weird.quests[1].id = "__proto__";
  weird.bosses[0]!.id = "toString";
  weird.enemies[0]!.id = "valueOf";
  const areaIds = [...AREAS, "constructor", "__proto__", "hasOwnProperty"];
  const sizes = { ...SIZES, constructor: { w: 40, h: 30 }, hasOwnProperty: { w: 40, h: 30 } };
  const closed = closedSetFromSpec(weird, areaIds, sizes);

  it("closed sets keep constructor, toString and valueOf and leave __proto__ out", () => {
    expect(Object.keys(closed.stages)).toContain("constructor");
    expect(Object.keys(closed.stages)).not.toContain("__proto__");
    expect(closed.areas).toContain("constructor");
    expect(closed.areas).not.toContain("__proto__");
    expect(closed.bosses).toContain("toString");
    expect(closed.causes).toContain("valueOf");
  });

  it("fold, write, read back, fold again, summarise, index, lessons and calibration without throwing and with the counts right", async () => {
    const games = ["constructor", "valueofgame1", "tostringgame1"];
    const synth = (g: string, seed: number, sessions: number) =>
      synthSessions(synthFromSpec(g, weird, "constructor", { areaSize: sizes.constructor, boss: { winP: 0.5 } }), sessions, seed);
    const first = games.flatMap((g, i) => synth(g, 300 + i, 12));
    const second = games.flatMap((g, i) => synth(g, 400 + i, 8));
    // A game under the floor in the first run (pending store), over it in the second.
    const late1 = synth("hasownproperty", 500, 2);
    const late2 = synth("hasownproperty", 501, 12);
    // Events naming __proto__ are dropped.
    const proto: TelemetryBatch = {
      ...header("valueofgame1", 3),
      ev: [
        { e: "stage", t: 1, q: "__proto__", i: 0, k: "x", n: 1 },
        { e: "fall", t: 1, a: "__proto__", x: 1, y: 1, by: "__proto__" },
        { e: "again", t: 1, what: "area", id: "__proto__", n: 2 },
      ],
    };
    const base: Baseline = { stages: {}, bosses: { toString: { attempts: 1, seconds: 30 } }, fallsPer10min: 0.5 };
    weird.quests.forEach((q) => q.stages.forEach((_s, i) => (base.stages[`${q.id}:${i}`] = 20)));
    const fs = memoryFs();
    const run = (batches: { batch: unknown; newSender: boolean }[], start: number) => runExport({
      source: sourceOf(rowsOf(batches, start)), dir: DIR, now: NOW, fs, closed: async () => closed,
      baselines: async (g, v) => (v === 1 && g ? base : null), stepKind: sampleStepKind,
      epochs: async () => [1],
    });
    const r1 = await run([...honestRows(first), ...honestRows(late1), { batch: proto, newSender: false }], NOW - 20 * 3_600_000);
    expect(r1.games).toEqual([...games].sort());
    expect(r1.pending).toEqual(["hasownproperty"]);
    expect(r1.dropped).toBe(3);
    const r2 = await run([...honestRows(second), ...honestRows(late2)], NOW - 10 * 3_600_000);
    expect(r2.games).toEqual([...games, "hasownproperty"].sort());

    // Counts: what an accumulator built directly from the same batches says.
    for (const g of games) {
      const direct = foldThrough(newGameAcc(g), [...first, ...second].filter((b) => b.g === g), closed);
      const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/${g}.json`)!));
      const acc = sum.acc as GameAcc;
      const v = acc.versions["1"]!;
      const d = direct.versions["1"]!;
      expect(v.began).toBe(20);
      expect(v.stages["constructor#0"]!.reach).toBe(d.stages["constructor#0"]!.reach);
      expect(v.stages["constructor#0"]!.reach).toBe(20);
      expect(Array.isArray(getOwn(v.bosses, "toString")!.at)).toBe(true);
      expect(getOwn(v.bosses, "toString")!.at).toEqual(getOwn(d.bosses, "toString")!.at);
      expect(getOwn(v.bosses, "toString")!.at[0]).toBeGreaterThan(0);
      // The file is parsed JSON (plain objects): read own entries only.
      const own = (r: object, k: string) => (Object.hasOwn(r, k) ? (r as Record<string, unknown>)[k] : undefined);
      expect(own(v.fallBy, "valueOf")).toBe(d.fallBy.valueOf);
      expect(own(v.fallArea, "constructor")).toBe(d.fallArea.constructor);
      expect(d.fallArea.constructor).toBeGreaterThan(0);
      expect(sum.bosses.map((b) => b.boss)).toEqual(["toString"]);
      expect(sum.stages.some((s) => s.quest === "constructor")).toBe(true);
    }
    expect(JSON.parse(fs.files.get(`${DIR}/games/hasownproperty.json`)!).acc.versions["1"].began).toBe(14);
    const index = JSON.parse(fs.files.get(`${DIR}/index.json`)!) as { games: { game: string }[] };
    expect(index.games.map((x) => x.game)).toEqual([...games, "hasownproperty"].sort());
    const cal = JSON.parse(fs.files.get(`${DIR}/calibration.json`)!) as { bosses: unknown[]; games: number };
    expect(cal.games).toBe(4);
    expect(cal.bosses.length).toBeGreaterThan(0);
    expect(fs.files.get(`${DIR}/lessons.json`)).toBeDefined();
    for (const text of fs.files.values()) expect(text).not.toContain("__proto__");
    // A baseline lookup for a boss called toString finds the baseline's own entry only.
    expect(baselineKey("constructor", 1)).toBe("constructor@1");
  });
});

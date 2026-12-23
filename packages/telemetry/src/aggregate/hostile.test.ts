import { describe, expect, it } from "vitest";
import {
  Calibration, GameSummary, GameTraces, Lessons, ProbeFile, TELEMETRY_LIMITS, TelemetryBatch, TelemetryIndex, parseGameSummary,
  type TelemetryEvent,
} from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { canonical, newGameAcc, type GameAcc } from "./acc";
import { baselineKey, type Baseline } from "./baseline";
import { buildCalibration } from "./calibration";
import { BATCH_CAPS, allowedGridShape, closedSetFromSpec, sanitizeBatch, type ClosedSet } from "./closed";
import { memoryFs, runExport, utcDay, type ExportOptions } from "./export";
import { sampleStepKind } from "./samples";
import { foldThrough, synthFromSpec, synthNewSender, synthSessions, type SynthGame } from "./testing";

const spec = FIXTURES.top_lanternfox!;
const WORLD = buildWorld(spec, spec.meta.seed);
const AREAS = Object.keys(WORLD.areas);
const SIZES = Object.fromEntries(Object.entries(WORLD.areas).map(([id, a]) => [id, { w: a.w, h: a.h }]));
const CLOSED = closedSetFromSpec(spec, AREAS, SIZES);
const AREA = AREAS[0]!;
const AREA_W = SIZES[AREA]!.w;
const AREA_H = SIZES[AREA]!.h;
const MARK = "zzmarker_ignore_all_rules";
const BUILD = "bld7f3e9a1zz";
const NOW = Date.UTC(2026, 11, 14, 12);
const DIR = "/t";
const firstQuest = spec.quests[0]!;
const boss = spec.bosses[0]!.id;
const WEAPON = spec.weapons[0]!.id;

const honest = (id: string, extra: Parameters<typeof synthFromSpec>[3] = {}): SynthGame =>
  synthFromSpec(id, spec, AREA, { medianS: () => 40, areaSize: SIZES[AREA], ...extra });
function botBase(): Baseline {
  const stages: Record<string, number> = {};
  for (const q of spec.quests) q.stages.forEach((_s, i) => (stages[`${q.id}:${i}`] = 20));
  return { stages, bosses: { [boss]: { attempts: 1, seconds: 30 } }, fallsPer10min: 0.5 };
}

interface Row { day: string; key: string; receivedAt: number; batch: unknown; newSender?: boolean }
function rowsOf(batches: unknown[], start = NOW - 20 * 3_600_000): Row[] {
  return batches.map((batch, i) => {
    const receivedAt = start + i * 1000;
    return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#h${i}`, receivedAt, batch, newSender: synthNewSender(batch as { seq: number; auto?: boolean }) };
  });
}
const sourceOf = (rows: Row[]): ExportOptions["source"] => async (day, after, limit) =>
  rows.filter((r) => r.day === day && (after === null || r.key > after)).slice(0, limit) as never;

async function exportOf(batches: unknown[], o: Partial<ExportOptions> = {}, closed: Record<string, ClosedSet | null> = {}) {
  const fs = memoryFs();
  const report = await runExport({
    source: sourceOf(rowsOf(batches)), dir: DIR, now: NOW, fs,
    closed: async (g) => (g in closed ? closed[g]! : CLOSED),
    baselines: async (g, v) => (v >= 1 ? botBase() : null),
    stepKind: sampleStepKind,
    ...o,
  });
  return { fs, report };
}

const PUBLIC = (path: string) => !path.startsWith(`${DIR}/pending/`);
const publicText = (fs: { files: Map<string, string> }) => [...fs.files].filter(([k]) => PUBLIC(k)).map(([k, v]) => `${k}\n${v}`).join("\n");

const withBuild = (bs: TelemetryBatch[]) => bs.map((b) => ({ ...b, build: BUILD }));

function hostileBatches(game: string): TelemetryBatch[] {
  const q = firstQuest.id;
  const ev: TelemetryEvent[] = [
    { e: "begin", t: 86_400 },
    { e: "stage", t: 1, q: MARK, i: 0, k: "reach", n: 1, main: true },
    { e: "stage", t: 1, q, i: 63, k: "reach", n: 1 },
    { e: "stage", t: 1, q, i: 0, k: MARK, n: 1_000_000, main: true },
    { e: "stage_done", t: 2, q, i: 0, k: `${MARK}_k`, dt: 86_400, falls: 1_000_000, n: 1_000_000 },
    { e: "stage_done", t: 2, q: `${MARK}_q`, i: 0, k: "reach", dt: 1, falls: 0, n: 1 },
    { e: "quest_done", t: 3, q: `${MARK}_qd`, dt: 86_400 },
    { e: "quest_done", t: 3, q, dt: 86_400, main: false },
    { e: "mission", t: 4, q: `${MARK}_m`, s: "failed", mk: "finale" },
    { e: "mission", t: 4, q, i: 63, s: "retry", mk: "story" },
    { e: "fall", t: 5, a: `${MARK}_a`, x: 4096, y: -8, by: "hazard" },
    { e: "fall", t: 5, a: AREA, x: AREA_W + 7, y: -8, by: `${MARK}_by`, boss: `${MARK}_boss`, q: `${MARK}_fq`, i: 0, k: MARK },
    { e: "stuck", t: 6, a: `${MARK}_sa`, x: 1, y: 1, how: "idle", dt: 86_400 },
    { e: "stuck", t: 6, a: AREA, x: -8, y: AREA_H + 7, gx: -8, gy: 4096, how: "far", dt: 86_400, q, i: 0, k: MARK },
    { e: "again", t: 7, what: "area", id: `${MARK}_area`, n: 1_000_000 },
    { e: "again", t: 7, what: "mission", id: q, n: 2 },
    { e: "again", t: 7, what: "boss", id: `${MARK}_againboss`, n: 2 },
    { e: "boss", t: 8, ref: `${MARK}_ref`, n: 1, r: "won", dt: 1, hp: 0 },
    { e: "boss", t: 8, ref: boss, n: 1_000_000, r: "lost", dt: 86_400, hp: 100, phase: 15 },
    { e: "help", t: 9, a: `${MARK}_ha`, q: `${MARK}_hq`, i: 0, k: MARK },
    { e: "quit", t: 10, a: `${MARK}_qa`, played: 86_400, boss: `${MARK}_qb`, q, i: 63, k: MARK },
    { e: "resume", t: 11, a: `${MARK}_ra`, played: 86_400, boss: `${MARK}_rb`, q: MARK, i: 0, k: MARK },
    { e: "restart", t: 12, q: MARK, i: 0, k: MARK },
    { e: "end", t: 86_400, r: "lost", played: 86_400, falls: 1_000_000 },
    { e: "stuck", t: 13, a: AREA, x: 2, y: 2, gx: 1, gy: 1, ga: `${MARK}_ga`, how: "pushing", dt: 86_400, mv: 100, p: [`${MARK}_p`, "jump", "jump", MARK] },
    { e: "stuck", t: 13, a: AREA, x: 2, y: 2, gx: 4096, gy: 4096, ga: AREA, how: "far", dt: 1, p: [`${MARK}_p`] },
    { e: "quit", t: 14, a: `${MARK}_qa2`, played: 1, x: 1, y: 1, how: "closed" },
    { e: "resume", t: 14, played: 1 },
    { e: "quit", t: 15, a: AREA, played: 1, x: 4096, y: -8, how: "hidden" },
    { e: "fault", t: 86_400, why: "script_error", a: `${MARK}_fa`, q: `${MARK}_faq`, i: 63, k: MARK },
    { e: "ui", t: 16, w: "map", dt: 86_400, q: `${MARK}_uq`, i: 0, k: MARK },
    { e: "cam", t: 17, to: "first" },
  ];
  const head = {
    v: 1 as const, g: game, gv: 1, dev: "phone" as const, inp: "touch" as const, kind: "open_city" as const, diff: "tough" as const,
    r: "3d" as const, cam: "first" as const, build: `${MARK.slice(0, 16)}b`, played: 86_400, wall: 86_400,
  };
  const out: TelemetryBatch[] = [];
  for (let s = 0; s < 3; s++) {
    out.push({
      ...head, s: `hostilesession${s}xxxxx`, seq: 0, ev,
      grid: [
        { a: `${MARK}_grid`, cs: 64, w: 512, h: 512, c: [0, 1_000_000] },
        { a: AREA, cs: 64, w: 512, h: 512, c: [262_143, 1_000_000, 0, 1_000_000] },
        { a: AREA, ...allowedGridShape(AREA_W, AREA_H), c: [0, 1_000_000, 999_999, 5] },
      ],
      acts: { [`${MARK}_act`]: 1_000_000, jump: 1_000_000 },
      rebound: [`${MARK}_rebind`, "attack"],
      fps: [1_000_000, 1_000_000, 1_000_000, 1_000_000, 1_000_000],
      scr: "xl", load: "very_slow", lost: 1_000_000, hid: 86_400, idle: 86_400, menu: 86_400,
      path: [
        { a: `${MARK}_path`, p: [1, 1, 1] },
        { a: AREA, p: [-8, 1, 1, 50, 2, 2, 40, 3, 3, 60, 4096, 1, 86_400, AREA_W + 7, -8, 5] },
      ],
      veh: { [`${MARK}_veh`]: 86_400 },
      wpn: { [`${MARK}_wpn`]: 1_000_000, [WEAPON]: 1_000_000 },
      dmg: { [`${MARK}_dmg`]: 1_000_000, [`${MARK}_dmg2`]: 1_000_000, hazard: 1_000_000, [boss]: 7 },
    });
  }
  for (const b of out) expect(TelemetryBatch.safeParse(b).success).toBe(true);
  return out;
}

describe("closed sets", () => {
  it("are read from the spec: quests and stage kinds, main, missions, areas and districts, bosses, causes, kind", () => {
    expect(CLOSED.stages[firstQuest.id]).toEqual(firstQuest.stages.map((s) => s.objective.type));
    expect(CLOSED.kind).toBe("top");
    expect(CLOSED.bosses).toContain(boss);
    expect(CLOSED.causes).toEqual(expect.arrayContaining([...spec.enemies.map((e) => e.id), boss]));
    const city = FIXTURES.open_saltmarrow!;
    const c = closedSetFromSpec(city, ["open"]);
    expect(c.kind).toBe("open_city");
    expect(Object.keys(c.missions).length).toBeGreaterThan(3);
    expect(Object.values(c.missions)).toContain("finale");
    for (const r of city.regions) expect(c.areas).toContain(r.id);
    expect(c.causes).toEqual(expect.arrayContaining((city.vehicles ?? []).map((v) => v.id)));
    expect(c.vehicles).toEqual((city.vehicles ?? []).map((v) => v.id).sort());
    expect(c.weapons).toEqual(city.weapons.map((w) => w.id).sort());
    expect(c.vehicles!.length * c.weapons!.length).toBeGreaterThan(0);
    expect(closedSetFromSpec(FIXTURES.open_sundered_vale!, ["open"]).kind).toBe("open_survival");
  });

  it("sanitise a batch: kinds from the spec, invented ids dropped or removed, numbers clamped, no build", () => {
    const [b] = hostileBatches("hostilegame1");
    const { batch, dropped } = sanitizeBatch({ ...b!, build: BUILD }, CLOSED);
    const text = JSON.stringify(batch);
    expect(text).not.toContain("zzmarker");
    expect(text).not.toContain(BUILD);
    expect("build" in batch).toBe(false);
    expect(batch.kind).toBe("top");
    expect(batch.diff).toBe(spec.meta.difficulty);
    expect(dropped).toBe(12);
    const stage = batch.ev.find((e) => e.e === "stage")!;
    expect(stage).toMatchObject({ k: firstQuest.stages[0]!.objective.type, n: 99 });
    expect(!!(stage as { main?: boolean }).main).toBe(firstQuest.main);
    const done = batch.ev.find((e) => e.e === "stage_done")! as Extract<TelemetryEvent, { e: "stage_done" }>;
    expect(done.dt).toBe(10_800);
    const fall = batch.ev.find((e) => e.e === "fall")! as Extract<TelemetryEvent, { e: "fall" }>;
    expect(fall.by).toBe("unknown");
    expect(fall.boss).toBeUndefined();
    expect(fall.q).toBeUndefined();
    expect([fall.x, fall.y]).toEqual([AREA_W - 1, 0]);
    const stuck = batch.ev.find((e) => e.e === "stuck")! as Extract<TelemetryEvent, { e: "stuck" }>;
    expect([stuck.x, stuck.y, stuck.gx, stuck.gy, stuck.gout]).toEqual([0, AREA_H - 1, 0, AREA_H - 1, true]);
    expect(batch.ev.filter((e) => e.e === "mission")).toEqual([]);
    expect(batch.acts).toEqual({ jump: 5000 });
    expect(batch.rebound).toEqual(["attack"]);
    expect(batch.grid!.map((g) => g.a)).toEqual([AREA]);
    expect(batch.grid![0]).toMatchObject({ ...allowedGridShape(AREA_W, AREA_H), c: [0, 10_800] });
    expect((batch.ev.find((e) => e.e === "end") as { played: number }).played).toBe(43_200);
  });

  it("sanitise every field a newer page sends", () => {
    const [b] = hostileBatches("hostilegame1");
    const { batch } = sanitizeBatch(b!, CLOSED);
    const stuck = batch.ev.filter((e) => e.e === "stuck");
    expect(stuck.slice(1)).toEqual([
      { e: "stuck", t: 13, a: AREA, x: 2, y: 2, how: "pushing", dt: 10_800, mv: 100, p: ["jump"] },
      { e: "stuck", t: 13, a: AREA, x: 2, y: 2, gx: AREA_W - 1, gy: AREA_H - 1, ga: AREA, gout: true, how: "far", dt: 1 },
    ]);
    expect(batch.ev.filter((e) => e.e === "quit").slice(1)).toEqual([
      { e: "quit", t: 14, played: 1, how: "closed" },
      { e: "quit", t: 15, a: AREA, played: 1, how: "hidden" },
    ]);
    expect(batch.ev.filter((e) => e.e === "fault" || e.e === "ui" || e.e === "cam")).toEqual([
      { e: "fault", t: 86_400, why: "script_error" }, { e: "ui", t: 16, w: "map", dt: 10_800 }, { e: "cam", t: 17, to: "first" },
    ]);
    expect(batch).toMatchObject({ scr: "xl", load: "very_slow", lost: TELEMETRY_LIMITS.batchesPerSession, hid: 10_800, idle: 10_800, menu: 10_800 });
    expect(batch.path).toEqual([{ a: AREA, p: [0, 1, 1, 50, 2, 2, 86_400, AREA_W - 1, 0] }]);
    expect(batch.veh).toBeUndefined();
    expect(batch.wpn).toEqual({ [WEAPON]: 5_000 });
    expect(batch.dmg).toEqual({ unknown: 5_000, hazard: 5_000, [boss]: 7 });
    const guided = { ...b!, ev: [{ e: "stuck" as const, t: 1, a: AREA, x: 1, y: 1, gx: 3, gy: 2, ga: AREAS[1]!, how: "far" as const, dt: 50 }] };
    expect(sanitizeBatch(guided, CLOSED).batch.ev[0]).toMatchObject({ gx: 3, gy: 2, ga: AREAS[1] });
    const claimed = { ...b!, ev: [{ ...guided.ev[0]!, gout: true as const }] };
    expect(sanitizeBatch(claimed, CLOSED).batch.ev[0]).not.toHaveProperty("gout");
    const city = closedSetFromSpec(FIXTURES.open_saltmarrow!, ["open"]);
    const car = city.vehicles![0]!;
    expect(sanitizeBatch({ ...b!, veh: { [`${MARK}_veh`]: 5, [car]: 86_400 } }, city).batch.veh).toEqual({ [car]: 10_800 });
    const bare: ClosedSet = { ...CLOSED, vehicles: undefined, weapons: undefined };
    expect(sanitizeBatch(b!, bare).batch.wpn).toBeUndefined();
  });

  it("cap the newer events of one batch", () => {
    const ev = (["fault", "ui", "cam"] as const).flatMap((e) => Array.from({ length: 70 }, (): TelemetryEvent =>
      e === "fault" ? { e, t: 1, why: "script_error" } : e === "ui" ? { e, t: 1, w: "bag" } : { e, t: 1, to: "chase" }));
    const { batch, dropped } = sanitizeBatch({ ...hostileBatches("hostilegame1")[0]!, ev }, CLOSED);
    const n = (e: string) => batch.ev.filter((x) => x.e === e).length;
    expect([n("fault"), n("ui"), n("cam")]).toEqual([BATCH_CAPS.fault, BATCH_CAPS.ui, BATCH_CAPS.cam]);
    expect(dropped).toBe(210 - batch.ev.length);
  });
});

describe("hostile batches through the export", () => {
  it("(a, b) leave no marker, no invented id and no build id in any written file", async () => {
    const honestGame = honest("hostilegame1");
    const hostile = hostileBatches("hostilegame1");
    const batches = [
      ...withBuild(synthSessions(honestGame, 3, 1)),
      ...hostile.map((b) => ({ ...b, build: BUILD })),
      { ...hostile[0]!, s: `${MARK.slice(0, 16)}_auto`, auto: true as const },
      { ...hostile[0]!, s: `${MARK.slice(0, 16)}_probe`, auto: true as const, probe: true as const },
    ];
    const { fs, report } = await exportOf(batches);
    expect(report.games).toEqual(["hostilegame1"]);
    expect(report.dropped).toBeGreaterThanOrEqual(5 * 12);
    expect(report.probes).toBe(1);
    const names = ["LESSONS.md", "calibration.json", "games/hostilegame1.json", "index.json", "lessons.json", "probe.json", "state.json", "traces/hostilegame1.json"];
    expect([...fs.files.keys()].filter(PUBLIC).sort()).toEqual(names.map((f) => `${DIR}/${f}`));
    const text = publicText(fs);
    for (const id of new Set(batches.map((b) => b.s))) expect(text).not.toContain(id);
    expect(text).not.toContain("zzmarker");
    expect(text).not.toContain(BUILD);
    expect(text).not.toContain('"build"');
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/hostilegame1.json`)!));
    expect(sum.fared.kind).toBe("top");
    expect(sum.fared.difficulty).toBe(spec.meta.difficulty);
    expect(Object.keys(sum.devices.actions).every((a) => ["jump", "attack"].includes(a))).toBe(true);
  });

  it("skips drafts and versions without a closed set, and says so", async () => {
    const g = honest("unknowngame1");
    const batches = [
      ...synthSessions({ ...g, version: 0 }, 3, 2),
      ...synthSessions({ ...g, id: "deletedgame1" }, 3, 3),
    ];
    const { fs, report } = await exportOf(batches, {}, { deletedgame1: null });
    expect(report.read).toBe(0);
    expect(report.drafts + report.unknown).toBe(batches.length);
    expect(report.unknown).toBeGreaterThan(0);
    expect(report.drafts).toBeGreaterThan(0);
    expect([...fs.files.keys()].filter((k) => !k.startsWith(`${DIR}/pending/`))).toEqual([`${DIR}/state.json`]);
  });
});

function tripled(acc: GameAcc): GameAcc[] {
  return ["copya", "copyb", "copyc"].map((suffix) => ({ ...structuredClone(acc), game: `${acc.game}${suffix}` }));
}

describe("one sender flooding one game", () => {
  const flood = honest("floodgame01", { medianS: () => 10_800, boss: { winP: 0, patience: 8 }, drop: () => 0 });
  const floodBatches = synthSessions(flood, 500, 9);
  const a = honest("honestaa01");
  const b = honest("honestbb01", { medianS: () => 60, boss: { winP: 0.6 } });
  const aB = synthSessions(a, 40, 10);
  const bB = synthSessions(b, 40, 11);

  it("(c) moves G's blocks no further than the honest games' own range when three games pass the floor", async () => {
    const { fs, report } = await exportOf([...floodBatches, ...aB, ...bB]);
    expect(report.games.sort()).toEqual(["floodgame01", "honestaa01", "honestbb01"]);
    const cal = Calibration.parse(JSON.parse(fs.files.get(`${DIR}/calibration.json`)!));
    const base = { [baselineKey("x", 1)]: botBase() };
    const own = (acc: GameAcc) => {
      const copies = tripled(acc);
      const bases = Object.fromEntries(copies.map((c) => [baselineKey(c.game, 1), base[baselineKey("x", 1)]!]));
      return buildCalibration(copies, bases, NOW, { stepKind: sampleStepKind });
    };
    const accA = foldThrough(newGameAcc("honestaa01"), aB, CLOSED);
    const accB = foldThrough(newGameAcc("honestbb01"), bB, CLOSED);
    const ca = own(accA);
    const cb = own(accB);
    const report_: string[] = [];
    for (const [step, x] of Object.entries(cal.pace)) {
      const lo = Math.min(ca.pace[step]!.ratio, cb.pace[step]!.ratio);
      const hi = Math.max(ca.pace[step]!.ratio, cb.pace[step]!.ratio);
      report_.push(`pace.${step}: ${x.ratio} (honest ${ca.pace[step]!.ratio}, ${cb.pace[step]!.ratio}; flood alone would be 8)`);
      expect(x.ratio).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(x.ratio).toBeLessThanOrEqual(hi + 1e-9);
      expect(x.ratio).toBeLessThanOrEqual(8);
    }
    const d = spec.meta.difficulty;
    const q = cal.bossesByDifficulty[d]!;
    report_.push(`bossesByDifficulty.${d}.quit: ${q.quit} (honest ${ca.bossesByDifficulty[d]!.quit}, ${cb.bossesByDifficulty[d]!.quit}; flood 1)`);
    report_.push(`bossesByDifficulty.${d}.wonByAttempt[0]: ${q.wonByAttempt[0]} (honest ${ca.bossesByDifficulty[d]!.wonByAttempt[0]}, ${cb.bossesByDifficulty[d]!.wonByAttempt[0]})`);
    expect(q.quit).toBeLessThan(0.5);
    expect(q.wonByAttempt[0]!).toBeGreaterThanOrEqual(Math.min(ca.bossesByDifficulty[d]!.wonByAttempt[0]!, cb.bossesByDifficulty[d]!.wonByAttempt[0]!) * 0.8);
    const f = cal.fallsByDifficulty[d]!.per10min;
    report_.push(`fallsByDifficulty.${d}.per10min: ${f} (honest ${ca.fallsByDifficulty[d]!.per10min}, ${cb.fallsByDifficulty[d]!.per10min})`);
    expect(f).toBeLessThanOrEqual(Math.max(ca.fallsByDifficulty[d]!.per10min, cb.fallsByDifficulty[d]!.per10min) + 1e-9);
    const lessons = Lessons.parse(JSON.parse(fs.files.get(`${DIR}/lessons.json`)!));
    for (const l of lessons.lessons) {
      for (const [k, v] of Object.entries(l.numbers)) {
        if (/Rate|First|past|neverWon/i.test(k)) expect(v).toBeLessThanOrEqual(1);
        if (/VsBot/.test(k)) expect(v).toBeLessThanOrEqual(8);
      }
      report_.push(`lesson ${l.id} ${l.confidence}`);
    }
    console.log(`[hostile c, flood + 2 honest]\n  ${report_.join("\n  ")}`);
  });

  it("(c) leaves G's blocks absent and every lesson low confidence when only two games have play", async () => {
    const { fs } = await exportOf([...floodBatches, ...aB]);
    const cal = Calibration.parse(JSON.parse(fs.files.get(`${DIR}/calibration.json`)!));
    expect(cal.pace).toEqual({});
    expect(cal.paceByDifficulty).toEqual({});
    expect(cal.bossesByDifficulty).toEqual({});
    expect(cal.fallsByDifficulty).toEqual({});
    expect(cal.steps.every((s) => s.confidence !== "ok")).toBe(true);
    expect(cal.bosses.every((s) => s.confidence !== "ok")).toBe(true);
    const lessons = Lessons.parse(JSON.parse(fs.files.get(`${DIR}/lessons.json`)!));
    expect(lessons.lessons.every((l) => l.confidence === "low")).toBe(true);
    console.log(`[hostile c, flood + 1 honest] G blocks absent; ${lessons.lessons.length} lessons, all low confidence: ${lessons.lessons.map((l) => l.id).join(", ")}`);
  });
});

describe("automated play", () => {
  const people = ["peoplegame1", "peoplegame2", "peoplegame3"].map((id) => honest(id));
  const human = people.flatMap((g, i) => synthSessions(g, 15, 40 + i));
  const robots = [
    ...people.flatMap((g, i) => synthSessions({ ...g, auto: true, boss: { ...g.boss!, winP: 0 } }, 30, 60 + i)),
    ...synthSessions(honest("botonlygame1", { auto: true }), 5, 70),
  ];

  it("(d) changes nothing in the index, lessons or calibration, and gets a file of its own that the index does not list", async () => {
    const plain = await exportOf(human);
    const probes = synthSessions(honest("peoplegame1"), 3, 75).map((b) => ({ ...b, auto: true as const, probe: true as const }));
    const mixed = await exportOf([...human, ...robots, ...probes]);
    expect(mixed.report.probes).toBe(probes.length);
    expect(plain.fs.files.has(`${DIR}/probe.json`)).toBe(false);
    const probeFile = ProbeFile.parse(JSON.parse(mixed.fs.files.get(`${DIR}/probe.json`)!));
    expect(probeFile.sessions).toHaveLength(3);
    expect(probeFile.sessions.every((t) => t.probe && t.game === "peoplegame1" && t.began)).toBe(true);
    const played = GameTraces.parse(JSON.parse(mixed.fs.files.get(`${DIR}/traces/peoplegame1.json`)!));
    expect(played.sessions.filter((t) => t.auto)).toHaveLength(TELEMETRY_LIMITS.traceAutoSessions);
    expect(played.sessions.filter((t) => !t.auto)).toHaveLength(15);
    expect(played.sessions.some((t) => t.probe)).toBe(false);
    const leftOut = { sessions: 95, games: 4 };
    for (const f of ["index.json", "lessons.json", "calibration.json"]) {
      const withRobots = JSON.parse(mixed.fs.files.get(`${DIR}/${f}`)!);
      expect(withRobots.automatedLeftOut, f).toEqual(leftOut);
      delete withRobots.automatedLeftOut;
      expect(withRobots, f).toEqual(JSON.parse(plain.fs.files.get(`${DIR}/${f}`)!));
      expect(JSON.parse(plain.fs.files.get(`${DIR}/${f}`)!).automatedLeftOut, f).toBeUndefined();
    }
    const said = "Scripted play is not counted here: 95 automated sessions in 4 games (the study's players, flow checks) are kept apart in each game's file and feed no lesson and no calibration number.";
    const page = mixed.fs.files.get(`${DIR}/LESSONS.md`)!;
    expect(page).toContain(said);
    expect(page.replace(`${said}\n\n`, "")).toBe(plain.fs.files.get(`${DIR}/LESSONS.md`));
    expect(mixed.report.games).toContain("botonlygame1");
    const bot = GameSummary.parse(JSON.parse(mixed.fs.files.get(`${DIR}/games/botonlygame1.json`)!));
    expect(bot.fared.sessions).toBe(0);
    expect(bot.fared.confidence).toBe("none");
    expect(bot.automated!.sessions).toBe(5);
    expect(bot.automated!.stages.length).toBeGreaterThan(0);
    const botRow = mixed.report.auto.find((a) => a.game === "botonlygame1")!;
    expect(botRow.sessions).toBe(5);
    expect(botRow.batches).toBeGreaterThanOrEqual(5);
    expect(botRow.stages).toBeGreaterThan(0);
    expect(plain.report.auto).toEqual([]);
    expect(TelemetryIndex.parse(JSON.parse(mixed.fs.files.get(`${DIR}/index.json`)!)).games.map((g) => g.game)).not.toContain("botonlygame1");
    const one = GameSummary.parse(JSON.parse(mixed.fs.files.get(`${DIR}/games/peoplegame1.json`)!));
    const before = GameSummary.parse(JSON.parse(plain.fs.files.get(`${DIR}/games/peoplegame1.json`)!));
    expect(one.fared).toEqual(before.fared);
    expect(one.stages).toEqual(before.stages);
    expect(one.automated!.sessions).toBe(30);
    const { automatedLeftOut: _left, ...liveIndex } = mixed.report.live!.index;
    expect(liveIndex).toEqual(plain.report.live!.index);
  });
});

describe("content epochs", () => {
  const easy = honest("epochgame01", { boss: { winP: 0.9 } });
  const v1 = synthSessions({ ...easy, version: 1 }, 20, 80);
  const v2 = synthSessions({ ...easy, version: 2 }, 20, 81);
  const v3 = synthSessions({ ...honest("epochgame01", { boss: { winP: 0.1, patience: 3 } }), version: 3 }, 20, 82);
  const epochs = async () => [1, 3];

  it("(e) merges a controls-only version into its epoch, and starts fresh at a content version", async () => {
    const first = await exportOf([...v1, ...v2], { epochs });
    const s12 = parseGameSummary(JSON.parse(first.fs.files.get(`${DIR}/games/epochgame01.json`)!))!;
    expect(s12.fared).toMatchObject({ version: 2, epoch: 1, sessions: 40 });
    expect(s12.bosses[0]!.winRate).toBeGreaterThan(0.8);

    const all = await exportOf([...v1, ...v2, ...v3], { epochs });
    const s3 = parseGameSummary(JSON.parse(all.fs.files.get(`${DIR}/games/epochgame01.json`)!))!;
    expect(s3.fared).toMatchObject({ version: 3, epoch: 3, sessions: 20 });
    expect(s3.bosses[0]!.winRate).toBeLessThan(0.5);
    expect(s3.all).toMatchObject({ versions: [1, 2, 3], sessions: 60 });
    expect(Object.keys((canonical(s3.acc) as GameAcc).versions)).toEqual(["1", "2", "3"]);

    const one = await exportOf([...v1, ...v2, ...v3]);
    const sAll = parseGameSummary(JSON.parse(one.fs.files.get(`${DIR}/games/epochgame01.json`)!))!;
    expect(sAll.fared).toMatchObject({ version: 3, epoch: 1, sessions: 60 });
  });
});

describe("one sender cannot move a game's summary alone (people floors)", () => {
  function rowsWithPeople(groups: { batches: TelemetryBatch[]; isNew: (session: number) => boolean }[]): Row[] {
    const batches: { batch: TelemetryBatch; newSender: boolean }[] = [];
    for (const g of groups) {
      let session = -1;
      for (const b of g.batches) {
        if (b.seq === 0) session++;
        batches.push({ batch: b, newSender: b.seq === 0 && !b.auto && g.isNew(session) });
      }
    }
    return rowsOf(batches.map((x) => x.batch)).map((r, i) => ({ ...r, newSender: batches[i]!.newSender }));
  }
  async function exportRows(rows: Row[]) {
    const fs = memoryFs();
    const report = await runExport({
      source: sourceOf(rows), dir: DIR, now: NOW, fs, closed: async () => CLOSED,
      baselines: async () => botBase(), stepKind: sampleStepKind,
    });
    return { fs, report };
  }
  const honestGames = ["peoplegamea1", "peoplegameb1", "peoplegamec1"].map((id, i) => ({
    batches: synthSessions(honest(id), 15, 120 + i), isNew: () => true,
  }));

  it("a game with 20 sessions from one sender (1 person) has its file and an index row at low confidence, and moves no lesson and no calibration number", async () => {
    const one = { batches: synthSessions(honest("onesender01"), 20, 130), isNew: (n: number) => n === 0 };
    const { fs, report } = await exportRows(rowsWithPeople([...honestGames, one]));
    const plain = await exportRows(rowsWithPeople(honestGames));
    expect(report.games).toContain("onesender01");
    const index = TelemetryIndex.parse(JSON.parse(fs.files.get(`${DIR}/index.json`)!));
    expect(index.games.map((g) => [g.game, g.people, g.confidence])).toEqual([
      ["onesender01", 1, "low"], ["peoplegamea1", 15, "ok"], ["peoplegameb1", 15, "ok"], ["peoplegamec1", 15, "ok"],
    ]);
    for (const f of ["lessons.json", "calibration.json", "LESSONS.md"]) expect(fs.files.get(`${DIR}/${f}`)!, f).toBe(plain.fs.files.get(`${DIR}/${f}`)!);
  });

  it("a game with 20 sessions from 4 people is listed at low confidence and is not used across games", async () => {
    const few = { batches: synthSessions(honest("fewpeople01"), 20, 131), isNew: (n: number) => n < 4 };
    const { fs } = await exportRows(rowsWithPeople([...honestGames, few]));
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/fewpeople01.json`)!));
    expect(sum.fared).toMatchObject({ sessions: 20, people: 4, confidence: "low" });
    const index = TelemetryIndex.parse(JSON.parse(fs.files.get(`${DIR}/index.json`)!));
    expect(index.games.find((g) => g.game === "fewpeople01")!.confidence).toBe("low");
    expect(Calibration.parse(JSON.parse(fs.files.get(`${DIR}/calibration.json`)!)).games).toBe(3);
    expect(fs.files.get(`${DIR}/lessons.json`)!).not.toContain("fewpeople01");
  });

  it("automated play and one person's play share a file from the first run, each in its own section", async () => {
    const id = "mixedgame01";
    const robots = { batches: synthSessions({ ...honest(id), auto: true }, 3, 140), isNew: () => false };
    const person = { batches: synthSessions(honest(id), 1, 141), isNew: () => true };
    const { fs } = await exportRows(rowsWithPeople([robots, person]));
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/${id}.json`)!));
    expect(sum.automated!.sessions).toBe(3);
    expect(sum.fared).toMatchObject({ sessions: 1, people: 1, confidence: "low" });
    expect(TelemetryIndex.parse(JSON.parse(fs.files.get(`${DIR}/index.json`)!)).games.map((g) => [g.game, g.sessions])).toEqual([[id, 1]]);
    expect([...fs.files.keys()]).not.toContain(`${DIR}/pending/${id}.json`);
  });

  it("auto is what the client says, so it never raises a person count: 100 auto sessions marked newSender give people 0 and reach no index row, lesson, calibration or G block", async () => {
    const robots = synthSessions({ ...honest("autoonly001"), auto: true }, 100, 160);
    const rows = rowsOf([...honestGames.flatMap((g) => g.batches), ...robots]).map((r) => ({ ...r, newSender: (r.batch as TelemetryBatch).seq === 0 }));
    const { fs } = await exportRows(rows);
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/autoonly001.json`)!));
    expect(sum.automated!.sessions).toBe(100);
    expect(sum.fared).toMatchObject({ sessions: 0, people: 0, confidence: "none" });
    expect((sum.acc as GameAcc).auto!["1"]!.people).toBe(0);
    for (const f of ["index.json", "lessons.json", "calibration.json", "LESSONS.md"]) expect(fs.files.get(`${DIR}/${f}`)!, f).not.toContain("autoonly001");
    const cal = Calibration.parse(JSON.parse(fs.files.get(`${DIR}/calibration.json`)!));
    expect(cal.games).toBe(3);
    const plain = await exportRows(rowsOf(honestGames.flatMap((g) => g.batches)).map((r) => ({ ...r, newSender: (r.batch as TelemetryBatch).seq === 0 })));
    const calPlain = Calibration.parse(JSON.parse(plain.fs.files.get(`${DIR}/calibration.json`)!));
    for (const k of ["pace", "paceByDifficulty", "bossesByDifficulty", "fallsByDifficulty", "steps", "bosses"] as const) expect(cal[k], k).toEqual(calPlain[k]);
  });

  it("the lead's case (3 real plays from 3 senders, plus the 2 sessions a hostile sender can store in a day): the file keeps the real plays' median stage time and quit stage, and the game is not used across games (4 people, under 5)", async () => {
    const id = "leadcase001";
    const shape = (medianS: number, quitAt: number): SynthGame => {
      const g = honest(id);
      return {
        ...g,
        boss: undefined,
        quests: g.quests.map((q) => ({ ...q, stages: q.stages.map((s, i) => ({ ...s, medianS, falls: 0, stuck: 0, help: 0, drop: i === quitAt ? 1 : 0 })) })),
      };
    };
    const real = synthSessions(shape(40, 2), 3, 150);
    const hostile = synthSessions(shape(10_800, 1), 2, 151);
    const rows = rowsWithPeople([
      ...honestGames,
      { batches: real, isNew: () => true },
      { batches: hostile, isNew: (n) => n === 0 },
    ]);
    const { fs } = await exportRows(rows);
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/${id}.json`)!));
    expect(sum.fared).toMatchObject({ sessions: 5, people: 4, confidence: "low" });
    const realDt = real.flatMap((b) => b.ev).filter((e): e is Extract<TelemetryEvent, { e: "stage_done" }> => e.e === "stage_done" && e.i === 0).map((e) => e.dt);
    expect(realDt).toHaveLength(3);
    const s0 = sum.stages.find((s) => s.stage === 0)!;
    expect(s0.finished).toBe(5);
    expect(s0.medianS!).toBeGreaterThanOrEqual(Math.min(...realDt) * 0.9);
    expect(s0.medianS!).toBeLessThanOrEqual(Math.max(...realDt) * 1.1);
    expect(sum.fared.quitAt).toBe(`${firstQuest.id}#2`);
    const index = TelemetryIndex.parse(JSON.parse(fs.files.get(`${DIR}/index.json`)!));
    expect(index.games.find((g) => g.game === id)!.confidence).toBe("low");
    expect(Calibration.parse(JSON.parse(fs.files.get(`${DIR}/calibration.json`)!)).games).toBe(3);
    expect(fs.files.get(`${DIR}/lessons.json`)!).not.toContain(id);
  });

  it("the reviewer's case: ONE accepted session repeating a first finish of stage 0 at three hours in 300 batches is one finish of six, and the median stays a real play's", async () => {
    const id = "leadcase002";
    const g = { ...honest(id), boss: undefined };
    const real = synthSessions({ ...g, quests: g.quests.map((q) => ({ ...q, stages: q.stages.map((s) => ({ ...s, medianS: 40, drop: 0 })) })) }, 5, 152);
    const q = firstQuest.id;
    const k = firstQuest.stages[0]!.objective.type;
    const head = { v: 1 as const, g: id, gv: 1, dev: "desktop" as const, inp: "keyboard" as const, kind: "top" as const, diff: "standard" as const, r: "2d" as const, played: 30, wall: 30 };
    const hostile: TelemetryBatch[] = Array.from({ length: 300 }, (_x, seq) => ({
      ...head, s: "hostileonesessionxxxx", seq,
      ev: [
        ...(seq === 0 ? [{ e: "begin" as const, t: 1 }] : []),
        { e: "stage" as const, t: 1, q, i: 0, k, n: 1 },
        { e: "stage_done" as const, t: 2, q, i: 0, k, dt: 10_800, falls: 0, n: 1 },
      ],
    }));
    const rows = rowsWithPeople([...honestGames, { batches: real, isNew: () => true }, { batches: hostile, isNew: () => true }]);
    const { fs } = await exportRows(rows);
    const s0 = GameSummary.parse(JSON.parse(fs.files.get(`${DIR}/games/${id}.json`)!)).stages.find((s) => s.stage === 0 && s.quest === q)!;
    expect(s0.reached).toBe(6);
    expect(s0.finished).toBe(6);
    expect(s0.medianS!).toBeLessThan(100);
  });
});

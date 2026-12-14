/**
 * The missions section of a game file, the mission lesson and reading time: folded, merged,
 * summarised and checked against what the synthetic generator sent, and against hostile batches.
 */
import { describe, expect, it } from "vitest";
import { GameSummary, TelemetryBatch, type TelemetryEvent } from "@gen/spec";
import { canonical, foldBatch, mergeAcc, newGameAcc, type GameAcc } from "./acc";
import { buildCalibration } from "./calibration";
import { sanitizeBatch } from "./closed";
import { buildLessons } from "./lessons";
import { SESSION_CAPS, SessionGuard } from "./session";
import { memoryFs, runExport, utcDay } from "./export";
import { summarizeGame } from "./summary";
import { accOf, closedFor, foldThrough, shuffled, synthNewSender, synthSessions, type SynthGame } from "./testing";

const NOW = Date.UTC(2026, 11, 14, 12);

const CITY: SynthGame = {
  id: "missioncity1", kind: "open_city", read: 4,
  quests: [
    { id: "m_open", mission: "story", stages: [{ k: "reach", medianS: 30 }, { k: "talk", medianS: 10 }] },
    {
      id: "m_heist", mission: "story",
      stages: [
        { k: "steal", medianS: 50, fail: 0.3 },
        { k: "escort", medianS: 120, fail: 0.4, giveUp: 0.4, abandon: 0.1, drop: 0.2, stuck: 0.4 },
        { k: "drive", medianS: 40 },
      ],
    },
    { id: "m_side", mission: "side", stages: [{ k: "race", medianS: 60, abandon: 0.2 }] },
    { id: "q_plain", main: false, stages: [{ k: "collect", medianS: 20 }] },
  ],
};
const CLOSED = closedFor(CITY);
const of = <E extends TelemetryEvent["e"]>(ev: TelemetryEvent[], e: E) => ev.filter((x): x is Extract<TelemetryEvent, { e: E }> => x.e === e);

describe("synthetic missions", () => {
  const batches = synthSessions(CITY, 60, 3);
  const ev = batches.flatMap((b) => b.ev);

  it("are valid batches that the closed set keeps whole", () => {
    for (const b of batches) {
      expect(TelemetryBatch.safeParse(b).success).toBe(true);
      expect(sanitizeBatch(b, CLOSED).dropped).toBe(0);
    }
    const m = of(ev, "mission");
    for (const s of ["offered", "started", "passed", "failed", "retry", "abandoned"] as const) expect(m.some((x) => x.s === s), s).toBe(true);
    expect(of(ev, "stage_done").every((d) => d.read !== undefined && d.read <= d.dt)).toBe(true);
  });

  it("fold in any order and merge to the same accumulator", () => {
    const whole = foldThrough(newGameAcc(CITY.id), batches, CLOSED);
    for (const seed of [4, 5]) expect(canonical(foldThrough(newGameAcc(CITY.id), shuffled(batches, seed), CLOSED))).toEqual(canonical(whole));
    const mixed = shuffled(batches, 6);
    const cut = Math.floor(mixed.length / 3);
    const x = foldThrough(newGameAcc(CITY.id), mixed.slice(0, cut), CLOSED);
    const y = foldThrough(newGameAcc(CITY.id), mixed.slice(cut), CLOSED);
    expect(canonical(mergeAcc(structuredClone(y), x))).toEqual(canonical(whole));
  });

  it("give one row per mission, in spec order, with the counts the sessions sent", () => {
    const sum = summarizeGame(foldThrough(newGameAcc(CITY.id), batches, CLOSED), NOW, null, undefined, { closed: CLOSED });
    expect(GameSummary.safeParse(sum).success).toBe(true);
    const rows = sum.missions!;
    expect(rows.map((r) => [r.quest, r.kind])).toEqual([["m_open", "story"], ["m_heist", "story"], ["m_side", "side"]]);
    const m = of(ev, "mission");
    for (const r of rows) {
      const mine = m.filter((x) => x.q === r.quest);
      const n = (s: string) => mine.filter((x) => x.s === s).length;
      expect([r.offered, r.started, r.passed, r.failed, r.retried, r.abandoned], r.quest)
        .toEqual([n("offered"), n("started"), n("passed"), n("failed"), n("retry"), n("abandoned")]);
      expect(r.stages.map((s) => s.objective)).toEqual(CLOSED.stages[r.quest]);
      for (const s of r.stages) {
        const at = (e: { q?: string; i?: number }) => e.q === r.quest && e.i === s.stage;
        expect(s.reached).toBe(of(ev, "stage").filter((x) => at(x) && x.n === 1).length);
        expect(s.finished).toBe(of(ev, "stage_done").filter(at).length);
        expect(s.failed).toBe(mine.filter((x) => at(x) && x.s === "failed").length);
        expect(s.abandoned).toBe(mine.filter((x) => at(x) && x.s === "abandoned").length);
        expect(s.stuck).toBe(of(ev, "stuck").filter(at).length);
      }
      // Every abandon named its stage, so the stage rows add up to the mission's.
      expect(r.stages.reduce((a, s) => a + s.abandoned, 0)).toBe(r.abandoned);
    }
    const heist = rows[1]!.stages[1]!;
    expect(heist.failed).toBeGreaterThan(5);
    expect(heist.abandoned).toBeGreaterThan(3);
    expect(heist.medianS).toBeGreaterThan(80);
    expect(sum.notes.some((x) => x.startsWith("Mission counts"))).toBe(true);
    expect(sum.notes.some((x) => x.includes("did not say at which stage"))).toBe(false);
    // The automated section has its own (here empty) mission rows; a game without missions has no section.
    expect(sum.automated!.missions!.every((r) => r.started === 0)).toBe(true);
    const plain = summarizeGame(accOf({ ...CITY, id: "plaincity1", quests: [CITY.quests[3]!] }, 5, 1), NOW, null, undefined, { closed: closedFor({ ...CITY, quests: [CITY.quests[3]!] }) });
    expect(plain.missions).toBeUndefined();
  });

  it("the automated section lists the missions of the version the automated sessions played (review m2-telemetry, m2)", async () => {
    // People played version 1, which has no side mission; the scripted sessions played version 2, which adds it.
    const v1: SynthGame = { ...CITY, version: 1, quests: CITY.quests.filter((q) => q.id !== "m_side") };
    const v2: SynthGame = { ...CITY, version: 2, auto: true };
    const batches = [...synthSessions(v1, 4, 51), ...synthSessions(v2, 3, 52)];
    const rows = batches.map((batch, i) => {
      const receivedAt = NOW - 3_600_000 + i * 1000;
      return { day: utcDay(receivedAt), key: `${String(receivedAt).padStart(15, "0")}#m${i}`, receivedAt, batch, newSender: synthNewSender(batch) };
    });
    const fs = memoryFs();
    await runExport({
      source: async (day, after, limit) => rows.filter((r) => r.day === day && (after === null || r.key > after)).slice(0, limit),
      closed: async (_g, version) => closedFor(version === 1 ? v1 : v2),
      // Both versions are one content epoch.
      dir: "/m", now: NOW, fs,
    });
    const sum = GameSummary.parse(JSON.parse(fs.files.get(`/m/games/${CITY.id}.json`)!));
    expect(sum.fared.version).toBe(1);
    expect(sum.missions!.map((r) => r.quest)).toEqual(["m_open", "m_heist"]);
    expect(sum.automated!.sessions).toBe(3);
    expect(sum.automated!.missions!.map((r) => r.quest)).toEqual(["m_open", "m_heist", "m_side"]);
  });

  it("without a closed set lists the missions the accumulator has seen, and says when abandons named no stage", () => {
    const acc = foldThrough(newGameAcc(CITY.id), batches, CLOSED);
    // An abandon from an older player: no stage.
    foldBatch(acc, sanitizeBatch({ ...batches[0]!, seq: 1, ev: [{ e: "mission", t: 9, q: "m_heist", s: "abandoned" }] }, CLOSED).batch);
    const sum = summarizeGame(acc, NOW);
    expect(sum.missions!.map((r) => r.quest).sort()).toEqual(["m_heist", "m_open", "m_side"]);
    const heist = sum.missions!.find((r) => r.quest === "m_heist")!;
    expect(heist.stages.map((s) => s.objective)).toEqual(["steal", "escort", "drive"]);
    expect(heist.abandoned).toBe(heist.stages.reduce((a, s) => a + s.abandoned, 0) + 1);
    expect(sum.notes.some((x) => x.startsWith("1 abandoned missions did not say"))).toBe(true);
  });
});

describe("hostile mission events", () => {
  it("invented mission ids and stages a quest does not have add nothing", () => {
    const honest = synthSessions(CITY, 4, 7);
    const clean = foldThrough(newGameAcc(CITY.id), honest, CLOSED);
    const bad: TelemetryEvent[] = [
      { e: "mission", t: 1, q: "m_invented", s: "failed", mk: "finale" },
      { e: "mission", t: 1, q: "m_heist", i: 3, s: "abandoned", mk: "story" },
      { e: "mission", t: 1, q: "m_side", i: 63, s: "failed" },
      { e: "mission", t: 1, q: "__proto__", i: 0, s: "abandoned" },
      { e: "stage_done", t: 1, q: "m_heist", i: 7, k: "escort", dt: 5, falls: 0, n: 1, read: 2 },
      { e: "again", t: 1, what: "mission", id: "m_invented", n: 2 },
    ];
    const hostile = { ...honest[0]!, seq: 3, ev: bad };
    const { batch, dropped } = sanitizeBatch(hostile, CLOSED);
    expect(dropped).toBe(bad.length);
    const acc = foldThrough(newGameAcc(CITY.id), [...honest, hostile], CLOSED);
    // Only the batch itself counts (batches, played and wall seconds, presses): no mission or stage number moves.
    const v = acc.versions["1"]!;
    const w = clean.versions["1"]!;
    expect(canonical(v.quests)).toEqual(canonical(w.quests));
    expect(canonical(v.stages)).toEqual(canonical(w.stages));
    expect(batch.ev).toEqual([]);
    const sum = summarizeGame(acc, NOW, null, undefined, { closed: CLOSED });
    expect(JSON.stringify(sum.missions)).not.toContain("m_invented");
  });

  it("a reading time is clamped to its stage's dt", () => {
    const b = { ...synthSessions(CITY, 1, 8)[0]!, ev: [{ e: "stage_done" as const, t: 1, q: "m_open", i: 0, k: "reach", dt: 3, falls: 0, n: 1, read: 900 }] };
    expect(sanitizeBatch(b, CLOSED).batch.ev[0]).toMatchObject({ dt: 3, read: 3 });
  });
});

/** A city game whose `heavy` stage type fails often (always retried, so it never loses a player). */
function failing(n: number, heavy: string, kind: "open_city" | "open_survival" = "open_city"): SynthGame {
  return {
    id: `failcity0${n}`, kind, read: 2 + n,
    quests: [
      { id: "m_one", mission: "story", stages: [{ k: "reach", medianS: 30 }, { k: heavy, medianS: 60, fail: 0.7 }, { k: "talk", medianS: 10 }] },
      { id: "m_two", mission: "story", stages: [{ k: "reach", medianS: 30 }, { k: "drive", medianS: 40 }] },
    ],
  };
}

describe("the mission lesson", () => {
  it("names an objective type whose mission stages fail far more often than the rest", () => {
    const accs = [1, 2, 3].map((n) => accOf(failing(n, "steal"), 30, 20 + n));
    const l = buildLessons(accs, {}, NOW).lessons.find((x) => x.id === "objective.steal.open_city")!;
    expect(l).toBeDefined();
    expect(l.text).toMatch(/^In city open worlds, \d+% of tries at mission stages that ask players to take a vehicle and drive it away fail or are given up, against \d+% for other mission stages \(3 games, \d+ tries\)\.$/);
    expect(l.numbers.missionEndRate).toBeGreaterThan(0.4);
    expect(l.numbers.groupMissionEndRate).toBeLessThan(0.05);
    expect(l.confidence).toBe("ok");
    // No drop-off lesson competes for the id: every player finishes the stage in the end.
    expect(buildLessons(accs, {}, NOW).lessons.filter((x) => x.id === l.id)).toHaveLength(1);
  });

  it("is not made under the floors or for games without missions", () => {
    expect(buildLessons([1].map((n) => accOf(failing(n, "steal"), 30, 20 + n)), {}, NOW).lessons.some((x) => x.text.includes("mission"))).toBe(false);
    expect(buildLessons([1, 2, 3].map((n) => accOf(failing(n, "steal"), 6, 20 + n)), {}, NOW).lessons.some((x) => x.text.includes("mission"))).toBe(false);
    const plain = (n: number): SynthGame => ({ ...failing(n, "steal"), quests: failing(n, "steal").quests.map(({ mission: _m, ...q }) => q) });
    expect(buildLessons([1, 2, 3].map((n) => accOf(plain(n), 30, 20 + n)), {}, NOW).lessons.some((x) => x.text.includes("mission"))).toBe(false);
  });
});

describe("reading time in the calibration", () => {
  const accsOf = (games: number): GameAcc[] => Array.from({ length: games }, (_, i) => accOf(failing(i + 1, "steal"), 30, 40 + i));

  it("gives quartiles per step row and a median per difficulty over the floors", () => {
    const c = buildCalibration(accsOf(3), {}, NOW);
    const reach = c.steps.find((s) => s.objective === "reach")!;
    // Game medians about 3, 4 and 5 seconds (each read at most its stage's dt).
    expect(reach.readS!.p50).toBeGreaterThan(3.5);
    expect(reach.readS!.p50).toBeLessThan(4.5);
    expect(reach.readS!.p25).toBeLessThan(reach.readS!.p75);
    expect(c.readingByDifficulty.standard!.p50).toBeGreaterThan(3.3);
    expect(c.readingByDifficulty.standard!.p50).toBeLessThan(4.5);
    expect(c.readingByDifficulty.standard!.n).toBeGreaterThan(200);
  });

  it("leaves the difficulty out under the floors, and is null without readings", () => {
    expect(buildCalibration(accsOf(2), {}, NOW).readingByDifficulty).toEqual({});
    const unread = (n: number): SynthGame => {
      const { read: _r, ...g } = failing(n, "steal");
      return g;
    };
    const none = [1, 2, 3].map((n) => accOf(unread(n), 30, 60 + n));
    const c = buildCalibration(none, {}, NOW);
    expect(c.steps.every((s) => s.readS === null)).toBe(true);
    expect(c.readingByDifficulty).toEqual({});
  });
});

/** Folds batches as the export does: closed set, then the per-session guard, then the fold. */
function foldGuarded(acc: GameAcc, batches: readonly TelemetryBatch[], closed = CLOSED): { acc: GameAcc; guard: SessionGuard } {
  const guard = new SessionGuard(NOW);
  for (const b of batches) {
    const ok = guard.admit(sanitizeBatch(b, closed).batch);
    if (ok) foldBatch(acc, ok, { newSender: b.seq === 0 && !b.auto });
  }
  return { acc, guard };
}

/** One session id sending `n` batches, each full of fails, retries, abandons, offers, starts and passes of one mission stage. */
function floodOf(game: string, n: number, quest = "m_heist", stage = 1, k = "escort"): TelemetryBatch[] {
  return Array.from({ length: n }, (_x, seq) => {
    const ev: TelemetryEvent[] = seq === 0 ? [{ e: "begin", t: 1 }] : [];
    for (let j = 0; j < 4; j++) {
      ev.push({ e: "mission", t: 2, q: quest, s: "offered" }, { e: "mission", t: 2, q: quest, s: "started" });
      ev.push({ e: "mission", t: 2, q: quest, i: stage, s: "failed" }, { e: "mission", t: 2, q: quest, i: stage, s: "retry" });
      ev.push({ e: "stage", t: 2, q: quest, i: stage, k, n: 2 + j });
    }
    ev.push({ e: "mission", t: 3, q: quest, i: stage, s: "abandoned" }, { e: "mission", t: 3, q: quest, s: "passed" });
    return {
      v: 1, s: "floodXsessionXmission1", g: game, gv: 1, seq, dev: "desktop", inp: "keyboard", kind: "open_city", diff: "standard", r: "3d",
      played: 30, wall: 30, ev,
    } as TelemetryBatch;
  });
}

describe("one session flooding mission events", () => {
  it("moves the mission's row by at most the per-session caps", () => {
    const honest = synthSessions(CITY, 20, 11);
    const base = foldGuarded(newGameAcc(CITY.id), honest).acc;
    const { acc, guard } = foldGuarded(newGameAcc(CITY.id), [...honest, ...floodOf(CITY.id, 300)]);
    const row = (a: GameAcc) => summarizeGame(a, NOW, null, undefined, { closed: CLOSED }).missions!.find((r) => r.quest === "m_heist")!;
    const before = row(base);
    const after = row(acc);
    const tries = 1 + SESSION_CAPS.replaysPerStage;
    const d = (f: (r: typeof before) => number) => f(after) - f(before);
    // A stage is tried at most 1 + replaysPerStage times a session: that many fails and abandons, replaysPerStage retries.
    expect(d((r) => r.failed)).toBe(tries);
    expect(d((r) => r.retried)).toBe(SESSION_CAPS.replaysPerStage);
    expect(d((r) => r.abandoned)).toBe(tries);
    expect(d((r) => r.passed)).toBe(1);
    // Offered and started: once, and once again after each abandon kept.
    expect(d((r) => r.offered)).toBe(1 + tries);
    expect(d((r) => r.started)).toBe(1 + tries);
    expect(d((r) => r.stages[1]!.failed)).toBe(tries);
    expect(d((r) => r.stages[1]!.abandoned)).toBe(tries);
    // The flood's first start of the stage (n = 2: it never sent n = 1) is its one reach.
    expect(d((r) => r.stages[1]!.reached)).toBe(1);
    // Everything else of the 300 batches was dropped by the guard, and the session's total cap was never needed.
    expect(guard.dropped).toBeGreaterThan(300 * 20 - 30);
    expect(tries * 2 + SESSION_CAPS.replaysPerStage + 1 + 2 * (1 + tries)).toBeLessThan(SESSION_CAPS.mission);
    console.log(`mission flood: failed +${d((r) => r.failed)}, retried +${d((r) => r.retried)}, abandoned +${d((r) => r.abandoned)}, offered +${d((r) => r.offered)}, started +${d((r) => r.started)}, passed +${d((r) => r.passed)}; guard dropped ${guard.dropped}`);
  });

  it("does not make a mission lesson under the floors, and barely moves one over them", () => {
    // One game (under the games floor) with honest play and the flood: no mission lesson.
    const one = foldGuarded(newGameAcc("failcity01"), [...synthSessions(failing(1, "drive"), 30, 21), ...floodOf("failcity01", 300, "m_one", 1, "drive")], closedFor(failing(1, "drive"))).acc;
    expect(buildLessons([one], {}, NOW).lessons.some((x) => x.text.includes("mission"))).toBe(false);
    // Three games with a real finding; one of them flooded by one session: the numbers move little.
    const games = [1, 2, 3].map((n) => failing(n, "steal"));
    const clean = games.map((g, n) => foldGuarded(newGameAcc(g.id), synthSessions(g, 30, 20 + n + 1), closedFor(g)).acc);
    const flooded = games.map((g, n) => foldGuarded(newGameAcc(g.id), [
      ...synthSessions(g, 30, 20 + n + 1), ...(n === 0 ? floodOf(g.id, 300, "m_one", 1, "steal") : []),
    ], closedFor(g)).acc);
    const lessonOf = (accs: GameAcc[]) => buildLessons(accs, {}, NOW).lessons.find((x) => x.id === "objective.steal.open_city")!;
    const a = lessonOf(clean);
    const b = lessonOf(flooded);
    expect(a.numbers.missionEndRate).toBeDefined();
    expect(Math.abs(b.numbers.missionEndRate! - a.numbers.missionEndRate!)).toBeLessThan(0.05);
    expect(b.numbers.tries! - a.numbers.tries!).toBeLessThanOrEqual(1 + SESSION_CAPS.replaysPerStage);
    console.log(`mission lesson: end rate ${a.numbers.missionEndRate} -> ${b.numbers.missionEndRate}, tries ${a.numbers.tries} -> ${b.numbers.tries}`);
  });
});

describe("a stage finished after failing it", () => {
  it("is the session's one finish, with the time and reading time of the attempt that finished it", () => {
    const at = { q: "m_heist", i: 1, k: "escort" };
    const ev: TelemetryEvent[] = [
      { e: "begin", t: 1 },
      { e: "stage", t: 2, ...at, n: 1, main: true },
      { e: "mission", t: 30, q: "m_heist", i: 1, s: "failed" },
      { e: "mission", t: 31, q: "m_heist", i: 1, s: "retry" },
      { e: "stage", t: 31, ...at, n: 2, main: true },
      { e: "mission", t: 60, q: "m_heist", i: 1, s: "failed" },
      { e: "mission", t: 61, q: "m_heist", i: 1, s: "retry" },
      { e: "stage", t: 61, ...at, n: 3, main: true },
      { e: "stage_done", t: 103, ...at, dt: 42, falls: 0, n: 3, read: 2 },
    ];
    const batch = { ...synthSessions(CITY, 1, 9)[0]!, s: "retriedXsessionXXXX01", seq: 0, ev };
    // The same session's later finishes of the stage are replays: out of the medians.
    const later = { ...batch, seq: 1, ev: [{ e: "stage_done" as const, t: 200, ...at, dt: 500, falls: 0, n: 4, read: 9 }] };
    const acc = foldThrough(newGameAcc(CITY.id), [batch, later], CLOSED);
    const s = acc.versions["1"]!.stages["m_heist#1"]!;
    expect([s.reach, s.done, s.dones, s.replays ?? 0, s.starts, s.fail, s.retry]).toEqual([1, 2, 2, 1, 3, 2, 2]);
    expect(Object.values(s.dt).reduce((a, n) => a + n, 0)).toBe(1);
    expect(Object.values(s.read!).reduce((a, n) => a + n, 0)).toBe(1);
    const sum = summarizeGame(acc, NOW, null, undefined, { closed: CLOSED });
    const row = sum.missions!.find((r) => r.quest === "m_heist")!.stages[1]!;
    expect(row).toMatchObject({ reached: 1, finished: 1, failed: 2 });
    expect(Math.abs(row.medianS! - 42)).toBeLessThan(5);
    expect(sum.notes.some((x) => x.includes("attempt that finished it"))).toBe(true);
    // The calibration's completions of a stage (dones - replays) count it once.
    expect(s.dones - (s.replays ?? 0)).toBe(1);
  });
});

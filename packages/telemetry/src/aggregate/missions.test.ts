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
import { summarizeGame } from "./summary";
import { accOf, closedFor, foldThrough, shuffled, synthSessions, type SynthGame } from "./testing";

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

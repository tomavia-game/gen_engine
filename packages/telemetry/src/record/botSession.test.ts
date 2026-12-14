/**
 * The recorder on real play: the reference games played by the playtest bot with the
 * real sim, every tick fed to the recorder (botSession.ts). The open-world session runs
 * only with GEN_TELEMETRY_OPEN=1 (two missions take about half a minute under vitest).
 */
import { describe, expect, it } from "vitest";
import { parseSpec, TELEMETRY_LIMITS, TICK_HZ, TelemetryBatch, type TelemetryEvent } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { recordBotSession, recordOpenBotSession, type BotSession } from "./botSession";
import { createRecorder } from "./recorder";
import { foldBatch, newGameAcc } from "../aggregate/acc";
import { closedSetFromSpec, sanitizeBatch } from "../aggregate/closed";
import { summarizeGame } from "../aggregate/summary";

const of = <E extends TelemetryEvent["e"]>(ev: TelemetryEvent[], e: E) => ev.filter((x): x is Extract<TelemetryEvent, { e: E }> => x.e === e);

function checkBatches(s: { batches: TelemetryBatch[] }): TelemetryEvent[] {
  expect(s.batches.length).toBeGreaterThan(0);
  s.batches.forEach((b, i) => {
    expect(TelemetryBatch.safeParse(b).success).toBe(true);
    expect(JSON.stringify(b).length).toBeLessThanOrEqual(TELEMETRY_LIMITS.batchBytes);
    expect(b.seq).toBe(i);
  });
  return s.batches.flatMap((b) => b.ev);
}

/** Every `stage_done` follows the `stage` it finishes; returns the finished (quest, stage) keys. */
function pairs(ev: TelemetryEvent[]): string[] {
  const open = new Map<string, number>();
  const done: string[] = [];
  for (const e of ev) {
    if (e.e === "stage") open.set(`${e.q}#${e.i}`, e.n);
    if (e.e === "stage_done") {
      expect(open.get(`${e.q}#${e.i}`), `${e.q}#${e.i}`).toBe(e.n);
      done.push(`${e.q}#${e.i}`);
    }
  }
  return done;
}

function wonSession(s: BotSession): void {
  const r = s.run.result;
  expect(r.outcome).toBe("won");
  expect(s.faithful).toBe(true);
  const ev = checkBatches(s);
  expect(of(ev, "begin")).toHaveLength(1);
  // A stage and its finish for every stage of every main quest the bot finished.
  const finished = pairs(ev);
  for (const q of s.spec.quests.filter((x) => x.main && r.questsDone.includes(x.id))) {
    for (let i = 0; i < q.stages.length; i++) expect(finished, `${q.id}#${i}`).toContain(`${q.id}#${i}`);
  }
  const end = of(ev, "end");
  expect(end).toHaveLength(1);
  expect(end[0]).toMatchObject({ r: "won", falls: r.deaths });
  expect(Math.abs(end[0]!.played - r.seconds)).toBeLessThanOrEqual(0.2);
  // Boss attempts: one event per attempt, a win for each boss the bot beat.
  for (const [ref, f] of Object.entries(r.bossFights)) {
    const b = of(ev, "boss").filter((e) => e.ref === ref);
    expect(b.length, ref).toBe(f.attempts);
    if (f.won) expect(b.at(-1)).toMatchObject({ r: "won", hp: 0 });
  }
  // The batches cover the whole game.
  const played = s.batches.reduce((a, b) => a + b.played, 0);
  expect(Math.abs(played - r.seconds)).toBeLessThanOrEqual(1);
  expect(of(ev, "fall")).toHaveLength(r.deaths);
  expect(s.batches.some((b) => b.grid?.length)).toBe(true);
  expect(s.batches.some((b) => b.acts && Object.keys(b.acts).length)).toBe(true);
}

describe("recorded bot sessions", () => {
  it("side_emberwake, won by the mid-skill bot", () => {
    wonSession(recordBotSession(FIXTURES.side_emberwake!, { skill: "mid" }));
  });

  it("top_lanternfox, won by the mid-skill bot", () => {
    wonSession(recordBotSession(FIXTURES.top_lanternfox!, { skill: "mid" }));
  });

  it("side_emberwake, lost to the boss by the low-skill bot: falls, attempts and the quit mid-fight", () => {
    const s = recordBotSession(FIXTURES.side_emberwake!, { skill: "low" });
    expect(s.faithful).toBe(true);
    const ev = checkBatches(s);
    const r = s.run.result;
    expect(r.deaths).toBeGreaterThan(0);
    expect(of(ev, "fall")).toHaveLength(r.deaths);
    const [ref, fight] = Object.entries(r.bossFights)[0]!;
    for (const f of of(ev, "fall")) expect(f).toMatchObject({ by: ref, boss: ref, q: expect.any(String), k: expect.any(String) });
    const attempts = of(ev, "boss");
    expect(attempts.map((b) => b.n)).toEqual(attempts.map((_, i) => i + 1));
    expect(attempts.every((b) => b.r === "lost" && b.hp > 0)).toBe(true);
    expect(attempts.length).toBeLessThanOrEqual(fight.attempts);
    // The session ended with the page closed during the fight it was losing.
    expect(of(ev, "end")).toHaveLength(0);
    expect(of(ev, "quit").at(-1)).toMatchObject({ boss: ref });
    expect(of(ev, "again").filter((e) => e.what === "boss")).toHaveLength(attempts.length - 1 + (fight.attempts > attempts.length ? 1 : 0));
  });

  it("costs well under a tenth of a millisecond per frame", () => {
    const s = recordBotSession(FIXTURES.top_lanternfox!, { skill: "mid" });
    const sim = createSim({ spec: s.spec, world: s.world, seed: s.spec.meta.seed });
    const rec = createRecorder({ spec: s.spec, world: s.world, header: s.batches[0]! });
    let ms = 0;
    let frames = 0;
    for (const op of s.tap.log) {
      if ("inject" in op) {
        sim.inject(op.inject);
        continue;
      }
      sim.step(op.input);
      const ev = sim.drainEvents();
      const t0 = performance.now();
      rec.input(op.input);
      rec.frame(sim.state, ev, 1000 / TICK_HZ);
      ms += performance.now() - t0;
      if (++frames % (30 * TICK_HZ) === 0) rec.take();
    }
    const us = (ms * 1000) / frames;
    console.log(`recorder: ${us.toFixed(2)} µs per frame over ${frames} frames (top_lanternfox, under vitest)`);
    expect(us).toBeLessThan(100);
  });
});

describe.runIf(process.env.GEN_TELEMETRY_OPEN === "1")("recorded open-world bot session", () => {
  it("open_saltmarrow: the first story missions, each stage failed once and retried", () => {
    const s = recordOpenBotSession(parseSpec(FIXTURES.open_saltmarrow!), { missions: 2, drill: true });
    expect(s.runs.every((r) => r.outcome === "done")).toBe(true);
    expect(s.faithful).toBe(true);
    const ev = checkBatches(s);
    pairs(ev);
    const missions = of(ev, "mission");
    for (const [k, r] of s.runs.entries()) {
      // The sim announces "passed" a tick after the quest is done, and the bot stops at done: not the last one.
      if (k < s.runs.length - 1) expect(missions.filter((m) => m.q === r.quest).map((m) => m.s)).toContain("passed");
      expect(of(ev, "quest_done").map((q) => q.q)).toContain(r.quest);
    }
    const retries = missions.filter((m) => m.s === "retry").length;
    expect(of(ev, "again").filter((e) => e.what === "mission")).toHaveLength(retries);
    expect(of(ev, "stage").filter((e) => e.n >= 2).length).toBeGreaterThanOrEqual(retries);
    // Every fail and retry names the stage it happened at, and the retry the stage that failed.
    const ended = missions.filter((m) => m.s === "failed" || m.s === "retry" || m.s === "abandoned");
    expect(ended.length).toBeGreaterThan(0);
    expect(ended.every((m) => m.i !== undefined)).toBe(true);
    for (const [k, m] of missions.entries()) if (m.s === "retry") expect(missions.slice(0, k).findLast((x) => x.q === m.q && x.s === "failed")?.i).toBe(m.i);
    // Reading times: the bot feeds inputs, so every finish carries one, at most its dt.
    expect(of(ev, "stage_done").every((d) => d.read !== undefined && d.read <= d.dt)).toBe(true);
    // The game file's missions section, through the export's closed set.
    const closed = closedSetFromSpec(s.spec, Object.keys(s.world.areas), Object.fromEntries(Object.entries(s.world.areas).map(([id, a]) => [id, { w: a.w, h: a.h }])));
    const acc = newGameAcc("botsession");
    for (const b of s.batches) foldBatch(acc, sanitizeBatch({ ...b, gv: 1 }, closed).batch, { newSender: b.seq === 0 });
    const sum = summarizeGame(acc, 0, null, undefined, { closed });
    const played = sum.missions!.filter((m) => m.started > 0);
    console.log(JSON.stringify(played.map((m) => ({ ...m, stages: m.stages.filter((x) => x.reached > 0) }))));
    expect(played.map((m) => m.quest)).toEqual(expect.arrayContaining(s.runs.map((r) => r.quest)));
    expect(played.reduce((a, m) => a + m.failed, 0)).toBe(missions.filter((m) => m.s === "failed").length);
    expect(played.flatMap((m) => m.stages).reduce((a, x) => a + x.failed, 0)).toBe(missions.filter((m) => m.s === "failed").length);
  }, 300_000);
});

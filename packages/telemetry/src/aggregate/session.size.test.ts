import { describe, expect, it } from "vitest";
import { parseSpec, TELEMETRY_LIMITS, type GameSpec, type TelemetryBatch, type TelemetryEvent } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { recordBotSession, recordOpenBotSession } from "../record/botSession";
import { foldBatch, newGameAcc } from "./acc";
import { BATCH_CAPS, closedSetFromSpec, sanitizeBatch, type ClosedSet } from "./closed";
import { SESSION_CAPS, SessionGuard, fitSessionState, type SessionGuardState } from "./session";
import { closedFor, seeded, synthSession, type SynthGame } from "./testing";

const GUARD_BYTES = 2_000_000;
const NOW = Date.UTC(2026, 11, 14, 12);
const enc = new TextEncoder();
const size = (x: unknown) => enc.encode(JSON.stringify(x)).length;
const EMPTY = size({ v: 1, s: {} });

function closedOf(spec: GameSpec): ClosedSet {
  const world = buildWorld(spec, spec.meta.seed);
  const sizes = Object.fromEntries(Object.entries(world.areas).map(([id, a]) => [id, { w: a.w, h: a.h }]));
  const ids = new Set(Object.keys(world.areas));
  if (spec.open) for (const r of spec.regions) ids.add(r.id);
  return closedSetFromSpec(spec, [...ids], sizes);
}

function measure(batches: readonly TelemetryBatch[], closed: ClosedSet, at = NOW - 60_000): { bytes: number; guard: SessionGuard; state: SessionGuardState } {
  const guard = new SessionGuard(NOW);
  for (const b of batches) guard.admit(sanitizeBatch(b, closed).batch, at);
  const state = guard.toJSON();
  const keys = Object.keys(state.s);
  expect(keys).toHaveLength(1);
  return { bytes: size(keys[0]) + size(state.s[keys[0]!]) + 2, guard, state };
}

const fits = (bytes: number) => Math.floor((GUARD_BYTES - EMPTY) / bytes);

const LONG_GAME = "z".repeat(32);
const LONG_SESSION = "S".repeat(24);

function hostileSession(closed: ClosedSet): TelemetryBatch[] {
  const evs: TelemetryEvent[] = [{ e: "begin", t: 1 }];
  for (const [q, kinds] of Object.entries(closed.stages)) {
    kinds.forEach((k, i) => {
      for (let n = 1; n <= 1 + SESSION_CAPS.replaysPerStage; n++) {
        evs.push({ e: "stage", t: 2, q, i, k, n });
        evs.push({ e: "stage_done", t: 3, q, i, k, dt: 10, falls: 0, n });
      }
    });
    evs.push({ e: "quest_done", t: 4, q, dt: 10 });
  }
  for (const ref of closed.bosses) {
    for (let n = 1; n < SESSION_CAPS.bossAttempts; n++) evs.push({ e: "boss", t: 5, ref, n, r: "lost", dt: 10, hp: 50 });
    evs.push({ e: "boss", t: 5, ref, n: SESSION_CAPS.bossAttempts, r: "won", dt: 10, hp: 0 });
  }
  const targets: ["area" | "boss" | "mission", string][] = [
    ...closed.areas.map((id) => ["area", id] as ["area", string]),
    ...closed.bosses.map((id) => ["boss", id] as ["boss", string]),
    ...Object.keys(closed.missions).map((id) => ["mission", id] as ["mission", string]),
  ];
  for (const [what, id] of targets) for (let n = 0; n <= TELEMETRY_LIMITS.maxCounter; n++) evs.push({ e: "again", t: 6, what, id, n });
  const capOf = (e: TelemetryEvent["e"]) => (e === "begin" ? 1 : (BATCH_CAPS as Record<string, number>)[e] ?? 0);
  const batches: TelemetryEvent[][] = [];
  const counts: Record<string, number>[] = [];
  for (const ev of evs) {
    let j = batches.findIndex((b, x) => b.length < TELEMETRY_LIMITS.eventsPerBatch && (counts[x]![ev.e] ?? 0) < capOf(ev.e) && (ev.e !== "begin" || x === 0));
    if (j < 0) {
      batches.push([]);
      counts.push({});
      j = batches.length - 1;
    }
    batches[j]!.push(ev);
    counts[j]![ev.e] = (counts[j]![ev.e] ?? 0) + 1;
  }
  const seqs = [...Array.from({ length: 200 }, (_x, i) => 2 * i), ...Array.from({ length: 200 }, (_x, i) => 2 * i + 1)];
  expect(batches.length).toBeLessThanOrEqual(seqs.length);
  while (batches.length < 200) batches.push([]);
  return batches.map((ev, x) => ({
    v: 1, s: LONG_SESSION, g: LONG_GAME, gv: 1, seq: seqs[x]!, dev: "desktop", inp: "keyboard", kind: closed.kind, diff: "standard", r: "2d",
    played: 30, wall: 30, ev,
  }));
}

function weight(c: ClosedSet): number {
  const stages = Object.values(c.stages).reduce((t, s) => t + s.length, 0);
  return stages * 4 + c.bosses.length * 32 + (c.areas.length + c.bosses.length + Object.keys(c.missions).length) * (TELEMETRY_LIMITS.maxCounter + 1);
}

describe("the session guard's memory, measured", () => {
  const rows: [string, number, number][] = [];
  const report = (label: string, bytes: number) => {
    rows.push([label, bytes, fits(bytes)]);
    console.log(`[session guard] ${label}: ${bytes} bytes per session; ${fits(bytes)} fit in ${GUARD_BYTES} bytes`);
  };

  it("(i) a short session: two minutes, one stage", () => {
    const game: SynthGame = { id: "shortgame001", kind: "top", quests: [{ id: "q_one", stages: [{ k: "reach", medianS: 120, drop: 0 }] }] };
    const batches = synthSession(game, seeded(5));
    const { bytes } = measure(batches, closedFor(game));
    report("short (2 min, one stage)", bytes);
    expect(bytes).toBeLessThan(400);
    expect(fits(bytes)).toBeGreaterThan(700);
  });

  it("(ii) a full playthrough of each regional fixture by the bot", () => {
    for (const name of ["top_lanternfox", "side_emberwake"] as const) {
      const spec = parseSpec(FIXTURES[name]!);
      const s = recordBotSession(spec, { skill: "mid", seed: 1, header: { g: "regionalgame01", gv: 1, s: "botsessionregional01" } });
      const { bytes } = measure(s.batches, closedOf(spec));
      report(`regional bot playthrough (${name}, ${s.batches.length} batches, ${s.run.result.outcome})`, bytes);
      expect(bytes).toBeLessThan(3_000);
      expect(fits(bytes)).toBeGreaterThan(100);
    }
  }, 300_000);

  it("(iii) an open-world session of several missions", () => {
    const spec = parseSpec(FIXTURES.open_saltmarrow!);
    const s = recordOpenBotSession(spec, { missions: 4, header: { g: "opengame00001", gv: 1, s: "botsessionopenworld1" } });
    const { bytes } = measure(s.batches, closedOf(spec));
    report(`open-world bot session (open_saltmarrow, ${s.runs.length} missions, ${s.batches.length} batches)`, bytes);
    expect(bytes).toBeLessThan(5_000);
    expect(fits(bytes)).toBeGreaterThan(60);
  }, 300_000);

  it("(iv) the worst a hostile session can make the guard keep, on the largest fixture", () => {
    const sets = Object.entries(FIXTURES).map(([name, f]) => [name, closedOf(parseSpec(f))] as const);
    const [name, closed] = [...sets].sort((a, b) => weight(b[1]) - weight(a[1]))[0]!;
    const batches = hostileSession(closed);
    const { bytes, state } = measure(batches, closed);
    const seen = Object.values(state.s)[0]!;
    report(
      `hostile worst case (${name}: ${closed.areas.length} areas, ${closed.bosses.length} bosses, ${Object.keys(closed.missions).length} missions, ` +
        `${Object.values(closed.stages).reduce((t, s) => t + s.length, 0)} stages; ${batches.length} batches, ${seen.q.length} seq ranges, ${seen.o.length} once-keys)`,
      bytes,
    );
    expect(seen.o.filter((k) => k.startsWith("a:")).length).toBe(0);
    expect(seen.o.length + Object.keys(seen.n ?? {}).length).toBeLessThanOrEqual(SESSION_CAPS.keys);
    expect(bytes).toBeLessThan(20_000);
    expect(seen.q.length).toBe(Math.min(200, 400 - batches.length));
    expect(bytes).toBeLessThan(GUARD_BYTES);
    console.log(`[session guard] summary: ${rows.map(([l, b, n]) => `${l.split(" (")[0]} ${b} B (${n} fit)`).join("; ")}`);
  });

  it("a session the guard forgot adds at most one more first reach and first finish per stage when its batches come in again", () => {
    const game: SynthGame = {
      id: "forgetgame01", kind: "top",
      quests: [{ id: "q_a", stages: [{ k: "reach", medianS: 60 }, { k: "talk", medianS: 60 }] }, { id: "q_b", stages: [{ k: "collect", medianS: 60 }] }],
      boss: { ref: "boss_x", winP: 1, medianWinS: 60, patience: 1 },
    };
    const closed = closedFor(game);
    const stages = Object.entries(closed.stages).flatMap(([q, ks]) => ks.map((k, i) => ({ q, i, k })));
    const batch = (seq: number): TelemetryBatch => ({
      v: 1, s: "forgottenSessionXXXXX", g: game.id, gv: 1, seq, dev: "desktop", inp: "keyboard", kind: "top", diff: "standard", r: "2d", played: 30, wall: 30,
      ev: [
        ...(seq === 0 ? [{ e: "begin", t: 1 } as const] : []),
        ...stages.flatMap(({ q, i, k }): TelemetryEvent[] => [
          { e: "stage", t: 2, q, i, k, n: 1 },
          { e: "stage_done", t: 3, q, i, k, dt: 10_800, falls: 0, n: 1 },
        ]),
        { e: "boss", t: 4, ref: "boss_x", n: 1, r: "won", dt: 10_800, hp: 0 },
        ...Array.from({ length: BATCH_CAPS.fall }, (): TelemetryEvent => ({ e: "fall", t: 5, a: "field", x: 1, y: 1, by: "hazard" })),
      ],
    });
    const acc = newGameAcc(game.id);
    const fold = (g: SessionGuard, seqs: number[]) => {
      for (const seq of seqs) {
        const b = g.admit(sanitizeBatch(batch(seq), closed).batch, NOW - 60_000);
        if (b) foldBatch(acc, b);
      }
    };
    const one = new SessionGuard(NOW);
    fold(one, Array.from({ length: 20 }, (_x, i) => i));
    const fitted = fitSessionState(one.toJSON(), EMPTY + 10);
    expect(fitted.forgot).toBe(1);
    const two = SessionGuard.from(fitted.state, NOW);
    fold(two, Array.from({ length: 380 }, (_x, i) => 20 + i));
    fold(two, Array.from({ length: 20 }, (_x, i) => i));
    const v = acc.versions["1"]!;
    for (const { q, i } of stages) {
      expect(v.stages[`${q}#${i}`]!.reach).toBe(2);
      expect(v.stages[`${q}#${i}`]!.done).toBe(2);
    }
    expect(v.falls).toBe(2 * SESSION_CAPS.falls);
    expect(v.bosses.boss_x!.won[0]).toBe(2);
    console.log(
      `[session guard] a forgotten session replayed: +1 first reach and +1 first finish per stage (here ${stages.length} stages: ${2 * stages.length} events), ` +
        `+1 boss win per boss, and at most SESSION_CAPS once more (falls ${SESSION_CAPS.falls}, stuck ${SESSION_CAPS.stuck}, help ${SESSION_CAPS.help}, ` +
        `${SESSION_CAPS.replaysPerStage} replays per stage, ${SESSION_CAPS.bossAttempts} boss attempts, ${TELEMETRY_LIMITS.maxSessionSeconds} s played)`,
    );
  });
});

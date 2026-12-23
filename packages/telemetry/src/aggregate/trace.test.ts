import { describe, expect, it } from "vitest";
import { GameTraces, TELEMETRY_LIMITS, traceEvents, type SessionTrace, type TelemetryBatch, type TelemetryEvent } from "@gen/spec";
import { sanitizeBatch, type ClosedSet } from "./closed";
import { SAMPLE_GAME, closedFor, shuffled, synthSessions } from "./testing";
import { endOf, mergeGameTraces, mergeProbes, parseSeqs, seqRanges, traceItem, type TraceItem } from "./trace";
import { traceIdOf } from "./traceId";
import { stableJson } from "./util";

const GAME = SAMPLE_GAME.id;
const CLOSED: ClosedSet = { ...closedFor(SAMPLE_GAME), vehicles: ["car_a"], weapons: ["w_bow"] };
const DAY = "2026-12-14";
const PLAY = "traceplay0000000000001";

const item = (b: TelemetryBatch, day = DAY): TraceItem => traceItem(sanitizeBatch(b, CLOSED).batch, day);
const batch = (seq: number, over: Partial<TelemetryBatch> = {}): TelemetryBatch => ({
  v: 1, s: PLAY, g: GAME, gv: 1, seq, dev: "desktop", inp: "keyboard", kind: "top", diff: "standard", r: "2d", played: 30, wall: 30, ev: [], ...over,
});
const merge = (have: GameTraces | null, items: TraceItem[], epochs: number[] = [1]) => mergeGameTraces(have, items, { game: GAME, day: DAY, epochs })!;
const one = (batches: TelemetryBatch[]): SessionTrace => merge(null, batches.map((b) => item(b))).sessions[0]!;
const helps = (from: number, n: number): TelemetryEvent[] => Array.from({ length: n }, (_x, i) => ({ e: "help", t: from + i }));

describe("a play's trace", () => {
  it("holds its events in order and its totals, under an id that is not the play's own", () => {
    const t = one([
      batch(0, { ev: [{ e: "begin", t: 0 }], inp: "keyboard", scr: "l", load: "ok", hid: 1.1, idle: 10, menu: 2, fps: [0, 0, 1, 2, 3], acts: { jump: 2 }, veh: { car_a: 1.1 } }),
      batch(1, { ev: [{ e: "help", t: 40 }], inp: "gamepad", r: "3d", cam: "chase", played: 0.1, hid: 2.2, fps: [1, 0, 0, 0, 0], acts: { jump: 1, attack: 4 }, veh: { car_a: 2.2 }, wpn: { w_bow: 3 }, dmg: { grunt: 5 }, rebound: ["jump"], lost: 1 }),
      batch(3, { inp: "keyboard", played: 0.2 }),
    ]);
    expect(t).toEqual({
      id: traceIdOf(GAME, PLAY), day: DAY, gv: 1, dev: "desktop", inp: ["keyboard", "gamepad"], r: ["2d", "3d"], cam: ["chase"], scr: "l", load: "ok",
      fps: [1, 0, 1, 2, 3], played: 30.3, wall: 90, hidden: 3.3, idle: 10, menu: 2, seqs: "0-1,3", missing: 1, lost: 1, began: true, end: "open",
      acts: { attack: 4, jump: 3 }, rebound: ["jump"], veh: { car_a: 3.3 }, wpn: { w_bow: 3 }, dmg: { grunt: 5 },
      b: [{ q: 0, ev: [{ e: "begin", t: 0 }] }, { q: 1, ev: [{ e: "help", t: 40 }] }], path: [], cut: 0,
    });
  });

  it("is the same whatever order the batches arrive in, and in one run or several", () => {
    const batches = synthSessions(SAMPLE_GAME, 6, 3).map((b, i): TelemetryBatch => ({
      ...b, path: [{ a: "field", p: Array.from({ length: 24 }, (_x, j) => [b.seq * 120 + j * 5, (i + j) % 120, j]).flat() }],
    }));
    const want = stableJson(merge(null, batches.map((b) => item(b))));
    for (const seed of [1, 2, 3]) {
      const mixed = shuffled(batches, seed).map((b) => item(b));
      expect(stableJson(merge(null, mixed))).toBe(want);
      const cut = Math.floor((mixed.length * seed) / 4);
      expect(stableJson(merge(merge(null, mixed.slice(0, cut)), mixed.slice(cut)))).toBe(want);
    }
  });

  it("does not change when a batch number comes again", () => {
    const first = merge(null, [item(batch(0, { ev: [{ e: "begin", t: 0 }] }))]);
    expect(merge(first, [item(batch(0, { ev: helps(1, 5) }))])).toBe(first);
    const twice = one([batch(0, { ev: helps(1, 2) }), batch(0, { ev: helps(9, 2) })]);
    expect(traceEvents(twice)).toEqual(helps(1, 2));
    expect(twice.played).toBe(30);
  });

  it("writes batch numbers as ranges", () => {
    expect(seqRanges(new Set([16, 0, 1, 2, 14, 13]))).toBe("0-2,13-14,16");
    expect([...parseSeqs("0-2,13-14,16")]).toEqual([0, 1, 2, 13, 14, 16]);
    expect(parseSeqs("").size).toBe(0);
  });

  it("keeps the first events and the newest of a long play, and counts the rest, in any arrival order", () => {
    const batches = Array.from({ length: 50 }, (_x, q) => batch(q, { ev: helps(q * 100, 20) }));
    const t = one(batches);
    const all = batches.flatMap((b) => b.ev);
    const { traceEvents: max, traceHead: head } = TELEMETRY_LIMITS;
    expect(traceEvents(t)).toEqual([...all.slice(0, head), ...all.slice(-(max - head))]);
    expect(t.cut).toBe(all.length - max);
    let grown: GameTraces | null = null;
    for (const b of shuffled(batches, 5)) grown = merge(grown, [item(b)]);
    expect(grown!.sessions[0]).toEqual(t);
  });

  it("thins a long path evenly in time, in any arrival order", () => {
    const batches = Array.from({ length: 60 }, (_x, q) => batch(q, {
      path: [{ a: "field", p: Array.from({ length: 24 }, (_y, j) => [(q * 24 + j) * 5, q % 120, j]).flat() }],
    }));
    const t = one(batches);
    const times = t.path.flatMap(({ p }) => p.filter((_x, j) => j % 3 === 0));
    expect(times.length).toBeLessThanOrEqual(TELEMETRY_LIMITS.tracePathPoints);
    expect(times.length).toBeGreaterThan(TELEMETRY_LIMITS.tracePathPoints / 4);
    expect(new Set(times.slice(1).map((x, i) => x - times[i]!)).size).toBe(1);
    let grown: GameTraces | null = null;
    for (const b of shuffled(batches, 6)) grown = merge(grown, [item(b)]);
    expect(grown!.sessions[0]).toEqual(t);
  });
});

describe("how a play ended", () => {
  const won: TelemetryEvent = { e: "end", t: 9, r: "won", played: 9, falls: 0 };
  const quit: TelemetryEvent = { e: "quit", t: 10, played: 9 };
  const fault = (why: Extract<TelemetryEvent, { e: "fault" }>["why"]): TelemetryEvent => ({ e: "fault", t: 9, why });
  const restart: TelemetryEvent = { e: "restart", t: 11 };
  const step: TelemetryEvent = { e: "stage", t: 12, q: "q_intro", i: 0, k: "reach", n: 1 };
  it.each<[string, TelemetryEvent[], string]>([
    ["won, then left", [won, quit], "won"],
    ["lost", [{ ...won, r: "lost" }], "lost"],
    ["lost, then started again", [{ ...won, r: "lost" }, restart, step], "open"],
    ["lost, started again and won", [{ ...won, r: "lost" }, restart, won], "won"],
    ["the picture was lost and the page closed", [step, fault("webgl_lost"), quit], "fault"],
    ["the picture was lost and came back", [fault("webgl_lost"), fault("webgl_restored"), quit], "quit"],
    ["a script error the play went on after", [fault("script_error"), step, quit], "quit"],
    ["no renderer", [fault("renderer_failed")], "fault"],
    ["a fault that stops nothing", [fault("audio_failed")], "open"],
    ["left", [step, quit], "quit"],
    ["left and came back", [quit, { e: "resume", t: 12, played: 9 }], "open"],
    ["nothing", [], "open"],
  ])("%s", (_name, events, end) => expect(endOf(events)).toBe(end));
});

describe("a game's traces", () => {
  const { traceSessions, traceAutoSessions, probeSessions } = TELEMETRY_LIMITS;
  const play = (n: number, day: number, over: Partial<TelemetryBatch> = {}) =>
    item(batch(0, { s: `rotateplay${String(n).padStart(8, "0")}`, ...over }), `2026-12-${String(day).padStart(2, "0")}`);

  it("keep the newest plays of people and of scripts apart, and count what was removed", () => {
    const people = Array.from({ length: traceSessions + 5 }, (_x, n) => play(n, 1 + Math.floor(n / 5)));
    const scripts = Array.from({ length: traceAutoSessions + 2 }, (_x, n) => play(500 + n, 1 + n, { auto: true }));
    const file = merge(null, [...people, ...scripts]);
    expect(GameTraces.parse(file)).toEqual(file);
    expect(file.sessions.filter((t) => !t.auto)).toHaveLength(traceSessions);
    expect(file.sessions.filter((t) => t.auto)).toHaveLength(traceAutoSessions);
    expect(file.rotated).toBe(7);
    expect(file.sessions.filter((t) => !t.auto).some((t) => t.day === "2026-12-01")).toBe(false);
    expect(merge(file, [play(900, 30)]).rotated).toBe(8);
  });

  it("drop plays of versions before the current content first, though they are newer by day", () => {
    const old = Array.from({ length: 10 }, (_x, n) => play(n, 20, { gv: 2 }));
    const current = Array.from({ length: traceSessions - 4 }, (_x, n) => play(100 + n, 10, { gv: 3 }));
    const file = merge(null, [...old, ...current], [1, 3]);
    expect(file).toMatchObject({ epoch: 3, version: 3, rotated: 6 });
    expect(file.sessions.filter((t) => t.gv === 3)).toHaveLength(traceSessions - 4);
    expect(file.sessions.filter((t) => t.gv === 2)).toHaveLength(4);
  });

  it("probe plays carry their game and keep the newest", () => {
    const probes = Array.from({ length: probeSessions + 3 }, (_x, n) => play(n, 1 + Math.floor(n / 3), { auto: true, probe: true }));
    const file = mergeProbes(null, probes, DAY)!;
    expect(file.sessions).toHaveLength(probeSessions);
    expect(file.rotated).toBe(3);
    expect(file.sessions.every((t) => t.game === GAME && t.probe)).toBe(true);
    expect(mergeProbes(file, [probes[probes.length - 1]!], DAY)).toBe(file);
  });
});

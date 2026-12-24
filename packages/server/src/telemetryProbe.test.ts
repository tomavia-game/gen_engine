import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TELEMETRY_LIMITS, parseTelemetryBatch, type ProbeFile, type TelemetryBatch } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { closedSetFromSpec, traceIdOf } from "@gen/telemetry";
import { sanitizeBatch } from "@gen/telemetry/aggregate/closed";
import { versionKeys } from "./keys";
import { bundleWorld } from "./telemetryExport";
import { PROBE_LEDGER_KEEP, checkProbe, newProbePlayId, probeBatches, sendProbe, type ProbeFiles, type ProbeSent } from "./telemetryProbe";
import { makeTestServer, putTestGame } from "./testing";

const GAME = "lanternfox0001";
const BASE = "http://test.local";
const LEDGER = "telemetry/probe-sent.json";
const spec = FIXTURES.top_lanternfox!;
const TODAY = "2026-12-14";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 14, 10, 0, 7) });
});
afterEach(() => {
  vi.useRealTimers();
});

function memoryFiles(initial: Record<string, unknown> = {}) {
  const held = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const files: ProbeFiles = {
    read: async (path) => held.get(path) ?? null,
    write: async (path, text) => void held.set(path, text),
  };
  return { files, ledger: () => JSON.parse(held.get(LEDGER)!) as { v: number; sent: ProbeSent[] } };
}

interface FakeSite {
  counts?: boolean;
  countsGrow?: boolean;
  telemetry?: boolean;
  answer?: (batch: TelemetryBatch) => Response | undefined;
}

function fakeSite({ counts = true, countsGrow = true, telemetry = true, answer }: FakeSite = {}) {
  const posted: TelemetryBatch[] = [];
  const stored = new Set<number>();
  const urls: string[] = [];
  const day = (d: string, accepted: number) => ({ day: d, accepted, duplicate: 0, refused: 0, reasons: {} });
  const fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    urls.push(url);
    const path = url.slice(BASE.length);
    if (path === "/api/health") {
      const accepted = 5 + (countsGrow ? stored.size : 0);
      return Response.json({ ok: true, ...(telemetry ? { telemetry } : {}), ...(counts ? { telemetryCounts: { today: day(TODAY, accepted), yesterday: day("2026-12-13", 0) } } : {}) });
    }
    if (path === "/api/games?limit=5") return Response.json({ games: [{ id: GAME, version: 3, specUrl: "/files/bundle.json" }, { id: "othergame001", version: 1, specUrl: "/x" }] });
    if (path === "/files/bundle.json") return Response.json({ spec });
    const batch = JSON.parse(String(init?.body)) as TelemetryBatch;
    posted.push(batch);
    const special = answer?.(batch);
    if (special) return special;
    if (stored.has(batch.seq)) return Response.json({ stored: false, why: "duplicate" });
    stored.add(batch.seq);
    return new Response(null, { status: 204 });
  };
  return { fetch, posted, urls };
}

function runSend(fetch: (url: string, init?: RequestInit) => Promise<Response>, files: ProbeFiles, extra: { game?: string; ledger?: string } = {}) {
  const lines: string[] = [];
  const slept: number[] = [];
  const ok = sendProbe({
    base: `${BASE}/`,
    fetch,
    now: () => Date.now(),
    sleep: async (ms) => {
      slept.push(ms);
      vi.setSystemTime(Date.now() + ms);
    },
    files,
    log: (line) => lines.push(line),
    ...extra,
  });
  return ok.then((passed) => ({ passed, lines, slept }));
}

describe("telemetry:probe send", () => {
  it("builds batches the contract accepts and the export keeps whole, for every fixture game", () => {
    for (const [id, game] of Object.entries(FIXTURES)) {
      const playId = newProbePlayId();
      expect(playId).toMatch(/^[A-Za-z0-9_-]{22}$/);
      const world = bundleWorld(game);
      const closed = closedSetFromSpec(game, world.ids, world.sizes);
      for (const batch of probeBatches(game, { id: GAME, version: 1 }, playId)!) {
        expect(parseTelemetryBatch(batch), id).toEqual(batch);
        expect(sanitizeBatch(batch, closed).dropped, `${id} ${batch.seq}`).toBe(0);
      }
    }
  });

  it("posts 1, 0, 2 and 1 again, sees the counts grow and writes the trace id to the ledger", async () => {
    const site = fakeSite();
    const old = Array.from({ length: PROBE_LEDGER_KEEP }, (_, i) => ({ id: `${i}`.padStart(12, "0"), day: `2026-11-${10 + i}`, game: GAME }));
    const { files, ledger } = memoryFiles({ [LEDGER]: { v: 1, sent: old } });
    const { passed, lines } = await runSend(site.fetch, files, { ledger: LEDGER });
    expect(lines.filter((l) => !l.startsWith("notice: "))).toEqual([]);
    expect(passed).toBe(true);
    expect(site.posted.map((b) => b.seq)).toEqual([1, 0, 2, 1]);
    for (const b of site.posted) expect(b).toMatchObject({ probe: true, auto: true, g: GAME, gv: 3 });
    const id = traceIdOf(GAME, site.posted[0]!.s);
    expect(lines.at(-1)).toBe(`notice: trace id: ${id}`);
    expect(ledger()).toEqual({ v: 1, sent: [...old.slice(1), { id, day: TODAY, game: GAME }] });

    const before = site.urls.length;
    const again = await runSend(site.fetch, files, { ledger: LEDGER });
    expect(again.passed).toBe(true);
    expect(again.lines).toEqual([`notice: a probe was already sent on ${TODAY}; nothing sent`]);
    expect(site.urls).toHaveLength(before);
  });

  it("passes without counts when health gives none", async () => {
    const { passed, slept } = await runSend(fakeSite({ counts: false }).fetch, memoryFiles().files);
    expect(passed).toBe(true);
    expect(slept).toEqual([]);
  });

  it("fails at a refused batch, names it and leaves the ledger alone", async () => {
    const site = fakeSite({ answer: (b) => (b.seq === 0 ? Response.json({ stored: false, why: "session_cap" }) : undefined) });
    const { files, ledger } = memoryFiles({ [LEDGER]: { v: 1, sent: [] } });
    const { passed, lines } = await runSend(site.fetch, files, { ledger: LEDGER });
    expect(passed).toBe(false);
    expect(lines.at(-1)).toBe("warning: probe failed at batch 0: answered 200, session_cap");
    expect(ledger().sent).toEqual([]);
  });

  it("never prints a reason it does not know", async () => {
    const site = fakeSite({ answer: () => Response.json({ stored: false, why: "::error::made up" }) });
    const { lines } = await runSend(site.fetch, memoryFiles().files);
    expect(lines.at(-1)).toBe("warning: probe failed at batch 1: answered 200, no known reason");
  });

  it("fails when a repeat is stored, when telemetry is off and when the site cannot be reached", async () => {
    const twice = await runSend(fakeSite({ answer: () => new Response(null, { status: 204 }) }).fetch, memoryFiles().files);
    expect(twice.lines.at(-1)).toContain("warning: probe failed at repeat: ");
    const off = await runSend(fakeSite({ telemetry: false }).fetch, memoryFiles().files);
    expect(off.lines).toEqual(["warning: probe failed at health: telemetry is not on"]);
    const down = await runSend(async () => { throw new TypeError("fetch failed"); }, memoryFiles().files);
    expect(down.lines).toEqual(["warning: probe failed at health: the request failed (TypeError)"]);
    for (const r of [twice, off, down]) expect(r.passed).toBe(false);
  });

  it("waits 70 seconds for the counts and fails when they do not grow", async () => {
    const { passed, lines, slept } = await runSend(fakeSite({ countsGrow: false }).fetch, memoryFiles().files);
    expect(passed).toBe(false);
    expect(slept).toEqual(Array.from({ length: 7 }, () => 10_000));
    expect(lines.at(-1)).toContain("warning: probe failed at counts: ");
  });

  it("goes through the real route: three batches stored with probe set, none as a person", async () => {
    const { handler, deps } = makeTestServer();
    const game = await putTestGame(deps.storage, GAME, 1);
    const key = versionKeys(GAME, 1).bundle;
    await deps.storage.putFile(key, new TextEncoder().encode(JSON.stringify({ spec })), { contentType: "application/json" });
    await deps.storage.putGame({ ...game, publishedAt: 1, specUrl: deps.storage.publicUrl(key) });
    const { passed, lines, slept } = await runSend((url, init) => handler(new Request(url, init)), memoryFiles().files, { game: GAME });
    expect(lines.filter((l) => !l.startsWith("notice: "))).toEqual([]);
    expect(passed).toBe(true);
    expect(slept.length).toBeGreaterThan(0);
    const rows = await deps.storage.listTelemetry(TODAY, null, 10);
    expect(rows.map((t) => t.batch.seq).sort()).toEqual([0, 1, 2]);
    for (const t of rows) {
      expect(t.batch.probe).toBe(true);
      expect(t.newSender).toBeUndefined();
    }
    expect(lines.at(-1)).toBe(`notice: trace id: ${traceIdOf(GAME, rows[0]!.batch.s)}`);
  });
});

describe("telemetry:probe check", () => {
  const sent = (id: string, day: string): ProbeSent => ({ id, day, game: GAME });
  const A = "aaaaaaaaaaaa";
  const B = "bbbbbbbbbbbb";

  function probeFile(sessions: [string, string][], rotated = 0): ProbeFile {
    return {
      v: 1, generatedAt: TODAY, rotated,
      sessions: sessions.map(([id, day]) => ({
        id, day, game: GAME, gv: 1, auto: true, probe: true, dev: "desktop", inp: ["keyboard"], r: ["2d"], played: 3, wall: 3, hidden: 0, idle: 0, menu: 0,
        seqs: "0-2", missing: 0, lost: 0, began: true, end: "quit", acts: {}, rebound: [], b: [], path: [], cut: 0,
      })),
    };
  }

  async function runCheck(ledger: ProbeSent[] | string | null, probe: ProbeFile | null) {
    const lines: string[] = [];
    const { files } = memoryFiles({
      ...(ledger ? { "t/probe-sent.json": typeof ledger === "string" ? ledger : { v: 1, sent: ledger } } : {}),
      ...(probe ? { "t/probe.json": probe } : {}),
    });
    const passed = await checkProbe({ dir: "t", now: () => Date.now(), files, log: (l) => lines.push(l) });
    return { passed, lines };
  }

  it("has nothing to check without a ledger or with only today's probe", async () => {
    const nothing = { passed: true, lines: ["notice: no probe old enough to check yet"] };
    expect(await runCheck(null, null)).toEqual(nothing);
    const early = await runCheck([sent(A, TODAY)], null);
    expect(early).toEqual({ passed: true, lines: [`notice: today's probe ${A} is not in the export yet; a run after the settle window brings it`, ...nothing.lines] });
    const arrived = await runCheck([sent(A, TODAY)], probeFile([[A, TODAY]]));
    expect(arrived.lines[0]).toBe(`notice: today's probe ${A} is in the export`);
  });

  it("passes when every older probe is in the export", async () => {
    const r = await runCheck([sent(A, "2026-12-12"), sent(B, "2026-12-13"), sent("cccccccccccc", TODAY)], probeFile([[A, "2026-12-12"], [B, "2026-12-13"]]));
    expect(r).toEqual({
      passed: true,
      lines: ["notice: today's probe cccccccccccc is not in the export yet; a run after the settle window brings it", "notice: 2 of 2 probes are in the export, 0 rotated out"],
    });
  });

  it("fails for a probe that never arrived, also when the probe file is missing", async () => {
    const line = `warning: probe ${B} sent on 2026-12-13 never reached the export`;
    expect(await runCheck([sent(A, "2026-12-12"), sent(B, "2026-12-13")], probeFile([[A, "2026-12-12"]]))).toEqual({ passed: false, lines: [line] });
    expect(await runCheck([sent(B, "2026-12-13")], null)).toEqual({ passed: false, lines: [line] });
  });

  it("does not check a probe the full file has rotated out, but does when the file is not full", async () => {
    const full = Array.from({ length: TELEMETRY_LIMITS.probeSessions }, (_, i) => [i.toString(16).padStart(12, "0"), "2026-12-13"] as [string, string]);
    expect((await runCheck([sent(A, "2026-12-10")], probeFile(full, 4))).passed).toBe(true);
    expect((await runCheck([sent(A, "2026-12-10")], probeFile([[B, "2026-12-13"]]))).passed).toBe(false);
  });

  it("fails on a ledger it cannot read", async () => {
    expect(await runCheck("{nope", null)).toEqual({ passed: false, lines: ["warning: probe-sent.json cannot be read"] });
  });
});

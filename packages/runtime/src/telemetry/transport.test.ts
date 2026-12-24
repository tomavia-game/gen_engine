import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TELEMETRY_LIMITS, TELEMETRY_REFUSALS, TelemetryBatch } from "@gen/spec";
import { CLAIM_MS, QUEUE_PREFIX } from "./queueStore";
import { ANSWER_TIMEOUT_MS, createTransport, withoutNewerFields, type TransportEnv, type TransportOptions } from "./transport";

const SESSION = "AAAAAAAAAAAAAAAAAAAAAA";
const URL = "/api/telemetry";
const HOUR = 3_600_000;

const batchOf = (seq: number, over: Partial<TelemetryBatch> = {}): TelemetryBatch => ({
  v: 1, s: SESSION, g: "abcd1234", gv: 1, seq, dev: "desktop", inp: "keyboard",
  kind: "side", diff: "standard", r: "2d", played: 1, wall: 1, ev: seq === 0 ? [{ e: "begin", t: 0 }] : [], ...over,
});

type Reply = number | "error" | "hang" | { status?: number; body: unknown };

function server(...replies: Reply[]) {
  const got: { url: string; init: RequestInit; batch: TelemetryBatch }[] = [];
  let i = 0;
  const fetch = vi.fn((url: string, init: RequestInit) => {
    got.push({ url, init, batch: JSON.parse(init.body as string) });
    const r = replies[Math.min(i++, replies.length - 1)]!;
    if (r === "error") return Promise.reject(new Error("offline"));
    if (r === "hang") return new Promise<never>(() => undefined);
    const status = typeof r === "number" ? r : (r.status ?? 200);
    const json = () => (typeof r === "number" ? Promise.reject(new Error("no body")) : Promise.resolve(r.body));
    return Promise.resolve({ status, ok: status >= 200 && status < 300, json });
  });
  return { fetch, got, seqs: () => got.map((g) => g.batch.seq) };
}

function memory(initial: Record<string, unknown> = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  const reads: string[] = [];
  const storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => {
      reads.push(k);
      return map.get(k) ?? null;
    },
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
  const queue = (session = SESSION) => {
    const raw = map.get(QUEUE_PREFIX + session);
    return raw === undefined ? null : (JSON.parse(raw) as { at: number; endpoint: string; batches: TelemetryBatch[]; claim?: number });
  };
  return { map, reads, storage, queue };
}

function make(env: TransportEnv, over: Partial<TransportOptions> = {}) {
  return createTransport({ session: SESSION, ...over }, { navigator: null, window: null, ...env });
}

const settle = () => vi.advanceTimersByTimeAsync(0);
const seconds = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("sending", () => {
  it("posts with keepalive and no credentials, one at a time and in order", async () => {
    const s = server(204);
    const t = make({ fetch: s.fetch });
    for (let i = 0; i < 3; i++) t.send(URL, batchOf(i), false);
    expect(s.got).toHaveLength(1);
    await settle();
    expect(s.seqs()).toEqual([0, 1, 2]);
    expect(s.got[0]!.url).toBe(URL);
    expect(s.got[0]!.init).toMatchObject({ method: "POST", keepalive: true, credentials: "omit" });
    expect(s.got[0]!.batch).toEqual(batchOf(0));
    expect(t.status()).toEqual({ state: "sending", sent: 3, queued: 0, lost: 0 });
  });

  for (const failure of ["error", 500, 429] as const) {
    it(`a first batch that fails (${failure}) is kept, tried again and arrives before the next`, async () => {
      const s = server(failure, 204);
      const t = make({ fetch: s.fetch });
      t.send(URL, batchOf(0), false);
      t.send(URL, batchOf(1), false);
      await settle();
      expect(s.seqs()).toEqual([0]);
      expect(t.status()).toMatchObject({ state: "waiting", sent: 0, queued: 2 });
      await seconds(2);
      expect(s.seqs()).toEqual([0, 0, 1]);
      expect(t.status()).toMatchObject({ state: "sending", sent: 2, queued: 0, lost: 0 });
    });
  }

  it("waits longer after each failure, up to a minute, never gives up, and starts over after a success", async () => {
    const s = server(...new Array<Reply>(7).fill(503), 204, 503, 204);
    const t = make({ fetch: s.fetch });
    t.send(URL, batchOf(0), false);
    await settle();
    let n = 1;
    for (const wait of [2, 5, 15, 30, 60, 60, 60]) {
      await seconds(wait - 1);
      expect(s.got).toHaveLength(n);
      await seconds(1);
      expect(s.got).toHaveLength(++n);
    }
    t.send(URL, batchOf(1), false);
    await settle();
    expect(s.got).toHaveLength(9);
    await seconds(2);
    expect(s.got).toHaveLength(10);
    expect(t.status()).toMatchObject({ sent: 2, queued: 0 });
    expect(t.stopped).toBe(false);
  });

  it("a request without an answer counts as failed", async () => {
    const s = server("hang", 204);
    const t = make({ fetch: s.fetch });
    t.send(URL, batchOf(0), false);
    await vi.advanceTimersByTimeAsync(ANSWER_TIMEOUT_MS);
    expect(t.status().state).toBe("waiting");
    await seconds(2);
    expect(t.status()).toMatchObject({ state: "sending", sent: 1 });
  });

  it("offline, waits for the connection instead of trying", async () => {
    const s = server(204);
    const win = new EventTarget();
    const navigator = { onLine: false };
    const t = make({ fetch: s.fetch, navigator, window: win });
    t.send(URL, batchOf(0), false);
    await seconds(300);
    expect(s.got).toHaveLength(0);
    expect(t.status().state).toBe("waiting");
    navigator.onLine = true;
    win.dispatchEvent(new Event("online"));
    await settle();
    expect(t.status()).toMatchObject({ state: "sending", sent: 1 });
  });

  it("never throws, even when fetch throws, is missing or the beacon throws", async () => {
    const boom = () => {
      throw new Error("boom");
    };
    const t = make({ fetch: boom, navigator: { sendBeacon: boom } });
    expect(() => t.send(URL, batchOf(0), true)).not.toThrow();
    expect(() => t.send(URL, batchOf(1), false)).not.toThrow();
    const none = make({ fetch: null });
    expect(() => none.send(URL, batchOf(0), false)).not.toThrow();
    await settle();
    expect(none.status()).toMatchObject({ state: "waiting", queued: 1 });
  });
});

describe("a full queue", () => {
  it("drops the oldest batch that is not the first, and tells", async () => {
    const onLost = vi.fn();
    const s = server("error");
    const t = make({ fetch: s.fetch }, { onLost });
    for (let i = 0; i < TELEMETRY_LIMITS.queueBatches + 2; i++) t.send(URL, batchOf(i), false);
    await settle();
    expect(onLost).toHaveBeenCalledTimes(2);
    expect(t.status()).toMatchObject({ queued: TELEMETRY_LIMITS.queueBatches, lost: 2 });
    s.fetch.mockImplementation((_u, init) => {
      s.got.push({ url: "", init, batch: JSON.parse(init.body as string) });
      return Promise.resolve({ status: 204, ok: true, json: () => Promise.reject(new Error()) });
    });
    s.got.length = 0;
    await seconds(2);
    expect(s.seqs().slice(0, 3)).toEqual([0, 3, 4]);
    expect(s.seqs()).toHaveLength(TELEMETRY_LIMITS.queueBatches);
  });

  it("is bounded in bytes too, and refuses one batch over the size limit", async () => {
    const t = make({ fetch: server("error").fetch });
    const fat = (seq: number, n: number) => batchOf(seq, { ev: Array.from({ length: n }, (_, i) => ({ e: "help" as const, t: i })) });
    t.send(URL, fat(0, 3000), false);
    expect(t.status()).toMatchObject({ queued: 0, lost: 1 });
    const bytes = JSON.stringify(fat(1, 900)).length;
    expect(bytes).toBeLessThan(TELEMETRY_LIMITS.batchBytes);
    for (let i = 0; i < 38; i++) t.send(URL, fat(i, 900), false);
    expect(t.status().queued).toBe(Math.floor(TELEMETRY_LIMITS.queueBytes / bytes));
  });
});

describe("the older form", () => {
  const newer = (seq: number) => batchOf(seq, {
    probe: true, scr: "m", load: "ok", lost: 1, hid: 2, idle: 3, menu: 4, path: [{ a: "field", p: [0, 1, 2] }], veh: { van: 1 }, wpn: { bat: 1 }, dmg: { wolf: 1 },
    ev: [
      { e: "help", t: 0 },
      { e: "stage_done", t: 5, q: "q1", i: 0, k: "reach", dt: 4, falls: 0, n: 1, read: 2 },
      { e: "stuck", t: 6, a: "field", x: 1, y: 2, gx: 3, gy: 4, how: "pushing", dt: 45, mv: 90, p: ["jump"] },
      { e: "stuck", t: 7, a: "field", x: 1, y: 2, gx: 3, gy: 4, ga: "cave", how: "far", dt: 45, mv: 0 },
      { e: "fault", t: 7, why: "script_error" },
      { e: "ui", t: 7, w: "map", dt: 1 },
      { e: "cam", t: 7, to: "first" },
      { e: "quit", t: 8, played: 8, x: 1, y: 2, how: "closed" },
    ],
  });

  it("has none of the newer fields and events, and is null when nothing changes", () => {
    expect(TelemetryBatch.safeParse(newer(1)).success).toBe(true);
    expect(withoutNewerFields(batchOf(0))).toBeNull();
    expect(withoutNewerFields(newer(1))).toEqual(batchOf(1, {
      ev: [
        { e: "help", t: 0 },
        { e: "stage_done", t: 5, q: "q1", i: 0, k: "reach", dt: 4, falls: 0, n: 1 },
        { e: "stuck", t: 6, a: "field", x: 1, y: 2, gx: 3, gy: 4, how: "idle", dt: 45 },
        { e: "stuck", t: 7, a: "field", x: 1, y: 2, how: "far", dt: 45 },
        { e: "quit", t: 8, played: 8 },
      ],
    }));
  });

  it("is sent once after a 400, and for the rest of the play once it was accepted", async () => {
    const s = server(400, 204, 204);
    const t = make({ fetch: s.fetch });
    t.send(URL, newer(1), false);
    t.send(URL, newer(2), false);
    await settle();
    expect(s.got.map((g) => [g.batch.seq, g.batch.scr])).toEqual([[1, "m"], [1, undefined], [2, undefined]]);
    expect(t.status()).toMatchObject({ sent: 2, lost: 0 });
  });

  it("refused too, the batch is dropped and counted, and the play goes on", async () => {
    const onLost = vi.fn();
    const s = server(400, 400, 400, 204);
    const t = make({ fetch: s.fetch }, { onLost });
    t.send(URL, newer(1), false);
    t.send(URL, batchOf(2), false);
    t.send(URL, batchOf(3), false);
    await settle();
    expect(s.seqs()).toEqual([1, 1, 2, 3]);
    expect(onLost).toHaveBeenCalledTimes(2);
    expect(t.status()).toMatchObject({ state: "sending", sent: 1, queued: 0, lost: 2 });
  });
});

describe("final answers", () => {
  for (const why of TELEMETRY_REFUSALS.filter((w) => w !== "duplicate")) {
    it(`"${why}" stops the play's sending and shows in the status`, async () => {
      const s = server({ body: { stored: false, why } });
      const t = make({ fetch: s.fetch });
      const seen: string[] = [];
      t.subscribe((x) => seen.push(x.state));
      t.send(URL, batchOf(0), false);
      t.send(URL, batchOf(1), false);
      await settle();
      t.send(URL, batchOf(2), false);
      await seconds(120);
      expect(s.got).toHaveLength(1);
      expect(t.stopped).toBe(true);
      expect(t.status()).toEqual({ state: "refused", why, sent: 0, queued: 0, lost: 0 });
      expect(seen[0]).toBe("sending");
      expect(seen.at(-1)).toBe("refused");
    });
  }

  it("a duplicate is a success, and so is a 200 nobody can read", async () => {
    const s = server({ body: { stored: false, why: "duplicate" } }, 200, { body: { stored: true } });
    const t = make({ fetch: s.fetch });
    for (let i = 0; i < 3; i++) t.send(URL, batchOf(i), false);
    await settle();
    expect(t.status()).toEqual({ state: "sending", sent: 3, queued: 0, lost: 0 });
  });

  it("a refusal word it does not know is not repeated", async () => {
    const t = make({ fetch: server({ body: { stored: false, why: "<b>new</b>" } }).fetch });
    t.send(URL, batchOf(0), false);
    await settle();
    expect(t.status()).toEqual({ state: "refused", sent: 0, queued: 0, lost: 0 });
  });

  for (const status of [404, 410]) {
    it(`${status} stops the play`, async () => {
      const s = server(status);
      const t = make({ fetch: s.fetch });
      t.send(URL, batchOf(0), false);
      t.send(URL, batchOf(1), false);
      await seconds(120);
      expect(s.got).toHaveLength(1);
      expect(t.status()).toMatchObject({ state: "stopped", why: "unknown_game", queued: 0 });
    });
  }
});

describe("a page that hides", () => {
  const beaconing = () => {
    const sent: Blob[] = [];
    const sendBeacon = vi.fn((_u: string, d?: BodyInit | null) => (sent.push(d as Blob), true));
    return { sent, sendBeacon };
  };

  it("beacons every queued batch once, keeps them and writes them down; the answers after the return clear both", async () => {
    const b = beaconing();
    const m = memory();
    const s = server("error", 204);
    const t = make({ fetch: s.fetch, navigator: b, storage: () => m.storage });
    t.send(URL, batchOf(0), false);
    await settle();
    expect(m.map.size).toBe(0);
    t.send(URL, batchOf(1), true);
    t.hide();
    expect(b.sendBeacon).toHaveBeenCalledTimes(2);
    expect(b.sent[0]!.type).toBe("application/json");
    expect(JSON.parse(await b.sent[0]!.text())).toEqual(batchOf(0));
    expect(m.queue()).toMatchObject({ endpoint: URL, batches: [batchOf(0), batchOf(1)] });
    await seconds(120);
    expect(s.got).toHaveLength(1);
    t.show();
    await settle();
    expect(s.seqs()).toEqual([0, 0, 1]);
    expect(m.map.size).toBe(0);
    expect(t.status()).toMatchObject({ sent: 2, queued: 0 });
  });

  it("each answer removes its batch from storage too", async () => {
    const m = memory();
    const s = server(204, "error");
    const t = make({ fetch: s.fetch, navigator: beaconing(), storage: () => m.storage });
    t.hide();
    t.send(URL, batchOf(0), true);
    t.send(URL, batchOf(1), true);
    t.show();
    await settle();
    expect(m.queue()!.batches.map((x) => x.seq)).toEqual([1]);
  });

  it("falls back to fetch when the beacon refuses, and a clean end leaves nothing in storage", async () => {
    const m = memory();
    const s = server(204);
    const t = make({ fetch: s.fetch, navigator: { sendBeacon: () => false }, storage: () => m.storage });
    t.send(URL, batchOf(0), true);
    t.close();
    expect(m.queue()).not.toBeNull();
    await settle();
    expect(s.seqs()).toEqual([0]);
    expect(m.map.size).toBe(0);
  });

  it("switched off: the queue and the stored queue are gone and nothing more is sent", async () => {
    const m = memory();
    const s = server("error");
    const t = make({ fetch: s.fetch, navigator: beaconing(), storage: () => m.storage });
    t.send(URL, batchOf(0), true);
    expect(m.map.size).toBe(1);
    t.clear();
    expect(m.map.size).toBe(0);
    t.show();
    t.send(URL, batchOf(1), true);
    await seconds(120);
    expect(s.got).toHaveLength(0);
    expect(t.status()).toMatchObject({ state: "stopped", why: "switched_off", queued: 0 });
  });

  it("a storage that refuses is told once and stops nothing", async () => {
    const onStorageFailed = vi.fn();
    const s = server(204);
    const denied = () => {
      throw new Error("SecurityError");
    };
    const t = make({ fetch: s.fetch, navigator: beaconing(), storage: denied }, { onStorageFailed });
    t.send(URL, batchOf(0), true);
    t.hide();
    t.show();
    await settle();
    expect(onStorageFailed).toHaveBeenCalledTimes(1);
    expect(t.status().sent).toBe(1);
  });
});

describe("what earlier page loads left behind", () => {
  const OTHER = "BBBBBBBBBBBBBBBBBBBBBB";
  const left = (over: Record<string, unknown> = {}) => ({ at: Date.now() - HOUR, endpoint: URL, batches: [batchOf(0, { s: OTHER }), batchOf(1, { s: OTHER })], ...over });

  it("is claimed, delivered and removed, and does not count as this play's", async () => {
    const m = memory({ [QUEUE_PREFIX + OTHER]: left() });
    const s = server("hang");
    s.fetch.mockImplementationOnce((_u, init) => {
      expect(m.queue(OTHER)!.claim).toBe(Date.now());
      s.got.push({ url: "", init, batch: JSON.parse(init.body as string) });
      return Promise.resolve({ status: 204, ok: true, json: () => Promise.reject(new Error()) });
    });
    const t = make({ fetch: s.fetch, storage: () => m.storage });
    await settle();
    expect(m.queue(OTHER)!.batches.map((b) => b.seq)).toEqual([1]);
    expect(m.queue(OTHER)!.at).toBe(Date.now() - HOUR);
    s.fetch.mockImplementation(() => Promise.resolve({ status: 200, ok: true, json: () => Promise.resolve({ stored: false, why: "duplicate" }) }));
    await vi.advanceTimersByTimeAsync(ANSWER_TIMEOUT_MS + 2000);
    expect(m.map.size).toBe(0);
    expect(t.status()).toEqual({ state: "sending", sent: 0, queued: 0, lost: 0 });
  });

  it("is left alone while another tab has just claimed it, and taken when that claim is old", async () => {
    const fresh = memory({ [QUEUE_PREFIX + OTHER]: left({ claim: Date.now() - CLAIM_MS + 1000 }) });
    const s = server(204);
    make({ fetch: s.fetch, storage: () => fresh.storage });
    await settle();
    expect(s.got).toHaveLength(0);
    expect(fresh.map.size).toBe(1);
    const old = memory({ [QUEUE_PREFIX + OTHER]: left({ claim: Date.now() - CLAIM_MS }) });
    make({ fetch: s.fetch, storage: () => old.storage });
    await settle();
    expect(s.seqs()).toEqual([0, 1]);
    expect(old.map.size).toBe(0);
  });

  it("is deleted when it is too old or not readable; other keys are never read", async () => {
    const m = memory({
      [QUEUE_PREFIX + OTHER]: left({ at: Date.now() - TELEMETRY_LIMITS.orphanHours * HOUR - 1 }),
      [`${QUEUE_PREFIX}broken`]: "{", [`${QUEUE_PREFIX}empty`]: left({ batches: [{ note: "x" }] }),
      "gx.telemetry": "on", "gen.games.v1": "secret",
    });
    const s = server(204);
    make({ fetch: s.fetch, storage: () => m.storage });
    await settle();
    expect(s.got).toHaveLength(0);
    expect([...m.map.keys()]).toEqual(["gx.telemetry", "gen.games.v1"]);
    expect(m.reads.every((k) => k.startsWith(QUEUE_PREFIX))).toBe(true);
  });

  it("goes on when this play is refused, and its own refusal does not touch this play", async () => {
    const m = memory({ [QUEUE_PREFIX + OTHER]: left() });
    const refused = { body: { stored: false, why: "session_cap" } };
    const s = server(refused, 204);
    const t = make({ fetch: s.fetch, storage: () => m.storage });
    t.send(URL, batchOf(0), false);
    await settle();
    expect(s.got.map((g) => g.batch.s)).toEqual([OTHER, SESSION]);
    expect(m.map.size).toBe(0);
    expect(t.status()).toMatchObject({ state: "sending", sent: 1 });
  });

  it("is cleared with this play's queue when play data is switched off", async () => {
    const m = memory({ [QUEUE_PREFIX + OTHER]: left() });
    const t = make({ fetch: server("error").fetch, storage: () => m.storage });
    await settle();
    t.clear();
    expect(m.map.size).toBe(0);
  });
});

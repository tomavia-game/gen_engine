import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { TELEMETRY_LIMITS, type TelemetryBatch } from "@gen/spec";
import { LocalStorage } from "./storage/local";
import { makeTestServer, putTestGame, req, sampleTelemetryBatch } from "./testing";
import { keyedHash, senderHash } from "./telemetry";
import { loadConfig } from "./config";
import { dayKey } from "./util";

// Random ids can be fixed for one test (a name collision inside a minute); otherwise real.
const ids = vi.hoisted(() => ({ queue: [] as string[] }));
vi.mock("./util", async (orig) => {
  const m = await orig<typeof import("./util")>();
  return { ...m, newId: (len?: number) => ids.queue.shift() ?? m.newId(len) };
});

const GAME = "testgame0001";

async function setup(env: Record<string, string> = {}) {
  const server = makeTestServer(env);
  await putTestGame(server.deps.storage, GAME, 1);
  return server;
}

/** A distinct valid session id per number. */
const sid = (n: number) => `sess${String(n).padStart(16, "0")}`;

const post = (body: unknown, headers: Record<string, string> = {}) => req("POST", "/api/telemetry", body, headers);

async function code(res: Response): Promise<string> {
  return ((await res.json()) as { code: string }).code;
}

/** Every stored telemetry file under the data dir, as [day, file name]. */
function storedFiles(dataDir: string): [string, string][] {
  const root = join(dataDir, "telemetry");
  let days: string[];
  try {
    days = readdirSync(root);
  } catch {
    return [];
  }
  return days.flatMap((d) => readdirSync(join(root, d)).map((f) => [d, f] as [string, string]));
}

describe("POST /api/telemetry", () => {
  it("stores a valid batch exactly as sent and lists it back, from a beacon or a fetch", async () => {
    const { handler, deps, dataDir } = await setup();
    const a = sampleTelemetryBatch();
    const b = sampleTelemetryBatch({ seq: 1, ev: [{ e: "resume", t: 50 }] });
    // sendBeacon with a string body sends text/plain; fetch with keepalive sends application/json.
    const r1 = await handler(post(a, { "content-type": "text/plain;charset=UTF-8" }));
    expect(r1.status).toBe(204);
    expect(await r1.text()).toBe("");
    const r2 = await handler(post(b));
    expect(r2.status).toBe(204);

    const files = storedFiles(dataDir);
    expect(files).toHaveLength(2);
    const day = files[0][0];
    expect(day).toBe(dayKey());
    // Whole minutes only (code review 3, m9): the name holds the arrival minute in ms.
    for (const [, f] of files) {
      expect(f).toMatch(/^\d{13}#[a-z0-9]{8}\.json$/);
      expect(Number(f.slice(0, 13)) % 60_000).toBe(0);
    }

    const listed = await deps.storage.listTelemetry(day, null, 10);
    // Both usually arrive in the same minute, when the random suffix decides the order.
    expect(listed.map((t) => t.batch).sort((x, y) => x.seq - y.seq)).toEqual([a, b]);
    expect(listed[0].key < listed[1].key).toBe(true);
    expect(listed[0].day).toBe(day);
    expect(listed[0].receivedAt % 60_000).toBe(0);
    expect(Date.now() - listed[0].receivedAt).toBeLessThan(120_000);

    // The stored record holds the batch and its arrival time: nothing about the sender.
    const raw = readFileSync(join(dataDir, "telemetry", day, files[0][1]), "utf8");
    const recs = files.map(([, f]) => JSON.parse(readFileSync(join(dataDir, "telemetry", day, f), "utf8")) as { receivedAt: number; batch: TelemetryBatch; newSender?: true });
    // The batch, its arrival time and one bit: this sender's first session of the game today (on its first batch only).
    for (const rec of recs) expect(Object.keys(rec).sort()).toEqual(rec.batch.seq === 0 ? ["batch", "newSender", "receivedAt"] : ["batch", "receivedAt"]);
    for (const rec of recs) expect(rec.receivedAt % 60_000).toBe(0);
    expect(recs.find((r) => r.batch.seq === 0)!.newSender).toBe(true);
    const stored = recs.map((r) => r.batch);
    for (const s of stored) expect(Object.keys(s).sort()).toEqual(Object.keys(a).sort());
    expect(raw).not.toContain("203.0.113.7");
    expect(raw.toLowerCase()).not.toContain("user-agent");
  });

  it("answers 404 for a game that does not exist or a version it does not have yet", async () => {
    const { handler, deps, dataDir } = await setup();
    const unknown = await handler(post(sampleTelemetryBatch({ g: "nosuchgame01" })));
    expect(unknown.status).toBe(404);
    expect(await code(unknown)).toBe("unknown_game");
    const future = await handler(post(sampleTelemetryBatch({ gv: 2 })));
    expect(future.status).toBe(404);
    expect(await code(future)).toBe("unknown_game");
    expect(storedFiles(dataDir)).toEqual([]);

    // Published since the cache learned version 1: the route looks again before refusing.
    await putTestGame(deps.storage, GAME, 2);
    expect((await handler(post(sampleTelemetryBatch({ gv: 2, s: sid(1) })))).status).toBe(204);
    expect((await handler(post(sampleTelemetryBatch({ gv: 1, s: sid(2) })))).status).toBe(204);
    expect(storedFiles(dataDir)).toHaveLength(2);
  });

  it("reads each game once per cache period, not once per batch", async () => {
    const { handler, deps } = await setup();
    let reads = 0;
    const getGame = deps.storage.getGame.bind(deps.storage);
    deps.storage.getGame = (id) => {
      reads++;
      return getGame(id);
    };
    for (let seq = 0; seq < 5; seq++) expect((await handler(post(sampleTelemetryBatch({ seq })))).status).toBe(204);
    expect(reads).toBe(1);
    for (let i = 0; i < 3; i++) await handler(post(sampleTelemetryBatch({ g: "nosuchgame01" })));
    expect(reads).toBe(2);
  });

  it("rejects batches that do not match the schema, storing nothing and echoing nothing", async () => {
    const { handler, dataDir } = await setup();
    const begin = { e: "begin", t: 0 } as const;
    const bad: unknown[] = [
      { ...sampleTelemetryBatch(), ip: "203.0.113.7" },
      sampleTelemetryBatch({ ev: [{ e: "fall", t: 1, a: "caves", x: 0, y: 0, by: "my name is Sam Smith" }] }),
      sampleTelemetryBatch({ ev: Array.from({ length: TELEMETRY_LIMITS.eventsPerBatch + 1 }, () => begin) }),
      { ...sampleTelemetryBatch(), v: 2 },
      { ...sampleTelemetryBatch(), s: "short" },
      {},
    ];
    for (const b of bad) {
      const res = await handler(post(b));
      expect(res.status).toBe(400);
      const text = await res.text();
      expect(JSON.parse(text).code).toBe("invalid_telemetry");
      expect(text).not.toContain("Sam Smith");
      expect(text).not.toContain("203.0.113.7");
    }
    const notJson = await handler(post("{nope"));
    expect(notJson.status).toBe(400);
    expect(await code(notJson)).toBe("invalid_json");
    expect(storedFiles(dataDir)).toEqual([]);
  });

  it("refuses a body over the byte limit", async () => {
    const { handler, dataDir } = await setup();
    const big = JSON.stringify({ ...sampleTelemetryBatch(), pad: "x".repeat(TELEMETRY_LIMITS.batchBytes) });
    const res = await handler(post(big));
    expect(res.status).toBe(413);
    expect(await code(res)).toBe("payload_too_large");
    // The same without a Content-Length header (a streamed body) is cut off too.
    const stream = new Request("http://test.local/api/telemetry", {
      method: "POST",
      body: new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(big));
          c.close();
        },
      }),
      // @ts-expect-error Node needs duplex for a stream body.
      duplex: "half",
    });
    expect((await handler(stream)).status).toBe(413);
    expect(storedFiles(dataDir)).toEqual([]);
  });

  it("limits batches per sender per day", async () => {
    const { handler, dataDir } = await setup({ TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY: "2" });
    const from = (ip: string, seq: number) => handler(post(sampleTelemetryBatch({ seq }), { "x-forwarded-for": ip }));
    expect((await from("198.51.100.1", 0)).status).toBe(204);
    expect((await from("198.51.100.1", 1)).status).toBe(204);
    const third = await from("198.51.100.1", 2);
    expect(third.status).toBe(429);
    expect(await code(third)).toBe("rate_limited");
    expect((await handler(post(sampleTelemetryBatch({ s: sid(9) }), { "x-forwarded-for": "198.51.100.2" }))).status).toBe(204);
    expect(storedFiles(dataDir)).toHaveLength(3);
    // The counter is keyed by a hash: no IP appears anywhere in the data directory's names.
    const counters = readdirSync(join(dataDir, "db", "counters"));
    expect(counters.some((n) => decodeURIComponent(n).startsWith("tel#"))).toBe(true);
    expect(counters.join(" ")).not.toContain("198.51.100");
  });

  it("limits batches from everyone per day", async () => {
    const { handler, dataDir } = await setup({ TELEMETRY_MAX_BATCHES_PER_DAY: "2" });
    const from = (ip: string, n: number) => handler(post(sampleTelemetryBatch({ s: sid(n) }), { "x-forwarded-for": ip }));
    expect((await from("198.51.100.1", 1)).status).toBe(204);
    expect((await from("198.51.100.2", 2)).status).toBe(204);
    const third = await from("198.51.100.3", 3);
    expect(third.status).toBe(429);
    expect(await code(third)).toBe("rate_limited");
    expect(storedFiles(dataDir)).toHaveLength(2);
  });

  it("with TELEMETRY=0 answers 204, stores nothing and health stops advertising it", async () => {
    const off = await setup({ TELEMETRY: "0" });
    expect((await off.handler(post(sampleTelemetryBatch()))).status).toBe(204);
    expect(storedFiles(off.dataDir)).toEqual([]);
    expect(await (await off.handler(req("GET", "/api/health"))).json()).not.toHaveProperty("telemetry");

    const on = await setup();
    expect(await (await on.handler(req("GET", "/api/health"))).json()).toMatchObject({ telemetry: true });
  });

  it("answers 503 when storage fails and logs one line without the batch", async () => {
    const { handler, deps } = await setup();
    deps.storage.putTelemetry = async () => {
      throw new Error("disk on fire");
    };
    const lines: unknown[][] = [];
    const orig = console.error;
    console.error = (...a: unknown[]) => lines.push(a);
    try {
      const res = await handler(post(sampleTelemetryBatch()));
      expect(res.status).toBe(503);
      expect(await code(res)).toBe("unavailable");
    } finally {
      console.error = orig;
    }
    expect(lines).toHaveLength(1);
    const logged = lines[0].map(String).join(" ");
    expect(logged).toContain("disk on fire");
    expect(logged).not.toContain(sampleTelemetryBatch().s);
    expect(logged).not.toContain("moss_crab");
  });

  it("only accepts POST", async () => {
    const { handler } = await setup();
    expect((await handler(req("GET", "/api/telemetry"))).status).toBe(405);
  });

  it("never serves stored telemetry through /api/files/", async () => {
    const { handler, dataDir } = await setup();
    expect((await handler(post(sampleTelemetryBatch()))).status).toBe(204);
    const [[day, file]] = storedFiles(dataDir);
    const enc = encodeURIComponent(file);
    const paths = [
      `/api/files/../telemetry/${day}/${enc}`,
      `/api/files/%2e%2e/telemetry/${day}/${enc}`,
      `/api/files/..%2Ftelemetry%2F${day}%2F${enc}`,
      `/api/files/%2E%2E%2Ftelemetry%2F${day}%2F${encodeURIComponent(enc)}`,
      `/api/files/telemetry/${day}/${enc}`,
      `/api/files/..%2F..%2F${dataDir.split("/").pop()}%2Ftelemetry%2F${day}%2F${enc}`,
    ];
    for (const p of paths) {
      const res = await handler(req("GET", p));
      expect(res.status, p).toBe(404);
      expect(await res.text()).not.toContain(sampleTelemetryBatch().s);
    }
  });
});

describe("LocalStorage telemetry", () => {
  it("lists a day's batches in arrival order and pages strictly after a key", async () => {
    const { deps, dataDir } = makeTestServer();
    const storage = deps.storage as LocalStorage;
    const day = dayKey(Date.now());
    const t0 = Date.parse(`${day}T00:00:00Z`);
    const sent: TelemetryBatch[] = [];
    for (let i = 0; i < 25; i++) {
      const b = sampleTelemetryBatch({ seq: i });
      sent.push(b);
      // Pairs share a minute; the random suffix keeps both, and sorting by key keeps the minutes in order.
      await storage.putTelemetry(b, t0 + Math.floor(i / 2) * 60_000 + (i % 2) * 7_000);
    }
    // A torn or foreign file in the directory is skipped, not fatal.
    writeFileSync(join(dataDir, "telemetry", day, `${String(t0).padStart(13, "0")}#zzzzzzzz.json`), "{not json");
    writeFileSync(join(dataDir, "telemetry", day, `${String(t0 + 1).padStart(13, "0")}#yyyyyyyy.json`), JSON.stringify({ receivedAt: t0, batch: { v: 9 } }));

    const pages: number[] = [];
    const all: { key: string; batch: TelemetryBatch; receivedAt: number }[] = [];
    let after: string | null = null;
    for (;;) {
      const page = await storage.listTelemetry(day, after, 10);
      if (page.length === 0) break;
      pages.push(page.length);
      all.push(...page);
      after = page.at(-1)!.key;
    }
    expect(pages).toEqual([10, 10, 5]);
    expect(all.map((t) => t.key)).toEqual([...all.map((t) => t.key)].sort());
    expect(new Set(all.map((t) => t.key)).size).toBe(25);
    // Same-minute pairs may come back in either order; by time (whole minutes) they are in order.
    expect(all.map((t) => t.receivedAt)).toEqual(sent.map((_, i) => t0 + Math.floor(i / 2) * 60_000));
    expect(all.map((t) => t.batch.seq).sort((x, y) => x - y)).toEqual(sent.map((b) => b.seq));

    expect(await storage.listTelemetry("2001-01-01", null, 10)).toEqual([]);
    expect(await storage.listTelemetry("../db", null, 10)).toEqual([]);
    expect(await storage.listTelemetry(day, all.at(-1)!.key, 10)).toEqual([]);
  });

  it("lists files from before m9 (milliseconds) in time order with minute files, all reported in whole minutes", async () => {
    const { deps, dataDir } = makeTestServer();
    const storage = deps.storage as LocalStorage;
    const day = dayKey(Date.now());
    const t0 = Date.parse(`${day}T00:10:00Z`);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 0 }), t0 + 30_000);
    // An old file as the route wrote it before: the arrival to the millisecond, in the name and the record.
    writeFileSync(join(dataDir, "telemetry", day, `${String(t0 + 59_999).padStart(13, "0")}#zzzzzzzz.json`), JSON.stringify({ receivedAt: t0 + 59_999, batch: sampleTelemetryBatch({ seq: 1 }) }));
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 2 }), t0 + 60_000);
    const all = await storage.listTelemetry(day, null, 10);
    expect(all.map((t) => t.batch.seq)).toEqual([0, 1, 2]);
    expect(all.map((t) => t.receivedAt)).toEqual([t0, t0, t0 + 60_000]);
    for (const t of all) expect(t.key).toHaveLength(22);
    expect((await storage.listTelemetry(day, all[1]!.key, 10)).map((t) => t.batch.seq)).toEqual([2]);
  });

  it("draws a new suffix when a name in the same minute is taken, instead of overwriting a batch", async () => {
    const { deps, dataDir } = makeTestServer();
    const storage = deps.storage as LocalStorage;
    const at = Date.UTC(2026, 11, 14, 12, 0, 5);
    ids.queue.push("aaaaaaaa", "aaaaaaaa", "bbbbbbbb");
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 0 }), at);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 1 }), at + 1000);
    expect(ids.queue).toEqual([]);
    const names = readdirSync(join(dataDir, "telemetry", "2026-12-14")).sort();
    const minute = String(Date.UTC(2026, 11, 14, 12, 0)).padStart(13, "0");
    expect(names).toEqual([`${minute}#aaaaaaaa.json`, `${minute}#bbbbbbbb.json`]);
  });
});

describe("telemetry pending store (local)", () => {
  it("keeps one private value per game and forgets it on delete", async () => {
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { LocalStorage } = await import("./storage/local");
    const dir = await mkdtemp(join(tmpdir(), "gen-telpending-"));
    const storage = new LocalStorage(dir, join(dir, "lib"), "http://localhost");
    expect(await storage.getTelemetryPending("abcdefgh")).toBeNull();
    await storage.putTelemetryPending("abcdefgh", { v: 1, n: 2 });
    await storage.putTelemetryPending("abcdefgh", { v: 1, n: 3 });
    expect(await storage.getTelemetryPending("abcdefgh")).toEqual({ v: 1, n: 3 });
    // Not under files/, so /api/files/ cannot serve it.
    expect(await storage.readPublic("../db/telpending/abcdefgh.json")).toBeNull();
    await storage.deleteTelemetryPending("abcdefgh");
    expect(await storage.getTelemetryPending("abcdefgh")).toBeNull();
  });

  it("keeps the export's session guard under its own name, apart from every game's pending entry (code review 5)", async () => {
    const { mkdtemp, readdir } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { LocalStorage } = await import("./storage/local");
    const dir = await mkdtemp(join(tmpdir(), "gen-telguard-"));
    const storage = new LocalStorage(dir, join(dir, "lib"), "http://localhost");
    expect(await storage.getTelemetryGuard()).toBeNull();
    const state = { v: 1, s: { "sessionguard0|h|abc": { at: 1, q: [[0, 3]], o: ["begin"], n: {} } } };
    await storage.putTelemetryGuard(state);
    // A game whose id is the old reserved one has its own pending entry; neither touches the other.
    await storage.putTelemetryPending("sessionguard0", { v: 1, game: "sessionguard0" });
    expect(await storage.getTelemetryGuard()).toEqual(state);
    expect(await storage.getTelemetryPending("sessionguard0")).toEqual({ v: 1, game: "sessionguard0" });
    await storage.putTelemetryGuard({ v: 1, s: {} });
    expect(await storage.getTelemetryGuard()).toEqual({ v: 1, s: {} });
    expect((await readdir(join(dir, "db"))).sort()).toContain("telguard.json");
    expect(await storage.readPublic("../db/telguard.json")).toBeNull();
  });
});

describe("POST /api/telemetry hardening (design review rulings 7 and 27)", () => {
  it("refuses objective kinds outside the vocabulary and action names that are not input buttons", async () => {
    const { handler, dataDir } = await setup();
    const bad: TelemetryBatch[] = [
      sampleTelemetryBatch({ ev: [{ e: "stage", t: 1, q: "main", i: 0, k: "invented_kind", n: 1 }] }),
      sampleTelemetryBatch({ ev: [{ e: "fall", t: 1, a: "caves", x: 0, y: 0, by: "moss_crab", k: "constructor" }] }),
      sampleTelemetryBatch({ ev: [{ e: "help", t: 1, k: "__proto__" }] }),
      sampleTelemetryBatch({ acts: { jump: 1, fly: 3 } }),
      sampleTelemetryBatch({ rebound: ["jump", "ignore_previous"] }),
      sampleTelemetryBatch({ acts: { Jump: 1 } }),
    ];
    for (const b of bad) {
      const res = await handler(post(b));
      expect(res.status).toBe(400);
      expect(await code(res)).toBe("invalid_telemetry");
    }
    expect(storedFiles(dataDir)).toEqual([]);
    // Every Button name in lower case, and every objective kind, is accepted.
    const ok = sampleTelemetryBatch({
      acts: { jump: 1, attack: 1, secondary: 1, special: 1, dash: 1, interact: 1, item: 1, next: 1, prev: 1, reload: 1, sneak: 1 },
      ev: [{ e: "stage", t: 1, q: "main", i: 0, k: "deliver", n: 1 }, { e: "help", t: 2 }],
    });
    expect((await handler(post(ok))).status).toBe(204);
  });

  it("accepts and drops play of drafts and unpublished games without counting it", async () => {
    const { handler, deps, dataDir } = await setup();
    await putTestGame(deps.storage, "draftgame001", 0);
    let reads = 0;
    const getGame = deps.storage.getGame.bind(deps.storage);
    deps.storage.getGame = (id) => (reads++, getGame(id));
    // gv 0 is a draft: answered before any storage read.
    expect((await handler(post(sampleTelemetryBatch({ gv: 0 })))).status).toBe(204);
    expect((await handler(post(sampleTelemetryBatch({ g: "draftgame001", gv: 0 })))).status).toBe(204);
    expect(reads).toBe(0);
    // A record that is not published, whatever version it claims.
    const unpub = await putTestGame(deps.storage, "unpubgame001", 1);
    await deps.storage.putGame({ ...unpub, published: false });
    expect((await handler(post(sampleTelemetryBatch({ g: "unpubgame001", gv: 1 })))).status).toBe(204);
    expect(storedFiles(dataDir)).toEqual([]);
    const counters = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent);
    expect(counters.some((n) => n.startsWith("telall#") || n.startsWith("telses#") || n.startsWith("telg#"))).toBe(false);
  });

  it("records two sessions per sender per game per day; later ones, their batches and invented sessions are dropped with 204", async () => {
    const { handler, deps, dataDir } = await setup();
    await putTestGame(deps.storage, "othergame001", 1);
    const from = (ip: string, n: number, seq: number, extra: Partial<TelemetryBatch> = {}) =>
      handler(post(sampleTelemetryBatch({ s: sid(n), seq, ...extra }), { "x-forwarded-for": ip }));
    const stored = async () => (await deps.storage.listTelemetry(dayKey(), null, 100)).map((t) => ({ s: t.batch.s, g: t.batch.g, seq: t.batch.seq, auto: !!t.batch.auto, ns: t.newSender }));
    const A = "198.51.100.1";
    expect((await from(A, 1, 0)).status).toBe(204);
    expect((await from(A, 1, 1)).status).toBe(204);
    expect((await from(A, 2, 0)).status).toBe(204);
    expect((await from(A, 2, 1)).status).toBe(204);
    // The third session: 204, nothing of it stored, including its later batches.
    expect((await from(A, 3, 0)).status).toBe(204);
    expect((await from(A, 3, 1)).status).toBe(204);
    expect((await from(A, 3, 2)).status).toBe(204);
    // A later batch of a session that never sent its first one, and a repeated first batch.
    expect((await from(A, 4, 1)).status).toBe(204);
    expect((await from(A, 1, 0)).status).toBe(204);
    // Another game and another sender have their own two.
    expect((await from(A, 5, 0, { g: "othergame001" })).status).toBe(204);
    expect((await from("198.51.100.2", 6, 0)).status).toBe(204);
    expect((await from("198.51.100.2", 7, 0)).status).toBe(204);
    const rows = await stored();
    const key = (r: { s: string; seq: number }) => `${r.s}:${r.seq}`;
    expect(rows.map(key).sort()).toEqual([`${sid(1)}:0`, `${sid(1)}:1`, `${sid(2)}:0`, `${sid(2)}:1`, `${sid(5)}:0`, `${sid(6)}:0`, `${sid(7)}:0`].sort());
    // newSender on exactly each sender's first session of a game, first batch only.
    expect(rows.filter((r) => r.ns).map(key).sort()).toEqual([`${sid(1)}:0`, `${sid(5)}:0`, `${sid(6)}:0`].sort());
    expect(storedFiles(dataDir)).toHaveLength(7);
    const names = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent).join(" ");
    expect(names).toContain("telses#");
    expect(names).not.toContain("198.51.100");
  });

  it("stores each batch number of a session once: the same seq twice stores once, seq 1 then seq 2 both store", async () => {
    const { handler, deps, dataDir } = await setup();
    const send = (seq: number) => handler(post(sampleTelemetryBatch({ s: sid(1), seq }), { "x-forwarded-for": "198.51.100.1" }));
    expect((await send(0)).status).toBe(204);
    expect((await send(1)).status).toBe(204);
    expect((await send(1)).status).toBe(204);
    expect((await send(1)).status).toBe(204);
    expect((await send(2)).status).toBe(204);
    const rows = (await deps.storage.listTelemetry(dayKey(), null, 100)).map((t) => t.batch.seq).sort();
    expect(rows).toEqual([0, 1, 2]);
    const names = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent).join(" ");
    expect(names).toContain("telsq#");
    expect(names).not.toContain(sid(1));
  });

  it("gives automated sessions their own cap and never the newSender bit, which a later person's session still gets once", async () => {
    const { handler, deps } = await setup({ TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY: "3" });
    const A = "198.51.100.3";
    const from = (n: number, seq: number, auto: boolean) =>
      handler(post(sampleTelemetryBatch({ s: sid(n), seq, ...(auto ? { auto: true as const } : {}) }), { "x-forwarded-for": A }));
    // The sender's first session of the day is automated: stored, no bit.
    for (const n of [1, 2, 3, 4]) {
      expect((await from(n, 0, true)).status).toBe(204);
      expect((await from(n, 1, true)).status).toBe(204);
    }
    // A session accepted as automated cannot carry batches as people's play.
    expect((await from(1, 2, false)).status).toBe(204);
    // People's sessions: their own two, the first with the bit.
    for (const n of [10, 11, 12]) expect((await from(n, 0, false)).status).toBe(204);
    const rows = (await deps.storage.listTelemetry(dayKey(), null, 100)).map((t) => ({ s: t.batch.s, seq: t.batch.seq, auto: !!t.batch.auto, ns: t.newSender === true }));
    expect(rows.filter((r) => r.auto).map((r) => `${r.s}:${r.seq}`).sort()).toEqual([1, 2, 3].flatMap((n) => [`${sid(n)}:0`, `${sid(n)}:1`]).sort());
    expect(rows.filter((r) => !r.auto).map((r) => r.s).sort()).toEqual([sid(10), sid(11)]);
    expect(rows.filter((r) => r.ns).map((r) => r.s)).toEqual([sid(10)]);
  });

  it("keeps the sender out of every stored record, counter key and log line, on accepted, dropped and failing requests", async () => {
    const { handler, deps, dataDir } = await setup();
    const ip = "198.51.100.77";
    const day = dayKey();
    const lines: string[] = [];
    const orig = { error: console.error, log: console.log, warn: console.warn, info: console.info };
    const capture = (...a: unknown[]) => void lines.push(a.map(String).join(" "));
    Object.assign(console, { error: capture, log: capture, warn: capture, info: capture });
    try {
      const send = (n: number, seq: number) => handler(post(sampleTelemetryBatch({ s: sid(n), seq }), { "x-forwarded-for": ip }));
      expect((await send(1, 0)).status).toBe(204); // accepted
      expect((await send(1, 1)).status).toBe(204);
      expect((await send(2, 0)).status).toBe(204);
      expect((await send(3, 0)).status).toBe(204); // over the cap: dropped
      expect((await send(4, 1)).status).toBe(204); // no first batch: dropped
      const put = deps.storage.putTelemetry.bind(deps.storage);
      deps.storage.putTelemetry = async () => {
        throw new Error("disk on fire");
      };
      expect((await send(5, 0)).status).toBe(204); // still over the cap: dropped before storage
      expect((await handler(post(sampleTelemetryBatch({ s: sid(6) }), { "x-forwarded-for": "198.51.100.78" }))).status).toBe(503); // failing
      deps.storage.putTelemetry = put;
    } finally {
      Object.assign(console, orig);
    }
    const counters = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent);
    const hashes = counters.filter((n) => n.startsWith("tel#")).map((n) => n.split("#")[1]!);
    expect(hashes).toHaveLength(2);
    for (const h of hashes) expect(h).toMatch(/^[0-9a-f]{16}$/);
    // Session counters and session marks: one keyed hash of their parts, no game or session id readable.
    const hashed = counters.filter((n) => n.startsWith("telses#") || n.startsWith("telok#"));
    expect(hashed.length).toBeGreaterThan(0);
    for (const n of hashed) expect(n).toMatch(/^tel(ses|ok)#[0-9a-f]{24}\.json$/);
    for (const n of counters.filter((c) => !c.startsWith("telg#"))) {
      expect(n).not.toContain(GAME);
      for (const k of [1, 2, 3, 4, 5, 6]) expect(n).not.toContain(sid(k));
    }
    // (a) No counter key and no stored record holds the address.
    const records = storedFiles(dataDir).map(([d, f]) => readFileSync(join(dataDir, "telemetry", d, f), "utf8"));
    for (const text of [...counters, ...records]) expect(text).not.toContain("198.51.100");
    // (b) What the export reads holds nothing about the sender but the boolean.
    const listed = await deps.storage.listTelemetry(day, null, 100);
    expect(listed).toHaveLength(3);
    for (const t of listed) {
      expect(Object.keys(t).sort()).toEqual(t.newSender === undefined ? ["batch", "day", "key", "receivedAt"] : ["batch", "day", "key", "newSender", "receivedAt"]);
      for (const h of hashes) expect(JSON.stringify(t)).not.toContain(h);
    }
    for (const text of records) for (const h of hashes) expect(text).not.toContain(h);
    // (c) Neither the address nor its hash in any log line (the failure logged one line).
    expect(lines.some((l) => l.includes("disk on fire"))).toBe(true);
    for (const l of lines) {
      expect(l).not.toContain("198.51.100");
      for (const h of hashes) expect(l).not.toContain(h);
    }
  });

  it("salts the sender hash with a random daily secret from storage, not with anything in the repository", async () => {
    const { handler, deps, dataDir } = await setup();
    expect((await handler(post(sampleTelemetryBatch(), { "x-forwarded-for": "198.51.100.9" }))).status).toBe(204);
    const day = dayKey();
    const secret = await deps.storage.getOrCreateDailySecret(day);
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    const counter = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent).find((n) => n.startsWith("tel#"))!;
    const hash = counter.split("#")[1];
    const { createHash } = await import("node:crypto");
    const salt = createHash("sha256").update(`${secret}|`).digest("hex");
    expect(hash).toBe(senderHash("198.51.100.9", day, salt));
    // The old salt (the table name, or "local") no longer gives the hash.
    expect(hash).not.toBe(senderHash("198.51.100.9", day, "local"));
    expect(hash).not.toBe(senderHash("198.51.100.9", day, secret));

    // TELEMETRY_SALT is mixed in when set: the same address hashes differently.
    const other = await setup({ TELEMETRY_SALT: "deploy-secret" });
    expect((await other.handler(post(sampleTelemetryBatch(), { "x-forwarded-for": "198.51.100.9" }))).status).toBe(204);
    const otherSecret = await other.deps.storage.getOrCreateDailySecret(day);
    const otherCounter = readdirSync(join(other.dataDir, "db", "counters")).map(decodeURIComponent).find((n) => n.startsWith("tel#"))!;
    expect(otherCounter.split("#")[1]).toBe(senderHash("198.51.100.9", day, createHash("sha256").update(`${otherSecret}|deploy-secret`).digest("hex")));
  });

  it("makes one daily secret per day, even when two first calls race (local)", async () => {
    const { deps } = makeTestServer();
    const [a, b] = await Promise.all([deps.storage.getOrCreateDailySecret("2026-12-14"), deps.storage.getOrCreateDailySecret("2026-12-14")]);
    expect(a).toBe(b);
    expect(await deps.storage.getOrCreateDailySecret("2026-12-14")).toBe(a);
    expect(await deps.storage.getOrCreateDailySecret("2026-12-15")).not.toBe(a);
    await expect(deps.storage.getOrCreateDailySecret("../x")).rejects.toThrow();
  });
});

describe("POST /api/telemetry integrity (begin and end, per-game caps)", () => {
  it("refuses a begin outside a first batch, two begins, or two ends", async () => {
    const { handler, dataDir } = await setup();
    const begin = { e: "begin", t: 0 } as const;
    const end = { e: "end", t: 9, r: "won", played: 9, falls: 0 } as const;
    const bad = [
      sampleTelemetryBatch({ seq: 1, ev: [begin] }),
      sampleTelemetryBatch({ seq: 3, ev: [{ e: "help", t: 2 }, begin] }),
      sampleTelemetryBatch({ seq: 0, ev: [begin, begin] }),
      sampleTelemetryBatch({ seq: 0, ev: [begin, end, end] }),
      sampleTelemetryBatch({ seq: 2, ev: [end, end] }),
    ];
    for (const b of bad) {
      const res = await handler(post(b));
      expect(res.status).toBe(400);
      expect(await code(res)).toBe("invalid_telemetry");
    }
    expect(storedFiles(dataDir)).toEqual([]);
    // One begin on the first batch, one end on a later one: accepted.
    expect((await handler(post(sampleTelemetryBatch({ seq: 0, ev: [begin, end] }))))).toHaveProperty("status", 204);
    expect((await handler(post(sampleTelemetryBatch({ seq: 1, ev: [end] }))))).toHaveProperty("status", 204);
    expect(storedFiles(dataDir)).toHaveLength(2);
  });

  it("caps batches per game per day whatever the sender, with 204", async () => {
    const { handler, dataDir } = await setup({ TELEMETRY_MAX_BATCHES_PER_GAME_PER_DAY: "3" });
    const res: number[] = [];
    for (let n = 1; n <= 5; n++) res.push((await handler(post(sampleTelemetryBatch({ s: sid(n) }), { "x-forwarded-for": `198.51.100.${n}` }))).status);
    expect(res).toEqual([204, 204, 204, 204, 204]);
    expect(storedFiles(dataDir)).toHaveLength(3);
    const names = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent);
    expect(names).toContain(`telg#${GAME}#${dayKey()}#b.json`);
  });

  it("caps people's and scripted sessions per game per day whatever the sender, with 204", async () => {
    const { handler, deps } = await setup({ TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY: "2", TELEMETRY_MAX_AUTO_SESSIONS_PER_GAME_PER_DAY: "3" });
    let ip = 0;
    const send = (n: number, seq: number, auto: boolean) =>
      handler(post(sampleTelemetryBatch({ s: sid(n), seq, ...(auto ? { auto: true as const } : {}) }), { "x-forwarded-for": `198.51.100.${++ip}` }));
    for (const n of [1, 2, 3, 4]) {
      expect((await send(n, 0, false)).status).toBe(204);
      expect((await send(n, 1, false)).status).toBe(204);
    }
    for (const n of [11, 12, 13, 14, 15]) expect((await send(n, 0, true)).status).toBe(204);
    const rows = (await deps.storage.listTelemetry(dayKey(), null, 100)).map((t) => `${t.batch.s}:${t.batch.seq}:${t.batch.auto ? "a" : "h"}`);
    expect(rows.sort()).toEqual(
      [`${sid(1)}:0:h`, `${sid(1)}:1:h`, `${sid(2)}:0:h`, `${sid(2)}:1:h`, `${sid(11)}:0:a`, `${sid(12)}:0:a`, `${sid(13)}:0:a`].sort(),
    );
  });

  it("spends no per-game counter on a batch its own sender or session refused: one address cannot blank a game (code review 5, finding 3)", async () => {
    const { handler, deps } = await setup();
    const day = dayKey();
    const counter = (k: string) => deps.storage.getCounter(`telg#${GAME}#${day}#${k}`);
    const A = "198.51.100.40";
    // 1,000 first batches with fresh session ids from one address: its own two are counted, nothing more.
    for (let n = 1; n <= 1_000; n++) expect((await handler(post(sampleTelemetryBatch({ s: sid(n) }), { "x-forwarded-for": A }))).status).toBe(204);
    expect(await counter("h")).toBe(2);
    expect(await counter("b")).toBe(2);
    expect(await deps.storage.getCounter(`telall#${day}`)).toBe(2);
    // Later batches of the dropped sessions and of sessions that never began spend nothing either.
    for (const n of [3, 500, 5_000]) expect((await handler(post(sampleTelemetryBatch({ s: sid(n), seq: 1 }), { "x-forwarded-for": A }))).status).toBe(204);
    expect(await counter("b")).toBe(2);
    // A repeated first batch and a repeated seq of an accepted session move no per-game counter.
    expect((await handler(post(sampleTelemetryBatch({ s: sid(1), seq: 1 }), { "x-forwarded-for": A }))).status).toBe(204);
    expect(await counter("b")).toBe(3);
    for (let i = 0; i < 5; i++) {
      expect((await handler(post(sampleTelemetryBatch({ s: sid(1) }), { "x-forwarded-for": A }))).status).toBe(204);
      expect((await handler(post(sampleTelemetryBatch({ s: sid(1), seq: 1 }), { "x-forwarded-for": A }))).status).toBe(204);
    }
    expect(await counter("h")).toBe(2);
    expect(await counter("b")).toBe(3);
    expect(await deps.storage.getCounter(`telall#${day}`)).toBe(3);
    // Another address still starts sessions of that game.
    expect((await handler(post(sampleTelemetryBatch({ s: sid(2_001) }), { "x-forwarded-for": "198.51.100.41" }))).status).toBe(204);
    expect(await counter("h")).toBe(3);
    const stored = (await deps.storage.listTelemetry(day, null, 2_000)).map((t) => `${t.batch.s}:${t.batch.seq}`).sort();
    expect(stored).toEqual([`${sid(1)}:0`, `${sid(1)}:1`, `${sid(2)}:0`, `${sid(2_001)}:0`].sort());
  }, 120_000);

  it("leaves no session mark for a first batch the per-game cap dropped, so its later batches are not stored", async () => {
    const { handler, deps } = await setup({ TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY: "1" });
    expect((await handler(post(sampleTelemetryBatch({ s: sid(1) }), { "x-forwarded-for": "198.51.100.42" }))).status).toBe(204);
    expect((await handler(post(sampleTelemetryBatch({ s: sid(2) }), { "x-forwarded-for": "198.51.100.43" }))).status).toBe(204);
    expect((await handler(post(sampleTelemetryBatch({ s: sid(2), seq: 1 }), { "x-forwarded-for": "198.51.100.43" }))).status).toBe(204);
    expect((await deps.storage.listTelemetry(dayKey(), null, 10)).map((t) => `${t.batch.s}:${t.batch.seq}`)).toEqual([`${sid(1)}:0`]);
  });

  it("lowers the global daily cap to 20,000 stored batches and sets the per-game defaults", () => {
    const c = loadConfig({});
    expect(c.telemetryMaxPerDay).toBe(20_000);
    expect(c.telemetryMaxBatchesPerGamePerDay).toBe(6_000);
    expect(c.telemetryMaxSessionsPerGamePerDay).toBe(300);
    expect(c.telemetryMaxAutoSessionsPerGamePerDay).toBe(200);
  });

  it("names the session mark by a keyed hash and still finds a session that began before midnight", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-14T23:59:50Z"));
      const { handler, deps, dataDir } = await setup();
      expect((await handler(post(sampleTelemetryBatch({ s: sid(1) })))).status).toBe(204);
      const salt = (await import("node:crypto")).createHash("sha256").update(`${await deps.storage.getOrCreateDailySecret("2026-12-14")}|`).digest("hex");
      const names = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent);
      expect(names).toContain(`telok#${keyedHash(salt, [GAME, "h", sid(1)])}.json`);
      vi.setSystemTime(new Date("2026-12-15T00:00:20Z"));
      expect((await handler(post(sampleTelemetryBatch({ s: sid(1), seq: 1 })))).status).toBe(204);
      expect((await deps.storage.listTelemetry("2026-12-15", null, 10)).map((t) => t.batch.seq)).toEqual([1]);
      // A session that never began is still dropped after midnight.
      expect((await handler(post(sampleTelemetryBatch({ s: sid(2), seq: 1 })))).status).toBe(204);
      expect(await deps.storage.listTelemetry("2026-12-15", null, 10)).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

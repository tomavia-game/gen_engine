import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TELEMETRY_LIMITS, type TelemetryBatch } from "@gen/spec";
import { LocalStorage } from "./storage/local";
import { makeTestServer, putTestGame, req, sampleTelemetryBatch } from "./testing";
import { senderHash } from "./telemetry";
import { dayKey } from "./util";

const GAME = "testgame0001";

async function setup(env: Record<string, string> = {}) {
  const server = makeTestServer(env);
  await putTestGame(server.deps.storage, GAME, 1);
  return server;
}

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
    for (const [, f] of files) expect(f).toMatch(/^\d{13}#[a-z0-9]{8}\.json$/);

    const listed = await deps.storage.listTelemetry(day, null, 10);
    // Both may arrive in the same millisecond, when the random suffix decides the order.
    expect(listed.map((t) => t.batch).sort((x, y) => x.seq - y.seq)).toEqual([a, b]);
    expect(listed[0].key < listed[1].key).toBe(true);
    expect(listed[0].day).toBe(day);
    expect(Math.abs(listed[0].receivedAt - Date.now())).toBeLessThan(60_000);

    // The stored record holds the batch and its arrival time: nothing about the sender.
    const raw = readFileSync(join(dataDir, "telemetry", day, files[0][1]), "utf8");
    const rec = JSON.parse(raw) as { receivedAt: number; batch: TelemetryBatch };
    expect(Object.keys(rec).sort()).toEqual(["batch", "receivedAt"]);
    const stored = [rec.batch, JSON.parse(readFileSync(join(dataDir, "telemetry", day, files[1][1]), "utf8")).batch];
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
    expect((await handler(post(sampleTelemetryBatch({ gv: 2 })))).status).toBe(204);
    expect((await handler(post(sampleTelemetryBatch({ gv: 1 })))).status).toBe(204);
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
    expect((await from("198.51.100.2", 0)).status).toBe(204);
    expect(storedFiles(dataDir)).toHaveLength(3);
    // The counter is keyed by a hash: no IP appears anywhere in the data directory's names.
    const counters = readdirSync(join(dataDir, "db", "counters"));
    expect(counters.some((n) => decodeURIComponent(n).startsWith("tel#"))).toBe(true);
    expect(counters.join(" ")).not.toContain("198.51.100");
  });

  it("limits batches from everyone per day", async () => {
    const { handler, dataDir } = await setup({ TELEMETRY_MAX_BATCHES_PER_DAY: "2" });
    const from = (ip: string) => handler(post(sampleTelemetryBatch(), { "x-forwarded-for": ip }));
    expect((await from("198.51.100.1")).status).toBe(204);
    expect((await from("198.51.100.2")).status).toBe(204);
    const third = await from("198.51.100.3");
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
    const t0 = Date.now();
    const sent: TelemetryBatch[] = [];
    for (let i = 0; i < 25; i++) {
      const b = sampleTelemetryBatch({ seq: i });
      sent.push(b);
      // Pairs share a millisecond; the random suffix keeps both, and sorting by time keeps the pairs together.
      await storage.putTelemetry(b, t0 + Math.floor(i / 2) * 5);
    }
    const day = dayKey(t0);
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
    // Same-millisecond pairs may come back in either order; by time they are in order.
    expect(all.map((t) => t.receivedAt)).toEqual([...all.map((t) => t.receivedAt)].sort((x, y) => x - y));
    expect(all.map((t) => t.batch.seq).sort((x, y) => x - y)).toEqual(sent.map((b) => b.seq));

    expect(await storage.listTelemetry("2001-01-01", null, 10)).toEqual([]);
    expect(await storage.listTelemetry("../db", null, 10)).toEqual([]);
    expect(await storage.listTelemetry(day, all.at(-1)!.key, 10)).toEqual([]);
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
    expect(counters.some((n) => n.startsWith("telall#") || n.startsWith("telses#"))).toBe(false);
  });

  it("lets one sender start a bounded number of sessions per game per day", async () => {
    const { handler, deps, dataDir } = await setup({ TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY: "2" });
    await putTestGame(deps.storage, "othergame001", 1);
    const from = (ip: string, seq: number, g = GAME) => handler(post(sampleTelemetryBatch({ g, seq }), { "x-forwarded-for": ip }));
    expect((await from("198.51.100.1", 0)).status).toBe(204);
    expect((await from("198.51.100.1", 0)).status).toBe(204);
    const third = await from("198.51.100.1", 0);
    expect(third.status).toBe(429);
    expect(await code(third)).toBe("rate_limited");
    // Later batches of a session are not counted by this cap; another game and another sender have their own.
    expect((await from("198.51.100.1", 5)).status).toBe(204);
    expect((await from("198.51.100.1", 0, "othergame001")).status).toBe(204);
    expect((await from("198.51.100.2", 0)).status).toBe(204);
    expect(storedFiles(dataDir)).toHaveLength(5);
    const names = readdirSync(join(dataDir, "db", "counters")).map(decodeURIComponent).join(" ");
    expect(names).toContain("telses#");
    expect(names).not.toContain("198.51.100");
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

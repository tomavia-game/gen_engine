import { describe, expect, it, vi } from "vitest";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { NoSuchKey } from "@aws-sdk/client-s3";
import type { GameBundle, GameRecord, Job } from "@gen/spec";
import { loadConfig } from "../config";
import { createDeps } from "../deps";
import { createApiHandler } from "../handler";
import { pollJob, req, sampleTelemetryBatch } from "../testing";
import { TELEMETRY_LIMITS } from "@gen/spec";
import { AwsStorage } from "./aws";

const ids = vi.hoisted(() => ({ queue: [] as string[] }));
vi.mock("../util", async (orig) => {
  const m = await orig<typeof import("../util")>();
  return { ...m, newId: (len?: number) => ids.queue.shift() ?? m.newId(len) };
});

type Item = Record<string, unknown>;

function fakeDynamo() {
  const items = new Map<string, Item>();
  const key = (k: Item) => `${k.pk}|${k.sk}`;
  const clone = <T>(x: T): T => structuredClone(x);
  const PAGE = 2;
  return {
    items,
    async send(cmd: { constructor: { name: string }; input: any }): Promise<any> {
      const input = cmd.input;
      switch (cmd.constructor.name) {
        case "GetCommand":
          return { Item: clone(items.get(key(input.Key))) };
        case "PutCommand": {
          const cur = items.get(key(input.Item));
          const fail = () => {
            throw new ConditionalCheckFailedException({ message: "failed", $metadata: {} });
          };
          if (input.ConditionExpression === "#s = :s") {
            if (!cur || cur.status !== input.ExpressionAttributeValues[":s"]) fail();
          } else if (input.ConditionExpression === "attribute_not_exists(pk)") {
            if (cur) fail();
          } else if (input.ConditionExpression === "#r = :r") {
            if (!cur || cur.rev !== input.ExpressionAttributeValues[":r"]) fail();
          } else if (input.ConditionExpression === "attribute_exists(pk) AND attribute_not_exists(#r)") {
            if (!cur || cur.rev !== undefined) fail();
          } else if (input.ConditionExpression === "#d = :was") {
            expect(input.ExpressionAttributeNames).toEqual({ "#d": "doc" });
            if (!cur || cur.doc !== input.ExpressionAttributeValues[":was"]) fail();
          } else if (input.ConditionExpression) throw new Error(`fake dynamo: unexpected condition ${input.ConditionExpression}`);
          items.set(key(input.Item), clone(input.Item));
          return {};
        }
        case "DeleteCommand":
          items.delete(key(input.Key));
          return {};
        case "UpdateCommand": {
          expect(input.UpdateExpression).toBe("ADD n :by SET #ttl = if_not_exists(#ttl, :ttl)");
          const cur = items.get(key(input.Key)) ?? { ...input.Key };
          cur.n = Number(cur.n ?? 0) + input.ExpressionAttributeValues[":by"];
          cur.ttl ??= input.ExpressionAttributeValues[":ttl"];
          items.set(key(input.Key), cur);
          return { Attributes: { n: cur.n } };
        }
        case "QueryCommand": {
          const v = input.ExpressionAttributeValues[":p"];
          if (input.IndexName === "gsi1") {
            const b = input.ExpressionAttributeValues[":b"];
            expect(input.KeyConditionExpression).toBe(b === undefined ? "gsi1pk = :p" : "gsi1pk = :p AND gsi1sk < :b");
            const all = [...items.values()].filter((i) => i.gsi1pk === v && (b === undefined || Number(i.gsi1sk) < b)).sort((x, y) => Number(y.gsi1sk) - Number(x.gsi1sk));
            const from = input.ExclusiveStartKey ? all.findIndex((i) => key(i) === key(input.ExclusiveStartKey)) + 1 : 0;
            const page = all.slice(from, from + Math.min(input.Limit, 3));
            const more = from + page.length < all.length;
            return { Items: clone(page), LastEvaluatedKey: more && page.length ? { pk: page.at(-1)!.pk, sk: page.at(-1)!.sk } : undefined };
          }
          const after = input.ExpressionAttributeValues[":after"];
          if (input.KeyConditionExpression !== (after === undefined ? "pk = :p" : "pk = :p AND sk > :after")) {
            throw new Error(`fake dynamo: unexpected key condition ${input.KeyConditionExpression}`);
          }
          const all = [...items.values()]
            .filter((i) => i.pk === v && (after === undefined || String(i.sk) > after))
            .sort((a, b) => (String(a.sk) < String(b.sk) ? -1 : String(a.sk) > String(b.sk) ? 1 : 0));
          if (input.ScanIndexForward === false) all.reverse();
          const from = input.ExclusiveStartKey ? all.findIndex((i) => key(i) === key(input.ExclusiveStartKey)) + 1 : 0;
          const size = Math.min(PAGE, input.Limit ?? PAGE);
          const page = all.slice(from, from + size);
          const more = from + size < all.length;
          return { Items: clone(page), LastEvaluatedKey: more ? { pk: page.at(-1)!.pk, sk: page.at(-1)!.sk } : undefined };
        }
      }
      throw new Error(`fake dynamo: unexpected ${cmd.constructor.name}`);
    },
  };
}

function fakeS3() {
  const objects = new Map<string, { body: Uint8Array; contentType?: string; cacheControl?: string }>();
  return {
    objects,
    async send(cmd: { constructor: { name: string }; input: any }): Promise<any> {
      const input = cmd.input;
      switch (cmd.constructor.name) {
        case "PutObjectCommand":
          objects.set(input.Key, { body: input.Body, contentType: input.ContentType, cacheControl: input.CacheControl });
          return {};
        case "GetObjectCommand": {
          const o = objects.get(input.Key);
          if (!o) throw new NoSuchKey({ message: "no such key", $metadata: {} });
          return { Body: { transformToByteArray: async () => o.body } };
        }
        case "CopyObjectCommand": {
          const [bucket, ...rest] = String(input.CopySource).split("/");
          expect(bucket).toBe("bucket");
          const src = objects.get(rest.map(decodeURIComponent).join("/"));
          if (!src) throw new NoSuchKey({ message: "no such key", $metadata: {} });
          objects.set(input.Key, { body: src.body, contentType: input.ContentType, cacheControl: input.CacheControl });
          return {};
        }
      }
      throw new Error(`fake s3: unexpected ${cmd.constructor.name}`);
    },
  };
}

function setup() {
  const ddb = fakeDynamo();
  const s3 = fakeS3();
  const storage = new AwsStorage({
    region: "us-east-1",
    tableName: "table",
    bucketName: "bucket",
    cdnBase: "https://cdn.example",
    clients: { ddb: ddb as never, s3: s3 as never },
  });
  const config = loadConfig({
    STORAGE: "local",
    PIPELINE: "fake",
    FAKE_PIPELINE_STEP_MS: "1",
    SHOTS_WAIT_MS: "3000",
    SHOTS_POLL_MS: "5",
    DATA_DIR: "/nonexistent-unused",
  });
  const handler = createApiHandler(createDeps({ config, storage }));
  const readJson = <T>(url: string): T => {
    const o = s3.objects.get(url.replace("https://cdn.example/", ""));
    if (!o) throw new Error(`missing ${url}`);
    return JSON.parse(new TextDecoder().decode(o.body)) as T;
  };
  return { ddb, s3, storage, handler, readJson };
}

const SHOT = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

describe("AwsStorage", () => {
  it("runs the full flow against DynamoDB and S3 shapes", async () => {
    const { ddb, s3, handler, readJson } = setup();
    const { job } = (await (await handler(req("POST", "/api/jobs", { prompt: "lantern fox" }))).json()) as { job: Job };
    expect(ddb.items.get(`job#${job.id}|job`)?.status).toBe("questions");

    const started = (await (await handler(req("POST", `/api/jobs/${job.id}/start`, { answers: { view: "top" } }))).json()) as { job: Job };
    const token = started.job.editToken!;
    expect((await handler(req("POST", `/api/jobs/${job.id}/start`, {}))).status).toBe(409);

    const waiting = await pollJob(handler, job.id, (j) => j.status === "needs_shots");
    expect(waiting.draftBundleUrl).toMatch(/^https:\/\/cdn\.example\/games\/[a-z0-9]+\/draft\/[0-9a-f]{10}\/bundle\.json$/);
    expect(readJson<GameBundle>(waiting.draftBundleUrl!).spec.meta.view).toBe("top");

    const shots = ["title", "start", "mid"].map((label) => ({ label, dataUrl: SHOT }));
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots`, { shots }))).status).toBe(200);

    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.stages.find((s) => s.id === "verify")?.note).toBe("3 screenshots judged");
    expect([...ddb.items.keys()].filter((k) => k.startsWith("shots#"))).toEqual([]);

    const asset = [...s3.objects.entries()].find(([k]) => k.includes("/a/"));
    expect(asset?.[1]).toMatchObject({ contentType: "image/png", cacheControl: "public, max-age=31536000, immutable" });

    const pub = (await (await handler(req("GET", `/api/games/${done.gameId}`))).json()) as { game: GameRecord };
    expect(pub.game).toMatchObject({ published: true, version: 1 });
    expect(pub.game.specUrl).toBe(`https://cdn.example/games/${done.gameId}/v1/bundle.json`);
    expect(s3.objects.get(`games/${done.gameId}/v1/bundle.json`)?.cacheControl).toBe("public, max-age=31536000, immutable");
    expect(readJson<GameBundle>(pub.game.specUrl).spec.meta.title).toBe("The Last Lantern Route");
    expect(ddb.items.get(`game#${done.gameId}|game`)).toMatchObject({ gsi1pk: "published", ver: 1 });

    const again = (await (await handler(req("POST", `/api/games/${done.gameId}/publish`, { editToken: token }))).json()) as { game: GameRecord };
    expect(again.game.version).toBe(1);

    const list = (await (await handler(req("GET", "/api/games"))).json()) as { games: GameRecord[] };
    expect(list.games.map((g) => g.id)).toEqual([done.gameId]);
  });

  it("writes a card conditionally: only over the card that was read, so a publish never loses to upkeep", async () => {
    const { storage } = setup();
    const card = { v: 1, gameId: "g1", version: 1, at: 1, what: { keywords: ["hair"], embedding: { model: "m", vector: [0.1234, -0.5] } } } as unknown as import("@gen/spec").ReferenceCard;
    await storage.putReference(card);
    const read = (await storage.getReference("g1"))!;
    await storage.putReference({ ...card, version: 2 });
    expect(await storage.putReferenceIf({ ...read, what: { ...read.what, subject: "text" } }, read)).toBe(false);
    expect((await storage.getReference("g1"))!.version).toBe(2);
    const again = (await storage.getReference("g1"))!;
    expect(await storage.putReferenceIf({ ...again, what: { ...again.what, subject: "text" } }, again)).toBe(true);
    expect((await storage.getReference("g1"))!.what.subject).toBe("text");
    expect(await storage.putReferenceIf({ ...card, gameId: "none" }, card)).toBe(false);
  });

  it("lists published games newest first across query pages, and the games before a time", async () => {
    const { storage } = setup();
    for (let n = 1; n <= 8; n++) {
      await storage.putGame({ id: `g${n}`, title: "", tagline: "", synopsis: "", view: "side", render: "2d", version: 1, specUrl: "", assetsUrl: "", thumbUrl: "", published: true, createdAt: n, publishedAt: n * 10, editTokenHash: "", jobId: "", draftKey: "", draftAssetsKey: "" });
    }
    expect((await storage.listPublishedGames(100)).map((g) => g.id)).toEqual(["g8", "g7", "g6", "g5", "g4", "g3", "g2", "g1"]);
    expect((await storage.listPublishedGames(5)).map((g) => g.id)).toEqual(["g8", "g7", "g6", "g5", "g4"]);
    expect((await storage.listPublishedGames(5, 40)).map((g) => g.id)).toEqual(["g3", "g2", "g1"]);
  });

  it("lists ordinary games alone when asked, reading past any number of newer variants", async () => {
    const { storage } = setup();
    const game = (id: string, at: number) => ({ id, title: "", tagline: "", synopsis: "", view: "side" as const, render: "2d" as const, version: 1, specUrl: "", assetsUrl: "", thumbUrl: "", published: true, createdAt: at, publishedAt: at, editTokenHash: "", jobId: "", draftKey: "", draftAssetsKey: "" });
    for (let n = 1; n <= 6; n++) await storage.putGame(game(`g${n}`, n * 10));
    for (let n = 1; n <= 11; n++) await storage.putGame({ ...game(`v${n}`, n === 11 ? 35 : 100 + n), variant: { set: "hud-test", key: `A${n % 10}`, label: "", tag: "HUD", name: "", question: "" } });
    const ordinary = { variants: false };
    expect((await storage.listPublishedGames(4, undefined, ordinary)).map((g) => g.id)).toEqual(["g6", "g5", "g4", "g3"]);
    expect((await storage.listPublishedGames(4, 30, ordinary)).map((g) => g.id)).toEqual(["g2", "g1"]);
    expect((await storage.listPublishedGames(100, undefined, ordinary)).map((g) => g.id)).toEqual(["g6", "g5", "g4", "g3", "g2", "g1"]);
    expect((await storage.listPublishedGames(3)).map((g) => g.id)).toEqual(["v10", "v9", "v8"]);
    expect(await storage.listPublishedGames(100, undefined, { variants: true })).toHaveLength(17);
  });

  it("ignores a shots upload until its marker is written", async () => {
    const { ddb, storage } = setup();
    await storage.putShots("job1", [{ label: "a", dataUrl: SHOT }]);
    expect(await storage.getShots("job1")).toEqual([{ label: "a", dataUrl: SHOT }]);
    ddb.items.delete("shots#job1|~done");
    expect(await storage.getShots("job1")).toBeNull();
    await storage.deleteShots("job1");
    expect(ddb.items.size).toBe(0);
  });

  it("keeps the started mark beside the shots, out of them, and clears it with them", async () => {
    const { ddb, storage } = setup();
    expect(await storage.getShotsStarted("job1")).toBe(false);
    await storage.putShotsStarted("job1");
    expect(await storage.getShotsStarted("job1")).toBe(true);
    expect(await storage.getShots("job1")).toBeNull();
    await storage.putShots("job1", [{ label: "a", dataUrl: SHOT }]);
    await storage.putShotsStarted("job1");
    expect(await storage.getShots("job1")).toEqual([{ label: "a", dataUrl: SHOT }]);
    await storage.deleteShots("job1");
    expect(await storage.getShotsStarted("job1")).toBe(false);
    expect(ddb.items.size).toBe(0);
  });

  it("counts, treats expired counters as zero, and reads a missing manifest as empty", async () => {
    const { ddb, storage } = setup();
    expect(await storage.addToCounter("x", 2, 60)).toBe(2);
    expect(await storage.addToCounter("x", 3, 60)).toBe(5);
    expect(await storage.getCounter("x")).toBe(5);
    ddb.items.get("ctr#x|ctr")!.ttl = 1;
    expect(await storage.getCounter("x")).toBe(0);
    expect((await storage.loadLibrary()).assets).toEqual([]);
    expect(await storage.getFile("nope")).toBeNull();
  });

  it("stores telemetry as private table items with a TTL, never in the bucket", async () => {
    const { ddb, s3, storage } = setup();
    const at = Date.UTC(2026, 11, 14, 23, 59, 59, 123);
    const batch = sampleTelemetryBatch();
    await storage.putTelemetry(batch, at);
    const [item] = [...ddb.items.values()];
    expect(Object.keys(item).sort()).toEqual(["doc", "pk", "sk", "ttl"]);
    expect(item.pk).toBe("tel#2026-12-14");
    const minute = Date.UTC(2026, 11, 14, 23, 59);
    expect(item.sk).toMatch(new RegExp(`^${String(minute).padStart(13, "0")}#[a-z0-9]{8}$`));
    expect(JSON.parse(item.doc as string)).toEqual(batch);
    expect(item.ttl).toBe(minute / 1000 + TELEMETRY_LIMITS.retentionDays * 86_400);
    expect((await storage.listTelemetry("2026-12-14", null, 10))[0]!.receivedAt).toBe(minute);
    expect(s3.objects.size).toBe(0);
  });

  it("stores the new-sender bit as ns: true only when set, and lists it back", async () => {
    const { ddb, storage } = setup();
    const t0 = Date.now();
    const day = new Date(t0).toISOString().slice(0, 10);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 0 }), t0, { newSender: true });
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 1 }), t0 + 1, { newSender: false });
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 2 }), t0 + 2);
    const seqOf = (i: Record<string, unknown>) => (JSON.parse(String(i.doc)) as { seq: number }).seq;
    const items = [...ddb.items.values()].sort((a, b) => seqOf(a) - seqOf(b));
    expect(items.map((i) => i.ns)).toEqual([true, undefined, undefined]);
    expect(Object.keys(items[1]).sort()).toEqual(["doc", "pk", "sk", "ttl"]);
    const listed = (await storage.listTelemetry(day, null, 10)).sort((a, b) => a.batch.seq - b.batch.seq);
    expect(listed.map((t) => t.newSender)).toEqual([true, undefined, undefined]);
  });

  it("lists a day's telemetry in arrival order across pages, after a key, skipping expired and unreadable items", async () => {
    const { ddb, storage } = setup();
    const day = new Date().toISOString().slice(0, 10);
    const t0 = Date.parse(`${day}T00:00:00Z`);
    for (let i = 0; i < 9; i++) await storage.putTelemetry(sampleTelemetryBatch({ seq: i }), t0 + i * 60_000 + 1_234);
    const items = [...ddb.items.values()].sort((a, b) => String(a.sk).localeCompare(String(b.sk)));
    items[2].ttl = 1;
    items[5].doc = "{not json";
    items[6].doc = JSON.stringify({ v: 9 });

    const all = await storage.listTelemetry(day, null, 100);
    expect(all.map((t) => t.batch.seq)).toEqual([0, 1, 3, 4, 7, 8]);
    expect(all.map((t) => t.receivedAt)).toEqual([0, 1, 3, 4, 7, 8].map((i) => t0 + i * 60_000));
    expect(all.every((t) => t.day === day)).toBe(true);

    const seen: number[] = [];
    let after: string | null = null;
    for (;;) {
      const page = await storage.listTelemetry(day, after, 3);
      if (!page.length) break;
      expect(page.length).toBeLessThanOrEqual(3);
      seen.push(...page.map((t) => t.batch.seq));
      after = page.at(-1)!.key;
    }
    expect(seen).toEqual([0, 1, 3, 4, 7, 8]);
    expect(await storage.listTelemetry("2001-01-01", null, 10)).toEqual([]);
    expect(await storage.listTelemetry("tel#x", null, 10)).toEqual([]);
  });
  it("lists keys from before m9 (milliseconds) in time order with minute keys, all reported in whole minutes", async () => {
    const { ddb, storage } = setup();
    const day = new Date().toISOString().slice(0, 10);
    const t0 = Date.parse(`${day}T00:10:00Z`);
    const ttl = Math.floor(Date.now() / 1000) + 3600;
    const pad = (ms: number) => String(ms).padStart(13, "0");
    for (const [ms, seq] of [[t0 + 59_999, 1], [t0 + 120_500, 4]] as const) {
      ddb.items.set(`tel#${day}|${pad(ms)}#zzzzzzzz`, { pk: `tel#${day}`, sk: `${pad(ms)}#zzzzzzzz`, doc: JSON.stringify(sampleTelemetryBatch({ seq })), ttl });
    }
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 0 }), t0 + 30_000);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 2 }), t0 + 60_000);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 3 }), t0 + 179_000);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 5 }), t0 + 180_000);
    const keys = [...ddb.items.values()].map((i) => String(i.sk));
    for (const k of keys) expect(k).toHaveLength(22);
    const all = await storage.listTelemetry(day, null, 100);
    expect(all.map((t) => t.batch.seq)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(all.map((t) => t.receivedAt)).toEqual([0, 0, 1, 2, 2, 3].map((m) => t0 + m * 60_000));
    expect((await storage.listTelemetry(day, all[3]!.key, 100)).map((t) => t.batch.seq)).toEqual([4, 5]);
  });

  it("draws a new suffix when a key in the same minute is taken, instead of overwriting a batch", async () => {
    const { ddb, storage } = setup();
    const at = Date.UTC(2026, 11, 14, 12, 0, 5);
    ids.queue.push("aaaaaaaa", "aaaaaaaa", "bbbbbbbb");
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 0 }), at);
    await storage.putTelemetry(sampleTelemetryBatch({ seq: 1 }), at + 1000);
    expect(ids.queue).toEqual([]);
    const items = [...ddb.items.values()];
    expect(items.map((i) => String(i.sk).slice(14)).sort()).toEqual(["aaaaaaaa", "bbbbbbbb"]);
    expect(items.map((i) => (JSON.parse(String(i.doc)) as { seq: number }).seq).sort()).toEqual([0, 1]);
  });

  it("makes one telemetry salt per day with a conditional put, so two instances agree", async () => {
    const { ddb, s3, storage } = setup();
    const other = new AwsStorage({ region: "us-east-1", tableName: "table", bucketName: "bucket", cdnBase: "https://cdn.example", clients: { ddb: ddb as never, s3: s3 as never } });
    const [a, b] = await Promise.all([storage.getOrCreateDailySecret("2026-12-14"), other.getOrCreateDailySecret("2026-12-14")]);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toBe(a);
    expect(await other.getOrCreateDailySecret("2026-12-14")).toBe(a);
    const item = ddb.items.get("telsalt#2026-12-14|salt")!;
    expect(item.salt).toBe(a);
    expect(Number(item.ttl) - Math.floor(Date.now() / 1000)).toBeGreaterThan(2 * 86_400 - 60);
    expect(await storage.getOrCreateDailySecret("2026-12-15")).not.toBe(a);
    expect(s3.objects.size).toBe(0);
  });

  it("stores the live play data in chunks under one head, round-trips a large index and never uses the bucket", async () => {
    const { ddb, s3, storage } = setup();
    expect(await storage.getPlayData()).toBeNull();
    const index = { v: 1, games: Array.from({ length: 9000 }, (_, i) => ({ game: `game${String(i).padStart(8, "0")}`, note: "café ünïcode ✓ ".repeat(4) })) };
    const lessons = { v: 1, lessons: [{ text: "Escort stages are abandoned often." }] };
    await storage.putPlayData({ lessons, calibration: { v: 1 }, index, at: 123 });
    const chunks = [...ddb.items.values()].filter((it) => it.pk === "teldata" && it.sk !== "head");
    expect(chunks.filter((c) => String(c.sk).startsWith("index#")).length).toBeGreaterThan(2);
    for (const c of chunks) {
      expect(String(c.sk)).toMatch(/^(lessons|calibration|index)#\d{3}$/);
      expect(Buffer.byteLength(String(c.s), "utf8")).toBeLessThanOrEqual(300_000);
    }
    expect(await storage.getPlayData()).toEqual({ lessons, calibration: { v: 1 }, index, at: 123 });

    await storage.putPlayData({ lessons: null, calibration: { v: 1 }, index: { v: 1, games: [] }, at: 456 });
    expect([...ddb.items.values()].filter((it) => it.pk === "teldata")).toHaveLength(4);
    expect(await storage.getPlayData()).toEqual({ lessons: null, calibration: { v: 1 }, index: { v: 1, games: [] }, at: 456 });
    expect(s3.objects.size).toBe(0);
  });

  it("keeps the export's session guard under telguard, chunked with the head last, apart from every game's pending item (code review 5)", async () => {
    const { ddb, s3, storage } = setup();
    expect(await storage.getTelemetryGuard()).toBeNull();
    const big = { v: 1, s: Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`game0001|h|sess${i}`, { at: i, q: [[0, i]], o: ["r:q_é#0"], n: { pad: "ü".repeat(20) } }])) };
    const order: string[] = [];
    const send = ddb.send.bind(ddb);
    ddb.send = async (cmd: { constructor: { name: string }; input: any }) => {
      if (cmd.constructor.name === "PutCommand" && cmd.input.Item?.pk === "telguard") order.push(String(cmd.input.Item.sk));
      return send(cmd);
    };
    await storage.putTelemetryGuard(big);
    expect(order.length).toBeGreaterThan(2);
    expect(order.at(-1)).toBe("state");
    const items = [...ddb.items.values()].filter((it) => it.pk === "telguard");
    for (const c of items.filter((it) => it.sk !== "state")) {
      expect(String(c.sk)).toMatch(/^chunk#\d{3}$/);
      expect(Buffer.byteLength(String(c.s), "utf8")).toBeLessThanOrEqual(300_000);
      expect(Number(c.ttl)).toBeGreaterThan(Math.floor(Date.now() / 1000));
    }
    expect(await storage.getTelemetryGuard()).toEqual(big);
    await storage.putTelemetryPending("sessionguard0", { v: 1, game: "sessionguard0" });
    expect(await storage.getTelemetryPending("sessionguard0")).toEqual({ v: 1, game: "sessionguard0" });
    expect(await storage.getTelemetryGuard()).toEqual(big);
    await storage.putTelemetryGuard({ v: 1, s: {} });
    expect([...ddb.items.values()].filter((it) => it.pk === "telguard").map((it) => it.sk).sort()).toEqual(["chunk#000", "state"]);
    expect(await storage.getTelemetryGuard()).toEqual({ v: 1, s: {} });
    expect(s3.objects.size).toBe(0);
  });

  it("keeps a private doc in chunks with the head last, drops chunks it no longer needs and deletes every item", async () => {
    const { ddb, s3, storage } = setup();
    expect(await storage.getPrivateDoc("playindex")).toBeNull();
    const big = { v: 1, games: Array.from({ length: 6000 }, (_, i) => ({ id: `game${i}`, note: "ünï ✓ ".repeat(12) })) };
    const order: string[] = [];
    const send = ddb.send.bind(ddb);
    ddb.send = async (cmd: { constructor: { name: string }; input: any }) => {
      if (cmd.constructor.name === "PutCommand") order.push(String(cmd.input.Item.sk));
      return send(cmd);
    };
    await storage.putPrivateDoc("playindex", big);
    await storage.putPrivateDoc("playprobe", { v: 1 });
    const items = () => [...ddb.items.values()].filter((it) => it.pk === "teldoc#playindex");
    expect(order.indexOf("head")).toBeGreaterThan(2);
    for (const c of items().filter((it) => it.sk !== "head")) {
      expect(String(c.sk)).toMatch(/^chunk#\d{3}$/);
      expect(Buffer.byteLength(String(c.s), "utf8")).toBeLessThanOrEqual(300_000);
      expect(Number(c.ttl)).toBeGreaterThan(Math.floor(Date.now() / 1000));
    }
    expect(await storage.getPrivateDoc("playindex")).toEqual(big);
    await storage.putPrivateDoc("playindex", { v: 1, games: [] });
    expect(items().map((it) => it.sk).sort()).toEqual(["chunk#000", "head"]);
    expect(await storage.getPrivateDoc("playindex")).toEqual({ v: 1, games: [] });
    await storage.deletePrivateDoc("playindex");
    expect(items()).toEqual([]);
    expect(await storage.getPrivateDoc("playindex")).toBeNull();
    expect(await storage.getPrivateDoc("playprobe")).toEqual({ v: 1 });
    expect(s3.objects.size).toBe(0);
  });

  it("reads a private doc again when it was torn, and gives up with null while it stays torn", async () => {
    const { ddb, storage } = setup();
    await storage.putPrivateDoc("playindex", { v: 1, n: 1 });
    const chunk = ddb.items.get("teldoc#playindex|chunk#000")!;
    const whole = { ...chunk };
    ddb.items.set("teldoc#playindex|chunk#000", { ...whole, gen: "another" });
    expect(await storage.getPrivateDoc("playindex")).toBeNull();
    const send = ddb.send.bind(ddb);
    let queries = 0;
    ddb.send = async (cmd: { constructor: { name: string }; input: any }) => {
      const res = await send(cmd);
      if (cmd.constructor.name === "QueryCommand" && ++queries === 1) ddb.items.set("teldoc#playindex|chunk#000", whole);
      return res;
    };
    expect(await storage.getPrivateDoc("playindex")).toEqual({ v: 1, n: 1 });
    expect(queries).toBe(2);
  });

  it("never gives a reader half of a set being written: the previous complete set or null", async () => {
    const { ddb, storage } = setup();
    const big = (tag: string) => ({ v: 1, games: Array.from({ length: 4000 }, (_, i) => ({ game: `${tag}${i}`, pad: "x".repeat(100) })) });
    const first = { lessons: { v: 1, tag: "first" }, calibration: { v: 1 }, index: big("a"), at: 1 };
    await storage.putPlayData(first);
    const seen: unknown[] = [];
    const send = ddb.send.bind(ddb);
    let puts = 0;
    ddb.send = async (cmd: { constructor: { name: string }; input: any }) => {
      const r = await send(cmd);
      if (cmd.constructor.name === "PutCommand" && cmd.input.Item?.pk === "teldata") {
        puts++;
        ddb.send = send;
        seen.push(await storage.getPlayData());
        ddb.send = wrapped;
      }
      return r;
    };
    const wrapped = ddb.send;
    const second = { lessons: { v: 1, tag: "second" }, calibration: { v: 1 }, index: big("b"), at: 2 };
    await storage.putPlayData(second);
    ddb.send = send;
    expect(puts).toBeGreaterThan(3);
    for (const s of seen.slice(0, -1)) expect([JSON.stringify(first), "null"]).toContain(JSON.stringify(s));
    expect(seen.at(-1)).toEqual(second);
    expect(await storage.getPlayData()).toEqual(second);
  });

  it("keeps a build record as a table item, not a bucket object the CDN would serve (issue #47)", async () => {
    const { ddb, storage } = setup();
    expect(await storage.getBuildRecord("j1")).toBeNull();
    await storage.putBuildRecord("j1", '{"v":1}');
    expect(await storage.getBuildRecord("j1")).toBe('{"v":1}');
    expect(ddb.items.get("build#j1|build")!.ttl).toEqual(expect.any(Number));
  });
});

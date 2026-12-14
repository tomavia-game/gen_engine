/**
 * Exercises the AWS adapter's logic (keys, conditions, pagination, counters,
 * shots marker, publish copy) against in-memory stand-ins for DynamoDB and S3.
 * Real AWS semantics (IAM, item size limits, consistency) are not covered here.
 */
import { describe, expect, it } from "vitest";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { NoSuchKey } from "@aws-sdk/client-s3";
import type { GameBundle, GameRecord, Job } from "@gen/spec";
import { loadConfig } from "../config";
import { createDeps } from "../deps";
import { createApiHandler } from "../handler";
import { pollJob, req } from "../testing";
import { AwsStorage } from "./aws";

type Item = Record<string, unknown>;

function fakeDynamo() {
  const items = new Map<string, Item>();
  const key = (k: Item) => `${k.pk}|${k.sk}`;
  const clone = <T>(x: T): T => structuredClone(x);
  const PAGE = 2; // small pages so pagination is exercised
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
            const all = [...items.values()].filter((i) => i.gsi1pk === v).sort((a, b) => Number(b.gsi1sk) - Number(a.gsi1sk));
            return { Items: clone(all.slice(0, input.Limit)) };
          }
          const all = [...items.values()].filter((i) => i.pk === v).sort((a, b) => String(a.sk).localeCompare(String(b.sk)));
          const from = input.ExclusiveStartKey ? all.findIndex((i) => key(i) === key(input.ExclusiveStartKey)) + 1 : 0;
          const page = all.slice(from, from + PAGE);
          const more = from + PAGE < all.length;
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
    STORAGE: "local", // local launcher; storage is injected below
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

    // Three shots: more than one query page, and the marker item comes last.
    const shots = ["title", "start", "mid"].map((label) => ({ label, dataUrl: SHOT }));
    expect((await handler(req("POST", `/api/jobs/${job.id}/shots`, { shots }))).status).toBe(200);

    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    expect(done.status).toBe("done");
    expect(done.stages.find((s) => s.id === "verify")?.note).toBe("3 screenshots judged");
    expect([...ddb.items.keys()].filter((k) => k.startsWith("shots#"))).toEqual([]);

    const asset = [...s3.objects.entries()].find(([k]) => k.includes("/a/"));
    expect(asset?.[1]).toMatchObject({ contentType: "image/png", cacheControl: "public, max-age=31536000, immutable" });

    // Finishing published it: version 1 on the CDN, the record listed and carrying its version attribute.
    const pub = (await (await handler(req("GET", `/api/games/${done.gameId}`))).json()) as { game: GameRecord };
    expect(pub.game).toMatchObject({ published: true, version: 1 });
    expect(pub.game.specUrl).toBe(`https://cdn.example/games/${done.gameId}/v1/bundle.json`);
    expect(s3.objects.get(`games/${done.gameId}/v1/bundle.json`)?.cacheControl).toBe("public, max-age=31536000, immutable");
    expect(readJson<GameBundle>(pub.game.specUrl).spec.meta.title).toBe("The Last Lantern Route");
    expect(ddb.items.get(`game#${done.gameId}|game`)).toMatchObject({ gsi1pk: "published", ver: 1 });

    // The publish route (for older drafts) leaves a published game as it is.
    const again = (await (await handler(req("POST", `/api/games/${done.gameId}/publish`, { editToken: token }))).json()) as { game: GameRecord };
    expect(again.game.version).toBe(1);

    const list = (await (await handler(req("GET", "/api/games"))).json()) as { games: GameRecord[] };
    expect(list.games.map((g) => g.id)).toEqual([done.gameId]);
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

  it("keeps a build record as a table item, not a bucket object the CDN would serve (issue #47)", async () => {
    const { ddb, storage } = setup();
    expect(await storage.getBuildRecord("j1")).toBeNull();
    await storage.putBuildRecord("j1", '{"v":1}');
    expect(await storage.getBuildRecord("j1")).toBe('{"v":1}');
    expect(ddb.items.get("build#j1|build")!.ttl).toEqual(expect.any(Number));
  });
});

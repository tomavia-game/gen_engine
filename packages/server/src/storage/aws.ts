import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  ScanCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { S3Client, GetObjectCommand, PutObjectCommand, CopyObjectCommand, NoSuchKey } from "@aws-sdk/client-s3";
import type { AssetManifest, Job, ReferenceCard, Shot } from "@gen/spec";
import { EMPTY_MANIFEST, type PutOptions, type Storage, type StoredGame, type StoredJob } from "./types";

/**
 * Production storage.
 *
 * DynamoDB single table, key (pk, sk), TTL attribute `ttl`:
 *   job#<id>      / job        doc (JSON string), status, ttl 30 days
 *   game#<id>     / game       doc (JSON string); published games also carry
 *                              gsi1pk="published", gsi1sk=publishedAt for the library listing,
 *                              with ver (the version number, for reading) and rev (the write counter every write is conditional on)
 *   refs          / <gameId>   doc (JSON string): the game's reference card; one Query reads them all
 *   ctr#<name>    / ctr        n (number), ttl          per-IP daily jobs, daily spend
 *   shots#<jobId> / s<index>   label, dataUrl, ttl 1 day  one item per shot (each < 400 KB),
 *                 / ~done      n, written last so readers never see a partial upload
 *                 / ~started   ttl: the client has begun rendering (cleared with the shots)
 *
 * S3 holds bundles, per-game assets and the library (lib/...); public URLs go
 * through CloudFront. The library manifest is cached in memory.
 */
export interface AwsStorageOptions {
  region: string;
  tableName: string;
  bucketName: string;
  cdnBase: string;
  /** How long the in-memory library manifest is reused. */
  manifestTtlMs?: number;
  /** Test seam: clients that only need a `send` method. */
  clients?: { ddb: Pick<DynamoDBDocumentClient, "send">; s3: Pick<S3Client, "send"> };
}

const DAY = 86_400;
const JOB_TTL = 30 * DAY;
const SHOTS_TTL = DAY;
const SHOTS_DONE = "~done";
/** The started mark sits under the same key as the shots, so deleteShots clears it with them. */
const SHOTS_STARTED = "~started";

export class AwsStorage implements Storage {
  readonly kind = "aws" as const;
  private ddb: Pick<DynamoDBDocumentClient, "send">;
  private s3: Pick<S3Client, "send">;
  private manifest?: { value: AssetManifest; at: number };

  constructor(private opts: AwsStorageOptions) {
    this.ddb =
      opts.clients?.ddb ??
      DynamoDBDocumentClient.from(new DynamoDBClient({ region: opts.region }), {
        marshallOptions: { removeUndefinedValues: true },
      });
    this.s3 = opts.clients?.s3 ?? new S3Client({ region: opts.region });
  }

  private get table() {
    return this.opts.tableName;
  }

  private nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  async getJob(id: string): Promise<StoredJob | null> {
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `job#${id}`, sk: "job" } }));
    return res.Item ? (JSON.parse(res.Item.doc as string) as StoredJob) : null;
  }

  async putJob(job: StoredJob, opts?: { ifStatus?: Job["status"] }): Promise<boolean> {
    try {
      await this.ddb.send(
        new PutCommand({
          TableName: this.table,
          Item: { pk: `job#${job.id}`, sk: "job", status: job.status, doc: JSON.stringify(job), ttl: this.nowSec() + JOB_TTL },
          ...(opts?.ifStatus
            ? { ConditionExpression: "#s = :s", ExpressionAttributeNames: { "#s": "status" }, ExpressionAttributeValues: { ":s": opts.ifStatus } }
            : {}),
        }),
      );
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return false;
      throw err;
    }
  }

  async getGame(id: string): Promise<StoredGame | null> {
    // Consistent: a writer must never condition its write on, or copy fields from, an older copy.
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `game#${id}`, sk: "game" }, ConsistentRead: true }));
    return res.Item ? (JSON.parse(res.Item.doc as string) as StoredGame) : null;
  }

  private gameItem(game: StoredGame, rev: number) {
    return {
      pk: `game#${game.id}`,
      sk: "game",
      ver: game.version,
      rev,
      doc: JSON.stringify({ ...game, rev }),
      ...(game.published ? { gsi1pk: "published", gsi1sk: game.publishedAt ?? game.createdAt } : {}),
    };
  }

  async putGame(game: StoredGame): Promise<void> {
    const rev = (game.rev ?? 0) + 1;
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: this.gameItem(game, rev) }));
    game.rev = rev;
  }

  async putGameIf(game: StoredGame, expected: StoredGame | null): Promise<boolean> {
    const rev = (expected?.rev ?? 0) + 1;
    // The condition is on the write counter alone. A record written before the counter existed has no
    // `rev` attribute; its reader saw none either, and the first conditional write gives it one.
    const condition =
      expected === null
        ? { ConditionExpression: "attribute_not_exists(pk)" }
        : expected.rev === undefined
          ? { ConditionExpression: "attribute_exists(pk) AND attribute_not_exists(#r)", ExpressionAttributeNames: { "#r": "rev" } }
          : { ConditionExpression: "#r = :r", ExpressionAttributeNames: { "#r": "rev" }, ExpressionAttributeValues: { ":r": expected.rev } };
    try {
      await this.ddb.send(new PutCommand({ TableName: this.table, Item: this.gameItem(game, rev), ...condition }));
      game.rev = rev;
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException || (err as { name?: string }).name === "ConditionalCheckFailedException") return false;
      throw err;
    }
  }

  async putReference(card: ReferenceCard): Promise<void> {
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: "refs", sk: card.gameId, doc: JSON.stringify(card) } }));
  }

  async getReference(gameId: string): Promise<ReferenceCard | null> {
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: "refs", sk: gameId } }));
    return res.Item ? (JSON.parse(res.Item.doc as string) as ReferenceCard) : null;
  }

  async listReferences(): Promise<ReferenceCard[]> {
    const cards: ReferenceCard[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new QueryCommand({ TableName: this.table, KeyConditionExpression: "pk = :p", ExpressionAttributeValues: { ":p": "refs" }, ExclusiveStartKey: start }),
      );
      for (const it of res.Items ?? []) cards.push(JSON.parse(it.doc as string) as ReferenceCard);
      start = res.LastEvaluatedKey;
    } while (start);
    return cards;
  }

  async listPublishedGames(limit: number): Promise<StoredGame[]> {
    const res = await this.ddb.send(
      new QueryCommand({
        TableName: this.table,
        IndexName: "gsi1",
        KeyConditionExpression: "gsi1pk = :p",
        ExpressionAttributeValues: { ":p": "published" },
        ScanIndexForward: false,
        Limit: limit,
      }),
    );
    return (res.Items ?? []).map((it) => JSON.parse(it.doc as string) as StoredGame);
  }

  /** A table scan: only maintenance scripts call this (scripts/publish-drafts.ts), never a request. */
  async listDraftGames(limit: number): Promise<StoredGame[]> {
    const games: StoredGame[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression: "sk = :g AND attribute_not_exists(gsi1pk)",
          ExpressionAttributeValues: { ":g": "game" },
          ExclusiveStartKey: start,
        }),
      );
      for (const it of res.Items ?? []) {
        const g = JSON.parse(it.doc as string) as StoredGame;
        if (!g.published && games.length < limit) games.push(g);
      }
      start = res.LastEvaluatedKey;
    } while (start && games.length < limit);
    return games;
  }

  async putShots(jobId: string, shots: Shot[]): Promise<void> {
    const ttl = this.nowSec() + SHOTS_TTL;
    // Clear first so a shorter second upload does not leave stale shots behind.
    await this.deleteShots(jobId);
    // Items are near the 400 KB limit, so plain puts (no batch: 16 MB request cap, unprocessed items).
    for (const [i, s] of shots.entries()) {
      await this.ddb.send(
        new PutCommand({
          TableName: this.table,
          Item: { pk: `shots#${jobId}`, sk: `s${String(i).padStart(3, "0")}`, label: s.label, dataUrl: s.dataUrl, ttl },
        }),
      );
    }
    // Written last: readers ignore a set without it, so a half-written upload is never consumed.
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: `shots#${jobId}`, sk: SHOTS_DONE, n: shots.length, ttl } }));
  }

  /** All items under shots#<jobId>, following pagination (a few shots exceed one 1 MB query page). */
  private async shotItems(jobId: string, keysOnly = false): Promise<Record<string, unknown>[]> {
    const items: Record<string, unknown>[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "pk = :p",
          ExpressionAttributeValues: { ":p": `shots#${jobId}` },
          ConsistentRead: true,
          ExclusiveStartKey: start,
          ...(keysOnly ? { ProjectionExpression: "pk, sk" } : {}),
        }),
      );
      items.push(...(res.Items ?? []));
      start = res.LastEvaluatedKey;
    } while (start);
    return items;
  }

  async getShots(jobId: string): Promise<Shot[] | null> {
    const items = await this.shotItems(jobId);
    const done = items.find((it) => it.sk === SHOTS_DONE);
    const shots = items.filter((it) => it.sk !== SHOTS_DONE && it.sk !== SHOTS_STARTED);
    if (!done || shots.length !== Number(done.n)) return null;
    return shots
      .sort((a, b) => String(a.sk).localeCompare(String(b.sk)))
      .map((it) => ({ label: it.label as string, dataUrl: it.dataUrl as string }));
  }

  async deleteShots(jobId: string): Promise<void> {
    for (const k of await this.shotItems(jobId, true)) {
      await this.ddb.send(new DeleteCommand({ TableName: this.table, Key: { pk: k.pk, sk: k.sk } }));
    }
  }

  /** A DynamoDB item, not an S3 object: the CDN serves every key of the bucket, and a record holds the game as written. */
  async putBuildRecord(jobId: string, json: string): Promise<void> {
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: `build#${jobId}`, sk: "build", json, ttl: this.nowSec() + JOB_TTL } }));
  }

  async getBuildRecord(jobId: string): Promise<string | null> {
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `build#${jobId}`, sk: "build" } }));
    return typeof res.Item?.json === "string" ? res.Item.json : null;
  }

  async putShotsStarted(jobId: string): Promise<void> {
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: `shots#${jobId}`, sk: SHOTS_STARTED, ttl: this.nowSec() + SHOTS_TTL } }));
  }

  async getShotsStarted(jobId: string): Promise<boolean> {
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `shots#${jobId}`, sk: SHOTS_STARTED }, ConsistentRead: true }));
    return !!res.Item;
  }

  async addToCounter(name: string, by: number, ttlSeconds: number): Promise<number> {
    const res = await this.ddb.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { pk: `ctr#${name}`, sk: "ctr" },
        UpdateExpression: "ADD n :by SET #ttl = if_not_exists(#ttl, :ttl)",
        ExpressionAttributeNames: { "#ttl": "ttl" },
        ExpressionAttributeValues: { ":by": by, ":ttl": this.nowSec() + ttlSeconds },
        ReturnValues: "UPDATED_NEW",
      }),
    );
    return Number(res.Attributes?.n ?? 0);
  }

  async getCounter(name: string): Promise<number> {
    const res = await this.ddb.send(
      new GetCommand({ TableName: this.table, Key: { pk: `ctr#${name}`, sk: "ctr" }, ConsistentRead: true }),
    );
    // DynamoDB TTL deletion is lazy; treat expired counters as zero.
    if (!res.Item || (typeof res.Item.ttl === "number" && res.Item.ttl < this.nowSec())) return 0;
    return Number(res.Item.n ?? 0);
  }

  async putFile(key: string, bytes: Uint8Array, opts: PutOptions): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.opts.bucketName,
        Key: key,
        Body: bytes,
        ContentType: opts.contentType,
        CacheControl: opts.cacheControl,
      }),
    );
  }

  async getFile(key: string): Promise<Uint8Array | null> {
    try {
      const res = await this.s3.send(new GetObjectCommand({ Bucket: this.opts.bucketName, Key: key }));
      return res.Body ? await res.Body.transformToByteArray() : null;
    } catch (err) {
      if (err instanceof NoSuchKey || (err as { name?: string }).name === "NoSuchKey") return null;
      throw err;
    }
  }

  async copyFile(fromKey: string, toKey: string, opts: PutOptions): Promise<void> {
    await this.s3.send(
      new CopyObjectCommand({
        Bucket: this.opts.bucketName,
        Key: toKey,
        CopySource: `${this.opts.bucketName}/${fromKey.split("/").map(encodeURIComponent).join("/")}`,
        MetadataDirective: "REPLACE",
        ContentType: opts.contentType,
        CacheControl: opts.cacheControl,
      }),
    );
  }

  publicUrl(key: string): string {
    return `${this.opts.cdnBase}/${key}`;
  }

  libraryBase(): string {
    return `${this.opts.cdnBase}/lib`;
  }

  async loadLibrary(): Promise<AssetManifest> {
    const ttl = this.opts.manifestTtlMs ?? 5 * 60_000;
    if (this.manifest && Date.now() - this.manifest.at < ttl) return this.manifest.value;
    const bytes = await this.getFile("lib/manifest.json");
    const value = bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as AssetManifest) : EMPTY_MANIFEST;
    this.manifest = { value, at: Date.now() };
    return value;
  }
}

import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { S3Client, GetObjectCommand, PutObjectCommand, CopyObjectCommand, NoSuchKey } from "@aws-sdk/client-s3";
import { TELEMETRY_LIMITS, parseTelemetryBatch, type AssetManifest, type Job, type ReferenceCard, type Shot, type TelemetryBatch } from "@gen/spec";
import { dayKey } from "../util";
import {
  EMPTY_MANIFEST,
  TELEMETRY_DAY_RE,
  telemetryKey,
  type PutOptions,
  type Storage,
  type StoredGame,
  type StoredJob,
  type StoredTelemetry,
} from "./types";

/**
 * Production storage.
 *
 * DynamoDB single table, key (pk, sk), TTL attribute `ttl`:
 *   job#<id>      / job        doc (JSON string), status, ttl 30 days
 *   game#<id>     / game       doc (JSON string); published games also carry
 *                              gsi1pk="published", gsi1sk=publishedAt for the library listing,
 *                              and ver (the version number) for conditional publishes
 *   refs          / <gameId>   doc (JSON string): the game's reference card; one Query reads them all
 *   ctr#<name>    / ctr        n (number), ttl          per-IP daily jobs, daily spend
 *   telacc#<game> / acc       doc (JSON string), ttl 1 year: the telemetry export's accumulator for a game
 *                              with too few plays to appear in the committed files
 *   shots#<jobId> / s<index>   label, dataUrl, ttl 1 day  one item per shot (each < 400 KB),
 *                 / ~done      n, written last so readers never see a partial upload
 *   tel#<UTC day> / <ms, 13 digits>#<8 random>
 *                              doc (JSON string of a validated TelemetryBatch, nothing about
 *                              the sender), ttl TELEMETRY_LIMITS.retentionDays; one item per
 *                              batch, sort key in arrival order (the export reads by cursor)
 *
 * S3 holds bundles, per-game assets and the library (lib/...); public URLs go
 * through CloudFront. The whole bucket is public that way, so raw telemetry never goes
 * to S3. The library manifest is cached in memory.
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
const TELEMETRY_TTL = TELEMETRY_LIMITS.retentionDays * DAY;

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
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `game#${id}`, sk: "game" } }));
    return res.Item ? (JSON.parse(res.Item.doc as string) as StoredGame) : null;
  }

  private gameItem(game: StoredGame) {
    return {
      pk: `game#${game.id}`,
      sk: "game",
      ver: game.version,
      doc: JSON.stringify(game),
      ...(game.published ? { gsi1pk: "published", gsi1sk: game.publishedAt ?? game.createdAt } : {}),
    };
  }

  async putGame(game: StoredGame): Promise<void> {
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: this.gameItem(game) }));
  }

  async putGameIf(game: StoredGame, expectedVersion: number | null): Promise<boolean> {
    try {
      await this.ddb.send(
        new PutCommand({
          TableName: this.table,
          Item: this.gameItem(game),
          // Records written before `ver` existed carry none: they are all version 0 drafts or
          // hand-published games, and the first conditional write gives them the attribute.
          ...(expectedVersion === null
            ? { ConditionExpression: "attribute_not_exists(pk)" }
            : {
                ConditionExpression: "attribute_exists(pk) AND (ver = :v OR attribute_not_exists(ver))",
                ExpressionAttributeValues: { ":v": expectedVersion },
              }),
        }),
      );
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
    const shots = items.filter((it) => it.sk !== SHOTS_DONE);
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

  async getTelemetryPending(gameId: string): Promise<unknown | null> {
    const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key: { pk: `telacc#${gameId}`, sk: "acc" }, ConsistentRead: true }));
    if (!res.Item) return null;
    try {
      return JSON.parse(res.Item.doc as string) as unknown;
    } catch {
      return null;
    }
  }

  /** Kept for a year: a game nobody plays a third time leaves nothing behind. */
  async putTelemetryPending(gameId: string, value: unknown): Promise<void> {
    await this.ddb.send(
      new PutCommand({ TableName: this.table, Item: { pk: `telacc#${gameId}`, sk: "acc", doc: JSON.stringify(value), ttl: this.nowSec() + 365 * DAY } }),
    );
  }

  async deleteTelemetryPending(gameId: string): Promise<void> {
    await this.ddb.send(new DeleteCommand({ TableName: this.table, Key: { pk: `telacc#${gameId}`, sk: "acc" } }));
  }

  async putTelemetry(batch: TelemetryBatch, receivedAt: number): Promise<void> {
    await this.ddb.send(
      new PutCommand({
        TableName: this.table,
        Item: {
          pk: `tel#${dayKey(receivedAt)}`,
          sk: telemetryKey(receivedAt),
          doc: JSON.stringify(batch),
          ttl: Math.floor(receivedAt / 1000) + TELEMETRY_TTL,
        },
      }),
    );
  }

  async listTelemetry(day: string, afterKey: string | null, limit: number): Promise<StoredTelemetry[]> {
    if (!TELEMETRY_DAY_RE.test(day) || limit <= 0) return [];
    const now = this.nowSec();
    const out: StoredTelemetry[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: afterKey ? "pk = :p AND sk > :after" : "pk = :p",
          ExpressionAttributeValues: { ":p": `tel#${day}`, ...(afterKey ? { ":after": afterKey } : {}) },
          ScanIndexForward: true,
          ConsistentRead: true,
          ExclusiveStartKey: start,
          Limit: limit - out.length,
        }),
      );
      for (const it of res.Items ?? []) {
        // DynamoDB TTL deletion is lazy: an expired item can still be returned for a while.
        if (typeof it.ttl === "number" && it.ttl < now) continue;
        const batch = parseDoc(it.doc);
        if (!batch) continue;
        const key = String(it.sk);
        out.push({ day, key, receivedAt: Number(key.slice(0, 13)), batch });
        if (out.length >= limit) return out;
      }
      start = res.LastEvaluatedKey;
    } while (start);
    return out;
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

function parseDoc(doc: unknown): TelemetryBatch | null {
  if (typeof doc !== "string") return null;
  try {
    return parseTelemetryBatch(JSON.parse(doc));
  } catch {
    return null;
  }
}

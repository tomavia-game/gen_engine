import { randomBytes } from "node:crypto";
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
import { TELEMETRY_LIMITS, parseTelemetryBatch, type AssetManifest, type FeedbackEntry, type Job, type ReferenceCard, type Shot, type TelemetryBatch } from "@gen/spec";
import { dayKey } from "../util";
import {
  EMPTY_MANIFEST,
  PLAY_DATA_PARTS,
  type PlayData,
  TELEMETRY_DAY_RE,
  telemetryKey,
  telemetryMinute,
  type PutOptions,
  type Storage,
  type StoredGame,
  type StoredJob,
  type StoredTelemetry,
  type TelemetryMeta,
} from "./types";

/**
 * Production storage.
 *
 * DynamoDB single table, key (pk, sk), TTL attribute `ttl`:
 *   job#<id>      / job        doc (JSON string), status, ttl 30 days
 *   game#<id>     / game       doc (JSON string); published games also carry
 *                              gsi1pk="published", gsi1sk=publishedAt for the library listing,
 *                              with ver (the version number, for reading) and rev (the write counter every write is conditional on)
 *   refs          / <gameId>   doc (JSON string): the game's reference card; one Query reads them all
 *   feedback      / <at>#<id>  doc (JSON string): one piece of player feedback; one Query reads them newest first
 *   ctr#<name>    / ctr        n (number), ttl          per-IP daily jobs, daily spend, telemetry caps
 *                              (ctr#telok#<session id>: that session's first batch was accepted)
 *   telacc#<game> / acc       doc (JSON string), ttl 1 year: the telemetry export's accumulator for a game
 *                              with too few plays to appear in the committed files
 *   telguard      / chunk#<3-digit index>   s (a chunk of at most PLAY_DATA_CHUNK characters of ASCII
 *                              JSON), gen, ttl 30 days: the export's per-session guard state
 *                 / state     gen, n (chunks), ttl, written last; a key no game id can equal
 *   shots#<jobId> / s<index>   label, dataUrl, ttl 1 day  one item per shot (each < 400 KB),
 *                 / ~done      n, written last so readers never see a partial upload
 *   telsalt#<UTC day> / salt  salt (64 hex chars), ttl 2 days: the telemetry sender-hash secret
 *                              of one day, created by the first conditional put
 *   teldata       / <part>#<3-digit index>   s (a chunk of at most PLAY_DATA_CHUNK characters of
 *                              the part's ASCII JSON), gen; part = lessons | calibration | index
 *                 / head      gen, at, counts per part, written last: the live play data
 *   tel#<UTC day> / <ms, 13 digits>#<8 random>
 *                              doc (JSON string of a validated TelemetryBatch, nothing about
 *                              the sender), ttl TELEMETRY_LIMITS.retentionDays; one item per
 *                              batch, sort key in arrival order (the export reads by cursor);
 *                              ns: true on a sender's first session of a game that day (absent otherwise)
 *                 / ~started   ttl: the client has begun rendering (cleared with the shots)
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
const SALT_TTL = 2 * DAY;
const PLAY_DATA_PK = "teldata";
const GUARD_PK = "telguard";
const GUARD_HEAD = "state";
/** The guard state is rewritten by every export; one left behind by an export that stopped running for a month is stale anyway. */
const GUARD_TTL = 30 * DAY;
const PLAY_DATA_HEAD = "head";
/** Characters per play-data chunk. The JSON is ASCII (escaped), so this is also bytes, well under the 400 KB item limit. */
export const PLAY_DATA_CHUNK = 300_000;

/** JSON with every non-ASCII character escaped, so its length in characters is its size in bytes. */
export function asciiJson(value: unknown): string {
  return JSON.stringify(value ?? null).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

const chunkSk = (part: string, i: number) => `${part}#${String(i).padStart(3, "0")}`;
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

  async putReferenceIf(card: ReferenceCard, expected: ReferenceCard): Promise<boolean> {
    try {
      // The card is one JSON string; a card read and written back as JSON is the same string, so the
      // stored document itself is the condition.
      await this.ddb.send(
        new PutCommand({
          TableName: this.table,
          Item: { pk: "refs", sk: card.gameId, doc: JSON.stringify(card) },
          // The attribute name goes through an alias, as every other condition here does: a bare name that
          // happened to be a reserved word would fail every write, and only the live table could show it.
          ConditionExpression: "#d = :was",
          ExpressionAttributeNames: { "#d": "doc" },
          ExpressionAttributeValues: { ":was": JSON.stringify(expected) },
        }),
      );
      return true;
    } catch (err) {
      if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
      throw err;
    }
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

  async listPublishedGames(limit: number, before?: number): Promise<StoredGame[]> {
    const games: StoredGame[] = [];
    let start: Record<string, unknown> | undefined;
    // One query page holds at most 1 MB, so a long listing (the reference library's check of which games are live) takes several.
    do {
      const res = await this.ddb.send(
        new QueryCommand({
          TableName: this.table,
          IndexName: "gsi1",
          KeyConditionExpression: before === undefined ? "gsi1pk = :p" : "gsi1pk = :p AND gsi1sk < :b",
          ExpressionAttributeValues: { ":p": "published", ...(before === undefined ? {} : { ":b": before }) },
          ScanIndexForward: false,
          Limit: limit - games.length,
          ExclusiveStartKey: start,
        }),
      );
      for (const it of res.Items ?? []) games.push(JSON.parse(it.doc as string) as StoredGame);
      start = res.LastEvaluatedKey;
    } while (start && games.length < limit);
    return games.slice(0, limit);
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
  async putFeedback(entry: FeedbackEntry): Promise<void> {
    const sk = `${String(entry.at).padStart(15, "0")}#${entry.id}`;
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: "feedback", sk, doc: JSON.stringify(entry) } }));
  }

  async listFeedback(limit: number): Promise<FeedbackEntry[]> {
    const out: FeedbackEntry[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "pk = :p",
          ExpressionAttributeValues: { ":p": "feedback" },
          ScanIndexForward: false,
          Limit: limit - out.length,
          ExclusiveStartKey: start,
        }),
      );
      for (const it of res.Items ?? []) {
        try {
          out.push(JSON.parse(it.doc as string) as FeedbackEntry);
        } catch {
          // An unreadable item is skipped, never fatal to the list.
        }
      }
      start = res.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (start && out.length < limit);
    return out;
  }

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

  /**
   * Chunks first, the head last, then chunks the new state no longer needs are deleted, as for
   * the play data: a reader sees the previous complete state or the new one. Only the export
   * writes it (one run at a time: the workflow's concurrency group).
   */
  async putTelemetryGuard(value: unknown): Promise<void> {
    const gen = randomBytes(6).toString("hex");
    const ttl = this.nowSec() + GUARD_TTL;
    const before = await this.queryPk(GUARD_PK, true);
    const text = asciiJson(value);
    const n = Math.max(1, Math.ceil(text.length / PLAY_DATA_CHUNK));
    const written = new Set<string>();
    for (let i = 0; i < n; i++) {
      const sk = chunkSk("chunk", i);
      written.add(sk);
      await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: GUARD_PK, sk, gen, ttl, s: text.slice(i * PLAY_DATA_CHUNK, (i + 1) * PLAY_DATA_CHUNK) } }));
    }
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: GUARD_PK, sk: GUARD_HEAD, gen, n, ttl } }));
    for (const it of before) {
      const sk = String(it.sk);
      if (sk !== GUARD_HEAD && !written.has(sk)) await this.ddb.send(new DeleteCommand({ TableName: this.table, Key: { pk: GUARD_PK, sk } }));
    }
  }

  /** Null when none was stored. A state torn by a write in progress is read again; still torn, it throws (the export then starts the guard empty and says so). */
  async getTelemetryGuard(): Promise<unknown | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const items = await this.queryPk(GUARD_PK);
      const head = items.find((it) => it.sk === GUARD_HEAD);
      if (!head) return null;
      const n = Number(head.n);
      if (!Number.isInteger(n) || n < 1 || n > 999) throw new Error("telemetry guard: unreadable head");
      const bySk = new Map(items.map((it) => [String(it.sk), it]));
      let text = "";
      let torn = false;
      for (let i = 0; i < n && !torn; i++) {
        const it = bySk.get(chunkSk("chunk", i));
        if (!it || it.gen !== head.gen || typeof it.s !== "string") torn = true;
        else text += it.s;
      }
      if (torn) continue;
      return JSON.parse(text) as unknown;
    }
    throw new Error("telemetry guard: the stored state is being rewritten");
  }

  private async queryPk(pk: string, keysOnly = false): Promise<Record<string, unknown>[]> {
    const items: Record<string, unknown>[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const res = await this.ddb.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: "pk = :p",
          ExpressionAttributeValues: { ":p": pk },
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

  async getOrCreateDailySecret(day: string): Promise<string> {
    if (!TELEMETRY_DAY_RE.test(day)) throw new Error(`Invalid day: ${day}`);
    const Key = { pk: `telsalt#${day}`, sk: "salt" };
    const read = async () => {
      const res = await this.ddb.send(new GetCommand({ TableName: this.table, Key, ConsistentRead: true }));
      const salt = res.Item?.salt;
      return typeof salt === "string" && salt.length >= 32 ? salt : null;
    };
    const have = await read();
    if (have) return have;
    const salt = randomBytes(32).toString("hex");
    try {
      await this.ddb.send(
        new PutCommand({ TableName: this.table, Item: { ...Key, salt, ttl: this.nowSec() + SALT_TTL }, ConditionExpression: "attribute_not_exists(pk)" }),
      );
      return salt;
    } catch (err) {
      if (!(err instanceof ConditionalCheckFailedException || (err as { name?: string }).name === "ConditionalCheckFailedException")) throw err;
      // Another instance made the day's secret first: use theirs.
      const theirs = await read();
      if (!theirs) throw new Error("telemetry salt: conditional put failed but no salt was stored");
      return theirs;
    }
  }

  /**
   * Chunks first, the head last, then chunks the new set no longer needs are deleted. Every
   * chunk carries the generation of its set; a reader checks them against the head.
   */
  async putPlayData(data: PlayData): Promise<void> {
    const gen = `${Math.floor(data.at)}-${randomBytes(4).toString("hex")}`;
    const before = await this.playDataItems(true);
    const counts: Record<string, number> = {};
    const written = new Set<string>();
    for (const part of PLAY_DATA_PARTS) {
      const text = asciiJson(data[part]);
      const n = Math.max(1, Math.ceil(text.length / PLAY_DATA_CHUNK));
      counts[part] = n;
      for (let i = 0; i < n; i++) {
        const sk = chunkSk(part, i);
        written.add(sk);
        await this.ddb.send(
          new PutCommand({ TableName: this.table, Item: { pk: PLAY_DATA_PK, sk, gen, s: text.slice(i * PLAY_DATA_CHUNK, (i + 1) * PLAY_DATA_CHUNK) } }),
        );
      }
    }
    await this.ddb.send(new PutCommand({ TableName: this.table, Item: { pk: PLAY_DATA_PK, sk: PLAY_DATA_HEAD, gen, at: data.at, counts } }));
    for (const it of before) {
      const sk = String(it.sk);
      if (sk !== PLAY_DATA_HEAD && !written.has(sk)) await this.ddb.send(new DeleteCommand({ TableName: this.table, Key: { pk: PLAY_DATA_PK, sk } }));
    }
  }

  private playDataItems(keysOnly = false): Promise<Record<string, unknown>[]> {
    return this.queryPk(PLAY_DATA_PK, keysOnly);
  }

  /** A set whose chunks do not all match the head's generation is being rewritten: read again, then give up with null. */
  async getPlayData(): Promise<PlayData | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const got = this.assemblePlayData(await this.playDataItems());
      if (got !== "torn") return got;
    }
    return null;
  }

  private assemblePlayData(items: Record<string, unknown>[]): PlayData | null | "torn" {
    const head = items.find((it) => it.sk === PLAY_DATA_HEAD);
    if (!head) return null;
    const counts = (head.counts ?? {}) as Record<string, unknown>;
    const bySk = new Map(items.map((it) => [String(it.sk), it]));
    const out: Record<string, unknown> = {};
    for (const part of PLAY_DATA_PARTS) {
      const n = Number(counts[part]);
      if (!Number.isInteger(n) || n < 1 || n > 999) return null;
      let text = "";
      for (let i = 0; i < n; i++) {
        const it = bySk.get(chunkSk(part, i));
        if (!it || it.gen !== head.gen || typeof it.s !== "string") return "torn";
        text += it.s;
      }
      try {
        out[part] = JSON.parse(text) as unknown;
      } catch {
        return "torn";
      }
    }
    return { lessons: out.lessons, calibration: out.calibration, index: out.index, at: Number(head.at) || 0 };
  }

  async putTelemetry(batch: TelemetryBatch, receivedAt: number, meta?: TelemetryMeta): Promise<void> {
    // Whole minutes only, in the key and the ttl alike (telemetryKey; code review 3, m9).
    const minute = telemetryMinute(receivedAt);
    // Many batches share a minute: a key already taken draws a new suffix instead of overwriting.
    for (let attempt = 0; ; attempt++) {
      try {
        await this.ddb.send(
          new PutCommand({
            TableName: this.table,
            Item: {
              pk: `tel#${dayKey(minute)}`,
              sk: telemetryKey(minute),
              doc: JSON.stringify(batch),
              ttl: Math.floor(minute / 1000) + TELEMETRY_TTL,
              ...(meta?.newSender ? { ns: true } : {}),
            },
            ConditionExpression: "attribute_not_exists(pk)",
          }),
        );
        return;
      } catch (err) {
        const taken = err instanceof ConditionalCheckFailedException || (err as { name?: string }).name === "ConditionalCheckFailedException";
        if (!taken || attempt >= 4) throw err;
      }
    }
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
        // Keys from before m9 hold milliseconds; every listed arrival is reported in whole minutes.
        out.push({ day, key, receivedAt: telemetryMinute(Number(key.slice(0, 13))), batch, ...(it.ns === true ? { newSender: true } : {}) });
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

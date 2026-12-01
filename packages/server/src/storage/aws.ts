import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  BatchWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { S3Client, GetObjectCommand, PutObjectCommand, CopyObjectCommand, NoSuchKey } from "@aws-sdk/client-s3";
import type { AssetManifest, Job, Shot } from "@gen/spec";
import { EMPTY_MANIFEST, type PutOptions, type Storage, type StoredGame, type StoredJob } from "./types";

/**
 * Production storage.
 *
 * DynamoDB single table, key (pk, sk), TTL attribute `ttl`:
 *   job#<id>      / job        doc (JSON string), status, ttl 30 days
 *   game#<id>     / game       doc (JSON string); published games also carry
 *                              gsi1pk="published", gsi1sk=publishedAt for the library listing
 *   ctr#<name>    / ctr        n (number), ttl          per-IP daily jobs, daily spend
 *   shots#<jobId> / <index>    label, dataUrl, ttl 1 day  one item per shot (each < 400 KB)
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
}

const DAY = 86_400;
const JOB_TTL = 30 * DAY;
const SHOTS_TTL = DAY;

export class AwsStorage implements Storage {
  readonly kind = "aws" as const;
  private ddb: DynamoDBDocumentClient;
  private s3: S3Client;
  private manifest?: { value: AssetManifest; at: number };

  constructor(private opts: AwsStorageOptions) {
    this.ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: opts.region }), {
      marshallOptions: { removeUndefinedValues: true },
    });
    this.s3 = new S3Client({ region: opts.region });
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

  async putGame(game: StoredGame): Promise<void> {
    await this.ddb.send(
      new PutCommand({
        TableName: this.table,
        Item: {
          pk: `game#${game.id}`,
          sk: "game",
          doc: JSON.stringify(game),
          ...(game.published ? { gsi1pk: "published", gsi1sk: game.publishedAt ?? game.createdAt } : {}),
        },
      }),
    );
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
    for (let i = 0; i < shots.length; i += 25) {
      const chunk = shots.slice(i, i + 25);
      await this.ddb.send(
        new BatchWriteCommand({
          RequestItems: {
            [this.table]: chunk.map((s, j) => ({
              PutRequest: { Item: { pk: `shots#${jobId}`, sk: String(i + j).padStart(3, "0"), label: s.label, dataUrl: s.dataUrl, ttl } },
            })),
          },
        }),
      );
    }
  }

  async getShots(jobId: string): Promise<Shot[] | null> {
    const res = await this.ddb.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: "pk = :p",
        ExpressionAttributeValues: { ":p": `shots#${jobId}` },
        ConsistentRead: true,
      }),
    );
    const items = res.Items ?? [];
    if (items.length === 0) return null;
    return items.map((it) => ({ label: it.label as string, dataUrl: it.dataUrl as string }));
  }

  async deleteShots(jobId: string): Promise<void> {
    const res = await this.ddb.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: "pk = :p",
        ExpressionAttributeValues: { ":p": `shots#${jobId}` },
        ProjectionExpression: "pk, sk",
      }),
    );
    const keys = res.Items ?? [];
    for (let i = 0; i < keys.length; i += 25) {
      await this.ddb.send(
        new BatchWriteCommand({
          RequestItems: { [this.table]: keys.slice(i, i + 25).map((k) => ({ DeleteRequest: { Key: { pk: k.pk, sk: k.sk } } })) },
        }),
      );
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

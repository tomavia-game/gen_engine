import { link, mkdir, readFile, readdir, rename, rm, writeFile, copyFile as fsCopyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { randomBytes } from "node:crypto";
import { TELEMETRY_LIMITS, parseTelemetryBatch, type AssetManifest, type FeedbackEntry, type ReferenceCard, type Shot, type TelemetryBatch } from "@gen/spec";
import { dayKey } from "../util";
import {
  EMPTY_MANIFEST,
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
import type { Job } from "@gen/spec";

/**
 * Development storage: JSON records and files under a data directory, served
 * back by the API handler under /api/files/... so URLs work without a CDN.
 *
 * Layout:
 *   <dataDir>/db/jobs/<id>.json, db/games/<id>.json, db/shots/<jobId>.json (and <jobId>.started.json), db/counters/<name>.json,
 *   db/refs/<gameId>.json (reference cards)
 *   db/telsalt/<day>.json       the telemetry sender-hash secret of one UTC day (private)
 *   db/teldata.json             the live copy of the play-data aggregates (private)
 *   db/builds/<jobId>.json     build records (operator-only, never served)
 *   db/feedback/<at>-<id>.json player feedback (private, never served)
 *   <dataDir>/files/<key>        public files (bundles, per-game assets)
 *   <dataDir>/telemetry/<day>/<minute ms>#<random>.json   raw play telemetry, { receivedAt, batch, newSender? },
 *                                arrival in whole minutes (telemetryKey);
 *                                outside files/, so /api/files/ can never serve it
 * The library is read in place from <libraryDir> and served as /api/files/lib/...
 */
export class LocalStorage implements Storage {
  readonly kind = "local" as const;
  private locks = new Map<string, Promise<unknown>>();

  constructor(
    readonly dataDir: string,
    readonly libraryDir: string,
    readonly publicBaseUrl: string,
  ) {}

  /** Serialises read-modify-write sequences on one record within this process. */
  private async withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(name) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    const settled = next.catch(() => undefined);
    this.locks.set(name, settled);
    try {
      return await next;
    } finally {
      if (this.locks.get(name) === settled) this.locks.delete(name);
    }
  }

  private async ensureRoot(): Promise<void> {
    const marker = join(this.dataDir, ".gitignore");
    if (!existsSync(marker)) {
      await mkdir(this.dataDir, { recursive: true });
      // Keeps the data directory out of git without touching the repo's .gitignore.
      await writeFile(marker, "*\n");
    }
  }

  private async readJson<T>(path: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(path, "utf8")) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  /** Write to a temp file and rename, so concurrent readers never see a partial file. */
  private async writeAtomic(path: string, data: string | Uint8Array): Promise<void> {
    await this.ensureRoot();
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.${randomBytes(4).toString("hex")}.tmp`;
    await writeFile(tmp, data);
    await rename(tmp, path);
  }

  private db(...parts: string[]): string {
    return join(this.dataDir, "db", ...parts);
  }

  /** Resolves a public key to a path, refusing anything that escapes the root. */
  private safeJoin(root: string, key: string): string | null {
    const base = resolve(root);
    const full = resolve(base, key);
    return full.startsWith(base + sep) ? full : null;
  }

  private filePath(key: string): string {
    const p = this.safeJoin(join(this.dataDir, "files"), key);
    if (!p) throw new Error(`Invalid storage key: ${key}`);
    return p;
  }

  async getJob(id: string): Promise<StoredJob | null> {
    return this.readJson<StoredJob>(this.db("jobs", `${id}.json`));
  }

  async putJob(job: StoredJob, opts?: { ifStatus?: Job["status"] }): Promise<boolean> {
    return this.withLock(`job:${job.id}`, async () => {
      if (opts?.ifStatus) {
        const cur = await this.getJob(job.id);
        if (!cur || cur.status !== opts.ifStatus) return false;
      }
      await this.writeAtomic(this.db("jobs", `${job.id}.json`), JSON.stringify(job));
      return true;
    });
  }

  async getGame(id: string): Promise<StoredGame | null> {
    return this.readJson<StoredGame>(this.db("games", `${id}.json`));
  }

  async putGame(game: StoredGame): Promise<void> {
    await this.withLock(`game:${game.id}`, async () => {
      const cur = await this.getGame(game.id);
      game.rev = Math.max(cur?.rev ?? 0, game.rev ?? 0) + 1;
      await this.writeAtomic(this.db("games", `${game.id}.json`), JSON.stringify(game));
    });
  }

  async putGameIf(game: StoredGame, expected: StoredGame | null): Promise<boolean> {
    return this.withLock(`game:${game.id}`, async () => {
      const cur = await this.getGame(game.id);
      if (expected === null ? cur !== null : !cur || (cur.rev ?? 0) !== (expected.rev ?? 0)) return false;
      const rev = (expected?.rev ?? 0) + 1;
      await this.writeAtomic(this.db("games", `${game.id}.json`), JSON.stringify({ ...game, rev }));
      game.rev = rev;
      return true;
    });
  }

  async putReference(card: ReferenceCard): Promise<void> {
    await this.writeAtomic(this.db("refs", `${card.gameId}.json`), JSON.stringify(card));
  }

  async putReferenceIf(card: ReferenceCard, expected: ReferenceCard): Promise<boolean> {
    const now = await this.getReference(card.gameId);
    if (!now || JSON.stringify(now) !== JSON.stringify(expected)) return false;
    await this.putReference(card);
    return true;
  }

  async getReference(gameId: string): Promise<ReferenceCard | null> {
    return this.readJson<ReferenceCard>(this.db("refs", `${gameId}.json`));
  }

  async listReferences(): Promise<ReferenceCard[]> {
    let names: string[];
    try {
      names = await readdir(this.db("refs"));
    } catch {
      return [];
    }
    const cards: ReferenceCard[] = [];
    for (const name of names.sort()) {
      if (!name.endsWith(".json")) continue;
      const c = await this.readJson<ReferenceCard>(this.db("refs", name));
      if (c) cards.push(c);
    }
    return cards;
  }

  async listPublishedGames(limit: number, before?: number): Promise<StoredGame[]> {
    let names: string[];
    try {
      names = await readdir(this.db("games"));
    } catch {
      return [];
    }
    const games: StoredGame[] = [];
    for (const name of names) {
      if (!name.endsWith(".json")) continue;
      const g = await this.readJson<StoredGame>(this.db("games", name));
      if (g?.published && (before === undefined || (g.publishedAt ?? g.createdAt) < before)) games.push(g);
    }
    games.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
    return games.slice(0, limit);
  }

  async listDraftGames(limit: number): Promise<StoredGame[]> {
    let names: string[];
    try {
      names = await readdir(this.db("games"));
    } catch {
      return [];
    }
    const games: StoredGame[] = [];
    for (const name of names.sort()) {
      if (!name.endsWith(".json") || games.length >= limit) continue;
      const g = await this.readJson<StoredGame>(this.db("games", name));
      if (g && !g.published) games.push(g);
    }
    return games;
  }

  async putShots(jobId: string, shots: Shot[]): Promise<void> {
    await this.writeAtomic(this.db("shots", `${jobId}.json`), JSON.stringify(shots));
  }

  async getShots(jobId: string): Promise<Shot[] | null> {
    return this.readJson<Shot[]>(this.db("shots", `${jobId}.json`));
  }

  async deleteShots(jobId: string): Promise<void> {
    await rm(this.db("shots", `${jobId}.json`), { force: true });
    await rm(this.db("shots", `${jobId}.started.json`), { force: true });
  }

  async putShotsStarted(jobId: string): Promise<void> {
    await this.writeAtomic(this.db("shots", `${jobId}.started.json`), "true");
  }

  async getShotsStarted(jobId: string): Promise<boolean> {
    return (await this.readJson<boolean>(this.db("shots", `${jobId}.started.json`))) === true;
  }

  async addToCounter(name: string, by: number, ttlSeconds: number): Promise<number> {
    return this.withLock(`ctr:${name}`, async () => {
      const path = this.db("counters", `${encodeURIComponent(name)}.json`);
      const now = Date.now();
      const cur = await this.readJson<{ n: number; expires: number }>(path);
      const base = cur && cur.expires > now ? cur.n : 0;
      const n = base + by;
      await this.writeAtomic(path, JSON.stringify({ n, expires: cur && cur.expires > now ? cur.expires : now + ttlSeconds * 1000 }));
      return n;
    });
  }

  async getCounter(name: string): Promise<number> {
    const cur = await this.readJson<{ n: number; expires: number }>(this.db("counters", `${encodeURIComponent(name)}.json`));
    return cur && cur.expires > Date.now() ? cur.n : 0;
  }

  async putFeedback(entry: FeedbackEntry): Promise<void> {
    await this.writeAtomic(this.db("feedback", `${String(entry.at).padStart(15, "0")}-${encodeURIComponent(entry.id)}.json`), JSON.stringify(entry));
  }

  async listFeedback(limit: number): Promise<FeedbackEntry[]> {
    let names: string[];
    try {
      names = await readdir(this.db("feedback"));
    } catch {
      return [];
    }
    const out: FeedbackEntry[] = [];
    for (const name of names.filter((n) => n.endsWith(".json")).sort().reverse().slice(0, limit)) {
      const e = await this.readJson<FeedbackEntry>(this.db("feedback", name));
      if (e) out.push(e);
    }
    return out;
  }

  async putBuildRecord(jobId: string, json: string): Promise<void> {
    await this.writeAtomic(this.db("builds", `${encodeURIComponent(jobId)}.json`), json);
  }

  async getBuildRecord(jobId: string): Promise<string | null> {
    try {
      return await readFile(this.db("builds", `${encodeURIComponent(jobId)}.json`), "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async putFile(key: string, bytes: Uint8Array, _opts: PutOptions): Promise<void> {
    await this.writeAtomic(this.filePath(key), bytes);
  }

  async getFile(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.filePath(key)));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async copyFile(fromKey: string, toKey: string, _opts: PutOptions): Promise<void> {
    await this.ensureRoot();
    const to = this.filePath(toKey);
    await mkdir(dirname(to), { recursive: true });
    await fsCopyFile(this.filePath(fromKey), to);
  }

  async getTelemetryPending(gameId: string): Promise<unknown | null> {
    return this.readJson<unknown>(this.db("telpending", `${encodeURIComponent(gameId)}.json`));
  }

  async putTelemetryPending(gameId: string, value: unknown): Promise<void> {
    await this.writeAtomic(this.db("telpending", `${encodeURIComponent(gameId)}.json`), JSON.stringify(value));
  }

  async deleteTelemetryPending(gameId: string): Promise<void> {
    await rm(this.db("telpending", `${encodeURIComponent(gameId)}.json`), { force: true });
  }

  async getTelemetryGuard(): Promise<unknown | null> {
    return this.readJson<unknown>(this.db("telguard.json"));
  }

  async putTelemetryGuard(value: unknown): Promise<void> {
    await this.writeAtomic(this.db("telguard.json"), JSON.stringify(value));
  }

  async getOrCreateDailySecret(day: string): Promise<string> {
    if (!TELEMETRY_DAY_RE.test(day)) throw new Error(`Invalid day: ${day}`);
    return this.withLock(`salt:${day}`, async () => {
      const path = this.db("telsalt", `${day}.json`);
      const cur = await this.readJson<{ salt?: unknown }>(path).catch(() => null);
      if (cur && typeof cur.salt === "string" && cur.salt.length >= 32) return cur.salt;
      const salt = randomBytes(32).toString("hex");
      await this.writeAtomic(path, JSON.stringify({ salt }));
      // Days older than two are forgotten, as the AWS items expire.
      await this.dropOldSalts(day);
      return salt;
    });
  }

  private async dropOldSalts(today: string): Promise<void> {
    const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - 2 * 86_400_000).toISOString().slice(0, 10);
    let names: string[];
    try {
      names = await readdir(this.db("telsalt"));
    } catch {
      return;
    }
    for (const n of names) if (n.endsWith(".json") && n.slice(0, -5) < cutoff) await rm(this.db("telsalt", n), { force: true });
  }

  async putPlayData(data: PlayData): Promise<void> {
    // One file written by rename: a reader sees the old file or the new one.
    await this.writeAtomic(this.db("teldata.json"), JSON.stringify(data));
  }

  async getPlayData(): Promise<PlayData | null> {
    const d = await this.readJson<Partial<PlayData>>(this.db("teldata.json")).catch(() => null);
    if (!d || typeof d !== "object" || typeof d.at !== "number") return null;
    return { lessons: d.lessons ?? null, calibration: d.calibration ?? null, index: d.index ?? null, at: d.at };
  }

  async putTelemetry(batch: TelemetryBatch, receivedAt: number, meta?: TelemetryMeta): Promise<void> {
    // Whole minutes only, in the name and the record alike (telemetryKey; code review 3, m9).
    const minute = telemetryMinute(receivedAt);
    const dir = join(this.dataDir, "telemetry", dayKey(minute));
    await this.ensureRoot();
    await mkdir(dir, { recursive: true });
    const tmp = join(dir, `.${randomBytes(6).toString("hex")}.tmp`);
    await writeFile(tmp, JSON.stringify({ receivedAt: minute, batch, ...(meta?.newSender ? { newSender: true } : {}) }));
    try {
      // link() fails on an existing name: a key already taken in this minute draws a new suffix.
      for (let attempt = 0; ; attempt++) {
        try {
          await link(tmp, join(dir, `${telemetryKey(minute)}.json`));
          return;
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== "EEXIST" || attempt >= 4) throw err;
        }
      }
    } finally {
      await rm(tmp, { force: true });
    }
  }

  async listTelemetry(day: string, afterKey: string | null, limit: number): Promise<StoredTelemetry[]> {
    if (!TELEMETRY_DAY_RE.test(day) || limit <= 0) return [];
    const dir = join(this.dataDir, "telemetry", day);
    let names: string[];
    try {
      names = await readdir(dir);
    } catch {
      return [];
    }
    // Keys are fixed length, so file-name order is arrival order (as the AWS sort key).
    const keys = names
      .filter((n) => n.endsWith(".json"))
      .map((n) => n.slice(0, -".json".length))
      .filter((k) => afterKey === null || k > afterKey)
      .sort();
    const oldest = Date.now() - TELEMETRY_LIMITS.retentionDays * 86_400_000;
    const out: StoredTelemetry[] = [];
    for (const key of keys) {
      const rec = await this.readJson<{ receivedAt?: unknown; batch?: unknown; newSender?: unknown }>(join(dir, `${key}.json`)).catch(() => null);
      const batch = rec ? parseTelemetryBatch(rec.batch) : null;
      if (!rec || !batch || typeof rec.receivedAt !== "number" || rec.receivedAt < oldest) continue;
      // Records from before m9 hold milliseconds; every listed arrival is reported in whole minutes.
      out.push({ day, key, receivedAt: telemetryMinute(rec.receivedAt), batch, ...(rec.newSender === true ? { newSender: true } : {}) });
      if (out.length >= limit) break;
    }
    return out;
  }

  publicUrl(key: string): string {
    return `${this.publicBaseUrl}/api/files/${key}`;
  }

  libraryBase(): string {
    return `${this.publicBaseUrl}/api/files/lib`;
  }

  async loadLibrary(): Promise<AssetManifest> {
    return (await this.readJson<AssetManifest>(join(this.libraryDir, "manifest.json"))) ?? EMPTY_MANIFEST;
  }

  /** For the handler's /api/files route: bytes of a stored file or a library file. */
  async readPublic(path: string): Promise<Uint8Array | null> {
    const isLib = path.startsWith("lib/");
    const full = isLib
      ? this.safeJoin(this.libraryDir, path.slice(4))
      : this.safeJoin(join(this.dataDir, "files"), path);
    if (!full) return null;
    try {
      return new Uint8Array(await readFile(full));
    } catch {
      return null;
    }
  }
}

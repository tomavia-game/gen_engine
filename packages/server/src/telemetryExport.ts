import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { isOpenWorld, parseSpec, type GameBundle, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { versionKeys } from "./keys";
import type { PlayData, Storage, StoredGame } from "./storage/types";

export const CONTROLS_REASON = "controls";

export function epochStarts(history: StoredGame["history"] | undefined, contentVersion?: unknown): number[] {
  const starts = new Set<number>();
  const entries = (Array.isArray(history) ? history : []).filter((h) => Number.isInteger(h?.version) && h.version >= 1);
  for (const h of entries) if (h.reason !== CONTROLS_REASON) starts.add(h.version);
  if (!entries.some((h) => h.version === 1)) starts.add(1);
  if (typeof contentVersion === "number" && Number.isInteger(contentVersion) && contentVersion >= 1) starts.add(contentVersion);
  return [...starts].sort((a, b) => a - b);
}

export function bundleAreas(spec: GameSpec): string[] {
  return bundleWorld(spec).ids;
}

export function bundleWorld(spec: GameSpec): { ids: string[]; sizes: Record<string, { w: number; h: number }> } {
  const world = buildWorld(spec, spec.meta.seed);
  const ids = new Set(Object.keys(world.areas));
  if (isOpenWorld(spec)) for (const r of spec.regions) ids.add(r.id);
  const sizes: Record<string, { w: number; h: number }> = {};
  for (const [id, a] of Object.entries(world.areas)) sizes[id] = { w: a.w, h: a.h };
  return { ids: [...ids].sort(), sizes };
}

export async function publishedSpec(storage: Pick<Storage, "getFile">, game: string, version: number): Promise<GameSpec | null> {
  if (!Number.isInteger(version) || version < 1) return null;
  const bytes = await storage.getFile(versionKeys(game, version).bundle);
  if (!bytes) return null;
  try {
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GameBundle>;
    return parseSpec(bundle.spec);
  } catch {
    return null;
  }
}

export type ClosedSetLike = object;

export function closedFromStorage<C extends ClosedSetLike>(
  storage: Pick<Storage, "getFile">,
  fromSpec: (spec: GameSpec, areaIds: readonly string[], areaSizes?: Record<string, { w: number; h: number }>) => C,
): (game: string, version: number) => Promise<C | null> {
  return async (game, version) => {
    const spec = await publishedSpec(storage, game, version);
    if (!spec) return null;
    try {
      const world = bundleWorld(spec);
      return fromSpec(spec, world.ids, world.sizes);
    } catch {
      return null;
    }
  };
}

export function epochsFromStorage(storage: Pick<Storage, "getGame">): (game: string) => Promise<number[]> {
  return async (game) => {
    const rec = await storage.getGame(game);
    if (!rec) return [1];
    return epochStarts(rec.history, (rec as StoredGame & { contentVersion?: unknown }).contentVersion);
  };
}

export async function publishedGameIds(storage: Pick<Storage, "listPublishedGames">, pageSize = 200): Promise<string[]> {
  const ids = new Set<string>();
  let before: number | undefined;
  for (;;) {
    const page = await storage.listPublishedGames(pageSize, before);
    const known = ids.size;
    for (const g of page) ids.add(g.id);
    const last = page[page.length - 1];
    if (page.length < pageSize || !last) return [...ids].sort();
    const at = last.publishedAt ?? last.createdAt;
    before = ids.size > known ? at + 1 : at;
  }
}

export type BaselineLike = { stages: Record<string, number>; bosses: Record<string, { attempts: number; seconds: number }> };

export function baselinesFromStorage(storage: Pick<Storage, "getFile">): (game: string, version: number) => Promise<BaselineLike | null> {
  return async (game, version) => {
    if (!Number.isInteger(version) || version < 1) return null;
    const bytes = await storage.getFile(versionKeys(game, version).bundle);
    if (!bytes) return null;
    let human: { stages?: Record<string, unknown>; bosses?: { ref?: unknown; tries?: unknown; seconds?: unknown }[] } | undefined;
    try {
      human = (JSON.parse(new TextDecoder().decode(bytes)) as { human?: typeof human }).human;
    } catch {
      return null;
    }
    if (!human || typeof human !== "object") return null;
    const stages: BaselineLike["stages"] = {};
    for (const [k, v] of Object.entries(human.stages ?? {})) if (typeof v === "number" && v > 0) stages[k] = v;
    const bosses: BaselineLike["bosses"] = {};
    for (const b of Array.isArray(human.bosses) ? human.bosses : []) {
      if (typeof b?.ref === "string" && typeof b.tries === "number" && typeof b.seconds === "number") bosses[b.ref] = { attempts: b.tries, seconds: b.seconds };
    }
    return Object.keys(stages).length || Object.keys(bosses).length ? { stages, bosses } : null;
  };
}

export interface CatalogExtraLike {
  game: string;
  version: number;
  areas: Record<string, { region: string; w: number; h: number }>;
  bot: BaselineLike | null;
}

export function catalogsFromStorage<C>(
  storage: Pick<Storage, "getFile">,
  build: (spec: GameSpec, extra: CatalogExtraLike) => C,
): (game: string, version: number) => Promise<C | null> {
  const bots = baselinesFromStorage(storage);
  return async (game, version) => {
    const spec = await publishedSpec(storage, game, version);
    if (!spec) return null;
    try {
      const world = buildWorld(spec, spec.meta.seed);
      const areas = Object.fromEntries(Object.entries(world.areas).map(([id, a]) => [id, { region: a.regionId, w: a.w, h: a.h }]));
      return build(spec, { game, version, areas, bot: await bots(game, version) });
    } catch {
      return null;
    }
  };
}

export function trackingFs(fs: ExportFsLike): { fs: ExportFsLike; changed: string[] } {
  const changed: string[] = [];
  return {
    changed,
    fs: {
      read: (p) => fs.read(p),
      list: (p) => fs.list(p),
      async write(p, text) {
        changed.push(p);
        await fs.write(p, text);
      },
      async remove(p) {
        changed.push(p);
        await fs.remove(p);
      },
    },
  };
}

export async function storeLive(
  storage: Pick<Storage, "putPlayData">,
  live: { lessons: unknown; calibration: unknown; index: unknown } | null | undefined,
  at: number,
): Promise<boolean> {
  if (!live) return false;
  const data: PlayData = { lessons: live.lessons, calibration: live.calibration, index: live.index, at };
  await storage.putPlayData(data);
  return true;
}

export interface ExportModeInput {
  storage: "aws" | "local";
  write: boolean;
  dir: string;
  repoTelemetryDir: string;
}

export interface ExportMode {
  dryRun: boolean;
  files: boolean;
  pending: "storage" | "folder" | "memory";
  live: boolean;
}

export function exportMode(input: ExportModeInput): ExportMode {
  if (input.storage === "local" || input.write) return { dryRun: false, files: true, pending: "storage", live: true };
  const files = trimSlash(input.dir) !== trimSlash(input.repoTelemetryDir);
  return { dryRun: true, files, pending: files ? "folder" : "memory", live: false };
}

const trimSlash = (p: string) => p.replace(/[\\/]+$/, "");

export function outboxPathProblem(repoRoot: string, outbox: string): string | null {
  const rel = relative(resolve(repoRoot), resolve(outbox));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel)) ? "TELEMETRY_PRIVATE_OUTBOX must be outside the repository" : null;
}

export function exportMaxRows(raw: string | undefined): number | undefined {
  const n = Number(raw?.trim());
  return raw?.trim() && Number.isInteger(n) && n >= 1 ? n : undefined;
}

export function safeErrorText(err: unknown): string {
  const e = err as { name?: unknown; message?: unknown } | null;
  const name = typeof e?.name === "string" && /^[A-Za-z0-9_.]{1,60}$/.test(e.name) ? e.name : "Error";
  const message = (typeof e?.message === "string" ? e.message : String(err))
    .replace(/arn:[^\s"',)]+/gi, "<arn>")
    .replace(/\d{12}/g, "<number>")
    .replace(/\s+/g, " ")
    .slice(0, 300);
  return `${name}: ${message}`;
}

export function exportResume(raw: string | undefined): "next-day" | undefined {
  return raw?.trim() === "next-day" ? "next-day" : undefined;
}

export const DRY_RUN_NOTICE = "notice: dry run: production's pending store and live copy were not written";

export interface ExportFsLike {
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  list(path: string): Promise<string[]>;
  remove(path: string): Promise<void>;
}

export interface PendingStoreLike<A> {
  load(game: string): Promise<A | null>;
  remove(game: string): Promise<void>;
}

export function dryRunPending<A>(storage: Pick<Storage, "getTelemetryPending">, fs: ExportFsLike, folder: string): PendingStoreLike<A> {
  const path = (game: string) => `${folder}/${encodeURIComponent(game)}.json`;
  return {
    async load(game) {
      const text = await fs.read(path(game));
      if (text !== null) return JSON.parse(text) as A | null;
      return (await storage.getTelemetryPending(game)) as A | null;
    },
    remove: (game) => fs.write(path(game), "null"),
  };
}

export function diskFs(): ExportFsLike {
  return {
    async read(p) {
      try {
        return await readFile(p, "utf8");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async write(p, text) {
      await mkdir(dirname(p), { recursive: true });
      const tmp = `${p}.tmp`;
      await writeFile(tmp, text, "utf8");
      await rename(tmp, p);
    },
    async list(p) {
      try {
        return await readdir(p);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
    },
    async remove(p) {
      await rm(p, { force: true });
    },
  };
}

export function overlayFs(base: ExportFsLike): ExportFsLike & { written: Map<string, string | null> } {
  const written = new Map<string, string | null>();
  const parent = (p: string) => p.slice(0, p.lastIndexOf("/"));
  const name = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  return {
    written,
    async read(p) {
      return written.has(p) ? written.get(p)! : base.read(p);
    },
    async write(p, text) {
      written.set(p, text);
    },
    async list(p) {
      const names = new Set(await base.list(p));
      for (const [k, v] of written) {
        if (parent(k) !== p) continue;
        if (v === null) names.delete(name(k));
        else names.add(name(k));
      }
      return [...names].sort();
    },
    async remove(p) {
      written.set(p, null);
    },
  };
}

export const EXPORT_SETTLE_MS = 180_000;
export const MIN_AWS_SETTLE_MS = 90_000;

export function exportSettleMs(storage: "aws" | "local", raw: string | undefined): { ms: number; raised: boolean } {
  const n = raw?.trim() ? Number(raw) : NaN;
  const asked = Number.isFinite(n) && n >= 0 ? n : EXPORT_SETTLE_MS;
  if (storage === "aws" && asked < MIN_AWS_SETTLE_MS) return { ms: MIN_AWS_SETTLE_MS, raised: true };
  return { ms: asked, raised: false };
}

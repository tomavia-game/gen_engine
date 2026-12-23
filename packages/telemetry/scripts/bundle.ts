import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseSpec, type BuiltWorld, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { briefCatalog, type BriefCatalog, type CatalogExtra } from "../src/brief";
import { REPO, type Args } from "./args";
import { diskFs } from "./files";

export const BUNDLE_OPTIONS = ["bundle", "base", "data"] as const;
export const BUNDLE_USAGE = "[--bundle <bundle.json> | --base <site url> | --data <DATA_DIR>]";

export interface LoadedGame {
  game: string;
  version: number | null;
  spec: GameSpec;
  balance: Record<string, number>;
  bot: NonNullable<CatalogExtra["bot"]> | null;
  from: string;
  file: string | null;
}

export interface BundleSource {
  bundle?: string;
  base?: string;
  data?: string;
}

const GAME_ID = /^[A-Za-z0-9_-]{1,48}$/;

export function sourceFrom(args: Args): BundleSource {
  const bundle = args.path("bundle");
  const data = args.path("data");
  const base = args.get("base");
  return { ...(bundle ? { bundle } : {}), ...(data ? { data } : {}), ...(base ? { base } : {}) };
}

export function botTimes(human: unknown): LoadedGame["bot"] {
  const h = human as { stages?: Record<string, unknown>; bosses?: { ref?: unknown; tries?: unknown; seconds?: unknown }[] } | undefined;
  if (!h || typeof h !== "object") return null;
  const stages: Record<string, number> = {};
  for (const [k, v] of Object.entries(h.stages ?? {})) if (typeof v === "number" && v > 0) stages[k] = v;
  const bosses: Record<string, { attempts: number; seconds: number }> = {};
  for (const b of Array.isArray(h.bosses) ? h.bosses : []) {
    if (typeof b?.ref === "string" && typeof b.tries === "number" && typeof b.seconds === "number") bosses[b.ref] = { attempts: b.tries, seconds: b.seconds };
  }
  return Object.keys(stages).length || Object.keys(bosses).length ? { stages, bosses } : null;
}

function parsed(game: string, version: number | null, text: string, from: string, file: string | null): LoadedGame {
  const raw = JSON.parse(text) as { spec?: unknown; balance?: Record<string, number>; human?: unknown };
  return { game, version, spec: parseSpec(raw.spec ?? raw), balance: raw.balance ?? {}, bot: botTimes(raw.human), from, file };
}

async function fromFolder(game: string, folder: string, wanted: number | null): Promise<LoadedGame | null> {
  const root = join(folder, "files", "games", game);
  const names = await diskFs.list(root);
  const versions = names.flatMap((n) => (/^v\d+$/.test(n) ? [Number(n.slice(1))] : [])).sort((a, b) => b - a);
  const version = wanted !== null && versions.includes(wanted) ? wanted : versions[0];
  if (version === undefined) return null;
  const file = join(root, `v${version}`, "bundle.json");
  const text = await diskFs.read(file);
  return text === null ? null : parsed(game, version, text, `the local data folder ${folder}`, file);
}

async function answer(url: URL): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url.origin}${url.pathname} answered ${res.status}`);
  return res;
}

async function fromSite(game: string, base: string): Promise<LoadedGame> {
  const root = new URL(base.endsWith("/") ? base : `${base}/`);
  const about = (await (await answer(new URL(`api/games/${game}`, root))).json()) as { game?: { specUrl?: string; version?: number } };
  if (!about.game?.specUrl) throw new Error(`${root.origin} knows no published game ${game}`);
  const text = await (await answer(new URL(about.game.specUrl, root))).text();
  return parsed(game, about.game.version ?? null, text, root.origin, null);
}

async function publishedApi(): Promise<string | null> {
  const text = await diskFs.read(join(REPO, "infra", "outputs.json"));
  const url = text === null ? undefined : (JSON.parse(text) as { apiUrl?: unknown }).apiUrl;
  return typeof url === "string" ? url : null;
}

export async function loadGame(game: string, source: BundleSource, wanted: number | null = null): Promise<LoadedGame> {
  if (!GAME_ID.test(game)) throw new Error("that is not a game id");
  if (source.bundle) return parsed(game, null, await readFile(source.bundle, "utf8"), source.bundle, source.bundle);
  if (source.data) {
    const local = await fromFolder(game, source.data, wanted);
    if (!local) throw new Error(`${source.data} holds no published version of ${game}`);
    return local;
  }
  if (source.base) return fromSite(game, source.base);
  const fixture = Object.prototype.hasOwnProperty.call(FIXTURES, game) ? FIXTURES[game] : undefined;
  if (fixture) return { game, version: null, spec: structuredClone(fixture), balance: {}, bot: null, from: "the fixture games of @gen/spec", file: null };
  const local = await fromFolder(game, process.env.DATA_DIR ?? join(REPO, ".data"), wanted);
  if (local) return local;
  const api = await publishedApi();
  if (!api) throw new Error(`no bundle of ${game} found; name one with ${BUNDLE_USAGE}`);
  return fromSite(game, api);
}

export function catalogOf(loaded: LoadedGame, version: number, world: BuiltWorld = buildWorld(loaded.spec, loaded.spec.meta.seed)): BriefCatalog {
  const areas = Object.fromEntries(Object.entries(world.areas).map(([id, a]) => [id, { region: a.regionId, w: a.w, h: a.h }]));
  return briefCatalog(loaded.spec, { game: loaded.game, version, areas, bot: loaded.bot });
}


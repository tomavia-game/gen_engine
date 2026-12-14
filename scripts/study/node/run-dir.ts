/**
 * One study run folder (`study-runs/<round>/<slug>/`, written by make.mjs) as the Node
 * steps read it: the shipped bundle, the ids from the job, and the seed the play page uses.
 *
 * The play page (`apps/web/components/play/PlayClient.tsx`) mounts the runtime's GamePlayer
 * with `spec`, `assets` and `balance` from the bundle and no `seed`, so the controller uses
 * `spec.meta.seed` (`packages/runtime/src/player/controller.ts`). The bots play that seed
 * with the bundle's balance multipliers: the world and numbers people play.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { parseSpec, type GameBundle, type GameSpec, type ResolvedAssets } from "../../../packages/spec/src/index.ts";

export interface RunDir {
  dir: string;
  slug: string;
  spec: GameSpec;
  /** The spec exactly as stored (the browser hashes this for its save slot). */
  rawSpec: unknown;
  assets: ResolvedAssets;
  balance: Record<string, number>;
  /** The seed the live play page builds the world from (spec.meta.seed). */
  seed: number;
  gameId: string;
  jobId: string;
  /** "draft" until published (the runtime's save slot version). */
  version: string;
  /** The sheet's genre answer, when make.mjs recorded one. */
  genre: string;
  prompt: string;
  cost?: number;
  changes: string[];
}

const readJson = <T>(file: string): T | undefined => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : undefined);

export function loadRun(dirArg: string): RunDir {
  const dir = resolve(dirArg);
  const raw = readJson<Partial<GameBundle> & { bundle?: GameBundle }>(join(dir, "bundle.json"));
  if (!raw) throw new Error(`${dir}/bundle.json not found`);
  const b = (raw.bundle ?? raw) as Partial<GameBundle>;
  const rawSpec = b.spec ?? raw;
  const spec = parseSpec(rawSpec);
  const assets: ResolvedAssets = (b.assets as ResolvedAssets | undefined) ?? readJson<ResolvedAssets>(join(dir, "assets.json")) ?? { base: "", slots: {}, assets: {} };
  const state = readJson<{ jobId?: string; gameId?: string; answers?: Record<string, string>; cost?: { usd?: number }; changes?: string[] }>(join(dir, "state.json")) ?? {};
  const game = readJson<{ id?: string; published?: boolean; version?: number }>(join(dir, "game.json")) ?? {};
  const job = readJson<{ id?: string; prompt?: string; changes?: string[] }>(join(dir, "job.json")) ?? {};
  return {
    dir,
    slug: basename(dir),
    spec,
    rawSpec,
    assets,
    balance: b.balance ?? {},
    seed: spec.meta.seed,
    gameId: game.id ?? state.gameId ?? "",
    jobId: state.jobId ?? job.id ?? "",
    version: game.published ? String(game.version ?? 0) : "draft",
    genre: state.answers?.genre ?? "",
    prompt: job.prompt ?? "",
    cost: state.cost?.usd,
    changes: state.changes ?? job.changes ?? [],
  };
}

/** `--name value` and `--flag` from argv. */
export function argv(args = process.argv.slice(2)) {
  const opt = (name: string): string | undefined => {
    const i = args.indexOf(`--${name}`);
    const v = i >= 0 ? args[i + 1] : undefined;
    return v && !v.startsWith("--") ? v : undefined;
  };
  const flag = (name: string) => args.includes(`--${name}`);
  const valued = new Set<number>();
  args.forEach((a, i) => { if (a.startsWith("--") && args[i + 1] && !args[i + 1]!.startsWith("--") && opt(a.slice(2)) === args[i + 1]) valued.add(i + 1); });
  const positional = args.filter((a, i) => !a.startsWith("--") && !valued.has(i));
  return { opt, flag, positional };
}

/** The game's kind in a few words, for headings. */
export function kindOf(spec: GameSpec): string {
  if (spec.open) return `open world (${spec.open.family})`;
  const layouts = [...new Set(spec.regions.map((r) => r.layout))].join(", ");
  return `${spec.meta.view}-view regional (${layouts})`;
}

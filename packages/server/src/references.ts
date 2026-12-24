import type { GameBundle, ReferenceCard } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { versionKeys } from "./keys";

export const BACKFILL_SCAN = 60;
export const BACKFILL_PER_LOAD = 4;

export const UNBUILDABLE_TTL_S = 7 * 86_400;
const unbuildable = (gameId: string, version: number) => `refskip:${gameId}:v${version}`;

export const UPGRADE_LOOKS = 40;

export const REFERENCE_GAMES_SCAN = 1000;
export const ORPHAN_CHECKS = 40;

export interface LibraryLoad {
  published: number;
  stored: number;
  cards: number;
  written: number;
  missing: number;
  upgraded?: number;
}

export interface LoadOptions {
  stats?: (s: LibraryLoad) => void;
  upkeep?: (work: Promise<void>) => void;
}

export async function loadReferenceCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>, opts: LoadOptions = {}): Promise<ReferenceCard[]> {
  const { storage, pipeline } = deps;
  const { stats } = opts;
  const [stored, listed] = await Promise.all([storage.listReferences(), storage.listPublishedGames(REFERENCE_GAMES_SCAN)]);
  const published = listed.filter((g) => !g.variant);
  const live = new Set(published.map((g) => g.id));
  const cards: ReferenceCard[] = [];
  let checks = 0;
  for (const card of stored) {
    if (live.has(card.gameId)) cards.push(card);
    else if (listed.length >= REFERENCE_GAMES_SCAN && checks < ORPHAN_CHECKS) {
      checks++;
      const game = await storage.getGame(card.gameId);
      if (game?.published && !game.variant) cards.push(card);
    }
  }
  const have = new Set(stored.map((c) => c.gameId));
  const mark = (gameId: string, version: number) => storage.addToCounter(unbuildable(gameId, version), 1, UNBUILDABLE_TTL_S).then(() => undefined, () => undefined);
  const tell = (written: number, upgraded = 0) => stats?.({ published: published.length, stored: stored.length, cards: cards.length, written, missing: published.filter((g) => !have.has(g.id)).length - written, ...(upgraded ? { upgraded } : {}) });
  if (!pipeline.buildReference) {
    tell(0);
    return cards;
  }
  let made = 0;
  for (const game of published.slice(0, BACKFILL_SCAN)) {
    if (made >= BACKFILL_PER_LOAD) break;
    if (have.has(game.id)) continue;
    try {
      if ((await storage.getCounter(unbuildable(game.id, game.version))) > 0) continue;
      const bytes = (await storage.getFile(versionKeys(game.id, game.version).bundle)) ?? (await storage.getFile(game.draftKey));
      if (!bytes) {
        await mark(game.id, game.version);
        continue;
      }
      let built: ReferenceCard;
      try {
        built = await pipeline.buildReference(JSON.parse(new TextDecoder().decode(bytes)) as GameBundle, env);
      } catch (err) {
        console.error(`[gen/server] could not build a reference card for game ${game.id}`, err);
        await mark(game.id, game.version);
        continue;
      }
      const now = await storage.getGame(game.id);
      if (!now?.published) continue;
      const card: ReferenceCard = { ...built, gameId: game.id, version: now.version, at: Date.now(), mature: !!now.mature || built.mature };
      await storage.putReference(card);
      cards.push(card);
      made++;
    } catch (err) {
      console.error(`[gen/server] could not write a reference card for game ${game.id}; a later job tries again`, err);
    }
  }
  tell(made);
  const todo = cards.filter((c) => c.what.subject === undefined);
  const budget = Math.max(0, BACKFILL_PER_LOAD - made);
  if (opts.upkeep && todo.length && budget) {
    opts.upkeep(
      upgradeCards(deps, env, todo, budget, published).then(
        (upgraded) => tell(made, upgraded),
        (err) => console.error("[gen/server] the reference library's upkeep failed", err),
      ),
    );
  }
  return cards;
}

export async function upgradeCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>, todo: ReferenceCard[], budget: number, published: { id: string; version: number; draftKey: string; published?: boolean }[] = []): Promise<number> {
  const { storage, pipeline } = deps;
  if (!pipeline.buildReference) return 0;
  let upgraded = 0;
  let attempts = 0;
  for (const card of todo.slice(0, UPGRADE_LOOKS)) {
    if (attempts >= budget) break;
    try {
      const game = published.find((g) => g.id === card.gameId) ?? (await storage.getGame(card.gameId));
      if (!game?.published) continue;
      if ((await storage.getCounter(unbuildable(game.id, game.version))) > 0) continue;
      attempts++;
      const mark = () => storage.addToCounter(unbuildable(game.id, game.version), 1, UNBUILDABLE_TTL_S).then(() => undefined, () => undefined);
      const bytes = (await storage.getFile(versionKeys(game.id, game.version).bundle)) ?? (await storage.getFile(game.draftKey));
      if (!bytes) {
        await mark();
        continue;
      }
      let built: ReferenceCard;
      try {
        built = await pipeline.buildReference(JSON.parse(new TextDecoder().decode(bytes)) as GameBundle, env, card);
      } catch (err) {
        console.error(`[gen/server] could not bring the reference card of game ${card.gameId} up to date`, err);
        await mark();
        continue;
      }
      if (built.what.subject === undefined) {
        await mark();
        continue;
      }
      if (await storage.putReferenceIf({ ...card, what: built.what }, card)) upgraded++;
    } catch (err) {
      console.error(`[gen/server] could not bring the reference card of game ${card.gameId} up to date; a later job tries again`, err);
    }
  }
  return upgraded;
}

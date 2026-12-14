/**
 * The reference library as the pipeline sees it: every stored card, plus cards made on
 * the spot for published games that have none (games published before cards existed).
 *
 * The back-fill is lazy and bounded: each job that loads the library writes cards for at
 * most BACKFILL_PER_LOAD such games, newest first, from their published bundles. A game
 * that cannot be read is skipped and tried again by a later job. Unpublished drafts never
 * get a card.
 */
import type { GameBundle, ReferenceCard } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { versionKeys } from "./keys";

export const BACKFILL_SCAN = 60;
export const BACKFILL_PER_LOAD = 4;

/** Published games read to decide which cards still have a game. */
export const REFERENCE_GAMES_SCAN = 1000;
/** Cards outside that listing are checked one by one, at most this many per load; the rest are left out. */
export const ORPHAN_CHECKS = 40;

/**
 * Removing a game is how harmful content is taken down, so a card must never outlive its
 * game: a card whose game is gone or not published is left out of every load (its set-ups,
 * art and names reach no prompt), and a card is written for an older game only after
 * checking, at the moment of writing, that the game is still there and published.
 */
export async function loadReferenceCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>): Promise<ReferenceCard[]> {
  const { storage, pipeline } = deps;
  const [stored, published] = await Promise.all([storage.listReferences(), storage.listPublishedGames(REFERENCE_GAMES_SCAN)]);
  const live = new Set(published.map((g) => g.id));
  const cards: ReferenceCard[] = [];
  let checks = 0;
  for (const card of stored) {
    if (live.has(card.gameId)) cards.push(card);
    else if (published.length >= REFERENCE_GAMES_SCAN && checks < ORPHAN_CHECKS) {
      // More games than one listing holds: ask for this one. Beyond the budget a card is left out, never trusted.
      checks++;
      if ((await storage.getGame(card.gameId))?.published) cards.push(card);
    }
  }
  if (!pipeline.buildReference) return cards;
  const have = new Set(stored.map((c) => c.gameId));
  let made = 0;
  for (const game of published.slice(0, BACKFILL_SCAN)) {
    if (made >= BACKFILL_PER_LOAD) break;
    if (have.has(game.id)) continue;
    try {
      const bytes = (await storage.getFile(versionKeys(game.id, game.version).bundle)) ?? (await storage.getFile(game.draftKey));
      if (!bytes) continue;
      const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
      const built = await pipeline.buildReference(bundle, env);
      // Building takes a moment (an embedding call): the game may have been removed meanwhile.
      const now = await storage.getGame(game.id);
      if (!now?.published) continue;
      const card: ReferenceCard = { ...built, gameId: game.id, version: now.version, at: Date.now(), mature: !!now.mature || built.mature };
      await storage.putReference(card);
      cards.push(card);
      made++;
    } catch (err) {
      console.error(`[gen/server] could not write a reference card for game ${game.id}`, err);
    }
  }
  return cards;
}

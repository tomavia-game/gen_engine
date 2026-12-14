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

export async function loadReferenceCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>): Promise<ReferenceCard[]> {
  const { storage, pipeline } = deps;
  const cards = await storage.listReferences();
  if (!pipeline.buildReference) return cards;
  const have = new Set(cards.map((c) => c.gameId));
  let made = 0;
  for (const game of await storage.listPublishedGames(BACKFILL_SCAN)) {
    if (made >= BACKFILL_PER_LOAD) break;
    if (have.has(game.id)) continue;
    try {
      const bytes = (await storage.getFile(versionKeys(game.id, game.version).bundle)) ?? (await storage.getFile(game.draftKey));
      if (!bytes) continue;
      const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
      const built = await pipeline.buildReference(bundle, env);
      const card: ReferenceCard = { ...built, gameId: game.id, version: game.version, at: Date.now(), mature: !!game.mature || built.mature };
      await storage.putReference(card);
      cards.push(card);
      made++;
    } catch (err) {
      console.error(`[gen/server] could not write a reference card for game ${game.id}`, err);
    }
  }
  return cards;
}

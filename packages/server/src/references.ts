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

/**
 * A game whose card could not be built (a bundle from an older engine, a missing file) is not tried
 * again by every job: it is marked for this long, then tried once more.
 */
export const UNBUILDABLE_TTL_S = 7 * 86_400;
const unbuildable = (gameId: string) => `refskip:${gameId}`;

/**
 * A new version is a new bundle: whatever made the old one's card unbuildable may be gone, so a
 * publish clears the mark (publish.ts) and the next job that reads the library tries again.
 */
export async function clearUnbuildable(storage: ServerDeps["storage"], gameId: string): Promise<void> {
  const n = await storage.getCounter(unbuildable(gameId));
  if (n > 0) await storage.addToCounter(unbuildable(gameId), -n, UNBUILDABLE_TTL_S);
}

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
/** What one load found and did, for the job's build record and log line (ids and counts only). */
export interface LibraryLoad {
  /** Published games the listing returned. */
  published: number;
  /** Cards in storage before this load. */
  stored: number;
  /** Cards handed to the pipeline (stored cards whose game is still published, plus those written now). */
  cards: number;
  /** Cards written by this load for published games that had none. */
  written: number;
  /** Published games still without a card after this load (not yet reached, marked unbuildable, or failed now). */
  missing: number;
  /** Older cards whose subject this load labelled or rebuilt from the game's text (absent when none). */
  upgraded?: number;
}

export async function loadReferenceCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>, stats?: (s: LibraryLoad) => void): Promise<ReferenceCard[]> {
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
  const have = new Set(stored.map((c) => c.gameId));
  const mark = (gameId: string) => storage.addToCounter(unbuildable(gameId), 1, UNBUILDABLE_TTL_S).then(() => undefined, () => undefined);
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
      if ((await storage.getCounter(unbuildable(game.id))) > 0) continue;
      const bytes = (await storage.getFile(versionKeys(game.id, game.version).bundle)) ?? (await storage.getFile(game.draftKey));
      if (!bytes) {
        await mark(game.id);
        continue;
      }
      // Only a card that cannot be BUILT marks its game (a bundle from an older engine, a broken file).
      // A storage call that fails (a throttled read, a write refused) says nothing about the game:
      // it is logged and the next job tries again.
      let built: ReferenceCard;
      try {
        built = await pipeline.buildReference(JSON.parse(new TextDecoder().decode(bytes)) as GameBundle, env);
      } catch (err) {
        console.error(`[gen/server] could not build a reference card for game ${game.id}`, err);
        await mark(game.id);
        continue;
      }
      // Building takes a moment (an embedding call): the game may have been removed meanwhile.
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
  // Cards written before a card said where its subject came from (`what.subject`): each is looked at once, by
  // the pipeline, against its game's bundle. A subject from the creator's request is kept and labelled; one
  // from look tags is replaced by the game's own text, so the game can be a reference (reference/card.ts).
  // Same budget as the back-fill; nothing here marks a game, and a failure leaves the card as it was.
  let upgraded = 0;
  for (let i = 0; i < cards.length && made + upgraded < BACKFILL_PER_LOAD; i++) {
    const card = cards[i]!;
    if (card.what.subject !== undefined) continue;
    try {
      const game = published.find((g) => g.id === card.gameId) ?? (await storage.getGame(card.gameId));
      if (!game?.published) continue;
      const bytes = await storage.getFile(versionKeys(game.id, game.version).bundle);
      if (!bytes) continue;
      const built = await pipeline.buildReference(JSON.parse(new TextDecoder().decode(bytes)) as GameBundle, env, card);
      if (built.what.subject === undefined) continue;
      const next: ReferenceCard = { ...card, what: built.what };
      // The card may have been replaced by a publish meanwhile: only the one that was read is rewritten.
      const now = await storage.getReference(card.gameId);
      if (!now || now.version !== card.version || now.what.subject !== undefined) continue;
      await storage.putReference(next);
      cards[i] = next;
      upgraded++;
    } catch (err) {
      console.error(`[gen/server] could not bring the reference card of game ${card.gameId} up to date; a later job tries again`, err);
    }
  }
  tell(made, upgraded);
  return cards;
}

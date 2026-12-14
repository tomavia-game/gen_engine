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
/**
 * Keyed by game and version: a new version is a new bundle and starts unmarked by construction,
 * so nothing ever has to clear a mark.
 */
const unbuildable = (gameId: string, version: number) => `refskip:${gameId}:v${version}`;

/** Unlabelled cards one load's upkeep looks at, at most, to find the few it attempts. */
export const UPGRADE_LOOKS = 40;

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
  /** Older cards whose subject this load's upkeep labelled or rebuilt from the game's text (absent when none). */
  upgraded?: number;
}

export interface LoadOptions {
  /** Told what the load found when the cards are handed over, and again when the upkeep ends (then with `upgraded`). */
  stats?: (s: LibraryLoad) => void;
  /**
   * Handed the upkeep that goes on after the cards were returned (upgradeCards). It never rejects.
   * The caller must wait for it before its process may stop (jobs/run.ts does, with a limit); a
   * caller that passes nothing gets no upkeep.
   */
  upkeep?: (work: Promise<void>) => void;
}

export async function loadReferenceCards(deps: Pick<ServerDeps, "storage" | "pipeline">, env: Record<string, string | undefined>, opts: LoadOptions = {}): Promise<ReferenceCard[]> {
  const { storage, pipeline } = deps;
  const { stats } = opts;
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
      // Only a card that cannot be BUILT marks its game (a bundle from an older engine, a broken file).
      // A storage call that fails (a throttled read, a write refused) says nothing about the game:
      // it is logged and the next job tries again.
      let built: ReferenceCard;
      try {
        built = await pipeline.buildReference(JSON.parse(new TextDecoder().decode(bytes)) as GameBundle, env);
      } catch (err) {
        console.error(`[gen/server] could not build a reference card for game ${game.id}`, err);
        await mark(game.id, game.version);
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
  tell(made);
  // The upkeep starts only now and is not waited for here: the run waits a few seconds for these cards
  // (and for the names taken from them), and an upgrade can take that long by itself. This job compares
  // against the cards as stored; the next job gets the upgraded ones.
  const todo = cards.filter((c) => c.what.subject === undefined);
  const budget = Math.max(0, BACKFILL_PER_LOAD - made);
  if (opts.upkeep && todo.length && budget) {
    opts.upkeep(
      upgradeCards(deps, env, todo, budget, published).then(
        (upgraded) => {
          // Logged here too: a plan's invocation reads the library and writes no build record.
          console.log(`[gen/server] reference library upkeep: ${upgraded} older ${upgraded === 1 ? "card" : "cards"} brought up to date, ${todo.length} had no label`);
          tell(made, upgraded);
        },
        (err) => console.error("[gen/server] the reference library's upkeep failed", err),
      ),
    );
  }
  return cards;
}

/**
 * Cards written before a card said where its subject came from (`what.subject`) are brought up to
 * date: the pipeline looks at each against its game's bundle, labels a subject that came from the
 * creator's request and replaces one that came from look tags with the game's own text, so the game
 * can be a reference (pipeline reference/card.ts).
 *
 * Bounded: at most `budget` cards are attempted, and an attempt counts whatever comes of it; at
 * most UPGRADE_LOOKS cards are looked at to find them (a marked card costs one small read and no
 * attempt, so marked cards never keep the others waiting). A card that cannot be upgraded (no bundle, or the builder throws) is marked like an
 * unbuildable game and left alone for UNBUILDABLE_TTL_S, not tried by every job. A storage call that
 * fails marks nothing. The write is conditional on the stored card still being the one that was
 * read: a publish that wrote a newer card meanwhile wins.
 *
 * Returns how many cards were rewritten.
 */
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
      // A builder that does not label its card (an older pipeline) would be asked again by every job: mark it instead.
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

/**
 * The one way a version of a game is published (docs/FEEDBACK.md, "Where the streams meet", 1).
 *
 * `publishVersion` takes a game and a finished bundle and makes the next published
 * version: the versioned copy on the CDN, the game record, the gallery listing and the
 * reference card. Everything that creates a version calls it: job completion (every
 * finished game goes to the gallery), a revision, a creator's saved controls, a re-balance.
 *
 * Version numbers are unique under concurrency. The record is the lock: a version is
 * claimed with a write that is conditional on the record's write counter (nobody wrote the
 * record since this publish read it), and only the claimant
 * writes `games/<id>/v<n>/`, so an immutable version file is never written twice. The
 * claim points at the content-addressed draft copy (already stored, immutable), so the
 * record is playable at every instant; a second write then moves it to the versioned URLs.
 */
import type { GameBundle, MatureTheme, ModelChoice, ReferenceCard } from "@gen/spec";
import { updateGame } from "./games";
import { draftKeys, versionKeys } from "./keys";
import { clearUnbuildable } from "./references";
import { IMMUTABLE, type Storage, type StoredGame } from "./storage/types";

/** Why a version was made. Kept in the record's history. */
export type PublishReason = "created" | "revised" | "controls" | "rebalanced" | "manual" | "backfill";

/** What the first version of a game needs beyond the bundle. Ignored when the game already exists. */
export interface PublishCreate {
  jobId: string;
  /** sha256 hex of the creator's edit token. */
  editTokenHash: string;
  /** Which text models wrote the game (the job's choice). Kept for the game's life. */
  model?: ModelChoice;
}

/** Reasons that put an old private draft into the gallery. Every other reason changes the draft and leaves it private. */
const PUBLISHES_A_DRAFT: ReadonlySet<PublishReason> = new Set<PublishReason>(["manual", "backfill"]);

export interface PublishInput {
  gameId: string;
  /** The finished bundle: verified by the bots, assets resolved. It is stored as given. */
  bundle: GameBundle;
  reason: PublishReason;
  /** Required when the game has no record yet (job completion). */
  create?: PublishCreate;
  /**
   * The version the caller started from (the record's `version` when it read the bundle
   * it changed). When the stored game has moved on, nothing is written and the call
   * throws PublishError("stale"), so two writers (a controls save made while a revision
   * runs) cannot silently overwrite each other: the later one reads again and decides.
   * Leave it out only when the bundle does not derive from an earlier one (job completion).
   */
  expectedVersion?: number;
  /** The share picture. Absent: the record keeps the one it has. */
  thumbUrl?: string;
  /**
   * Set when the version was made with the creator's 18+ confirmation: the record gets the
   * mature tag and the play page its notice. Absent: the record keeps what it has. A game
   * never loses the tag through a later version.
   */
  mature?: { themes: MatureTheme[] };
  /**
   * The reference card of this version from the pipeline (PipelineOutput.reference). Its
   * gameId, version, time and mature flag are set here. Absent: the stored card is kept and
   * only its version and balance are brought up to date (a controls change or a re-balance
   * does not change what the game is made of).
   */
  reference?: ReferenceCard;
}

export interface PublishResult {
  /**
   * True when the game was an old private draft (made before automatic publishing, never
   * published) and stays one: its bundle was replaced in place, the version is still 0 and
   * it is not in the gallery. Only reasons "manual" and "backfill" publish such a draft.
   */
  draft?: boolean;
  /** The record as stored now. Its version is higher than `version` only when another publish followed at once. */
  game: StoredGame;
  version: number;
  /** The card stored for this version, when there is one. */
  reference?: ReferenceCard;
}

export class PublishError extends Error {
  constructor(
    readonly code: "not_found" | "contended" | "stale",
    message: string,
  ) {
    super(message);
  }
}

/** How many history entries a record keeps. */
export const PUBLISH_HISTORY = 20;
/** Attempts at claiming a version before giving up; each loss means another publish won. */
const MAX_ATTEMPTS = 8;

const JSON_OPTS = { contentType: "application/json", cacheControl: IMMUTABLE };

export async function publishVersion(deps: { storage: Storage }, input: PublishInput): Promise<PublishResult> {
  const { storage } = deps;
  const { bundle, gameId } = input;
  const enc = new TextEncoder();
  const bundleBytes = enc.encode(JSON.stringify(bundle));
  const assetsBytes = enc.encode(JSON.stringify(bundle.assets));

  // The content-addressed copy: safe to write from any number of racing publishes.
  const draft = draftKeys(gameId, bundleBytes);
  await storage.putFile(draft.bundle, bundleBytes, JSON_OPTS);
  await storage.putFile(draft.assets, assetsBytes, JSON_OPTS);

  const meta = bundle.spec.meta;
  let claimed: StoredGame | undefined;
  for (let attempt = 0; attempt < MAX_ATTEMPTS && !claimed; attempt++) {
    const cur = await storage.getGame(gameId);
    if (!cur && !input.create) throw new PublishError("not_found", `Game ${gameId} does not exist and no creation details were given.`);
    if (cur && input.expectedVersion !== undefined && cur.version !== input.expectedVersion) {
      throw new PublishError("stale", `Game ${gameId} is at version ${cur.version}, not ${input.expectedVersion}: it changed since this change was started.`);
    }
    const now = Date.now();
    // The one place that decides whether an old private draft stays private.
    if (cur && !cur.published && !PUBLISHES_A_DRAFT.has(input.reason)) {
      const kept: StoredGame = {
        ...cur, title: meta.title, tagline: meta.tagline, synopsis: meta.synopsis, view: meta.view, render: meta.render,
        specUrl: storage.publicUrl(draft.bundle), assetsUrl: storage.publicUrl(draft.assets), thumbUrl: input.thumbUrl ?? cur.thumbUrl,
        ...(input.mature ? { mature: true as const, themes: meta.themes?.length ? meta.themes : input.mature.themes } : {}),
        ...(bundle.spec.open ? { open: true } : {}),
        draftKey: draft.bundle, draftAssetsKey: draft.assets, updatedAt: now, check: undefined,
      };
      if (await storage.putGameIf(kept, cur)) return { game: kept, version: cur.version, draft: true };
      continue;
    }
    const version = (cur?.version ?? 0) + 1;
    const mature = input.mature ? { mature: true as const, themes: meta.themes?.length ? meta.themes : input.mature.themes } : cur?.mature ? { mature: true as const, themes: cur.themes ?? [] } : {};
    const next: StoredGame = {
      // Server-only fields other features keep on the record (a revision count, for one) survive every publish.
      ...(cur ?? {}),
      id: gameId,
      title: meta.title,
      tagline: meta.tagline,
      synopsis: meta.synopsis,
      view: meta.view,
      render: meta.render,
      version,
      specUrl: storage.publicUrl(draft.bundle),
      assetsUrl: storage.publicUrl(draft.assets),
      thumbUrl: input.thumbUrl ?? cur?.thumbUrl ?? "",
      published: true,
      createdAt: cur?.createdAt ?? now,
      ...mature,
      ...(bundle.spec.open ? { open: true } : {}),
      // The difficulty the game was made and playtested for (stream G): the card and the play page show it.
      ...(meta.difficulty ? { difficulty: meta.difficulty } : {}),
      editTokenHash: cur?.editTokenHash ?? input.create!.editTokenHash,
      jobId: cur?.jobId ?? input.create!.jobId,
      draftKey: draft.bundle,
      draftAssetsKey: draft.assets,
      ...(cur?.model ?? input.create?.model ? { model: cur?.model ?? input.create?.model } : {}),
      // A controls save plays the same content as the version before it (GameRecord.contentVersion).
      contentVersion: input.reason === "controls" && cur ? (cur.contentVersion ?? cur.version) : version,
      publishedAt: cur?.publishedAt ?? now,
      updatedAt: now,
      // A check describes the version it was made for; a new version starts unchecked.
      check: undefined,
      history: [...(cur?.history ?? []), { version, at: now, reason: input.reason }].slice(-PUBLISH_HISTORY),
    };
    if (await storage.putGameIf(next, cur)) claimed = next;
  }
  if (!claimed) throw new PublishError("contended", `Could not publish game ${gameId}: other versions kept being published at the same time.`);

  // Only the claimant of version n reaches this point for n. From here the game is published and playable
  // (the record points at the stored draft copy), so nothing below may fail the caller: a job that failed
  // after its game went public would leave a game nobody was told about. A step that fails is logged and
  // the record stays on the draft copy, which is the same bundle.
  const keys = versionKeys(gameId, claimed.version);
  let current: StoredGame = claimed;
  try {
    await storage.putFile(keys.bundle, bundleBytes, JSON_OPTS);
    await storage.putFile(keys.assets, assetsBytes, JSON_OPTS);
    // Move the record to the versioned URLs. Another writer may have touched the record since the claim (a
    // revision count, a newer version): the URLs are set on the newest record, and only while it is still this version.
    const urls = { specUrl: storage.publicUrl(keys.bundle), assetsUrl: storage.publicUrl(keys.assets) };
    current = (await updateGame(deps, gameId, (g) => (g.version === claimed!.version ? { ...g, ...urls } : null))) ?? { ...claimed, ...urls };
  } catch (err) {
    console.error(`[gen/server] game ${gameId} v${claimed.version}: published, but its versioned copy could not be settled`, err);
  }
  const settled: StoredGame = current.version === claimed.version ? current : claimed;

  const reference = await storeReference(storage, input, settled);
  return { game: current, version: settled.version, ...(reference ? { reference } : {}) };
}

/**
 * The card of the version just published. A failure here never fails the publish: the
 * game is out, and a card can be rebuilt from the bundle (scripts/reference-cards.ts).
 */
async function storeReference(storage: Storage, input: PublishInput, game: StoredGame): Promise<ReferenceCard | undefined> {
  // A new version is a new bundle: a mark that the old one's card could not be built no longer holds.
  await clearUnbuildable(storage, game.id).catch(() => undefined);
  try {
    const base = input.reference ?? (await storage.getReference(game.id));
    if (!base) return undefined;
    const card: ReferenceCard = {
      ...base,
      gameId: game.id,
      version: game.version,
      at: input.reference ? (game.updatedAt ?? Date.now()) : base.at,
      // The record decides: a game with the mature tag never yields a card without it.
      mature: !!game.mature || base.mature,
      ...(input.reference ? {} : { made: { ...base.made, balance: balanceByKind(input.bundle.balance, base.made.balance) } }),
    };
    // A newer version's card may already be stored when publishes race; keep the newest.
    const stored = await storage.getReference(game.id);
    if (stored && stored.version > card.version) return stored;
    await storage.putReference(card);
    return card;
  } catch (err) {
    console.error(`[gen/server] game ${game.id} v${game.version}: could not store its reference card`, err);
    return undefined;
  }
}

/** Refresh a kept card's balance from a new bundle: only keys the card already has (they carry no entity ids). */
function balanceByKind(balance: Record<string, number>, kept: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...kept };
  for (const k of Object.keys(kept)) if (typeof balance[k] === "number") out[k] = balance[k]!;
  return out;
}

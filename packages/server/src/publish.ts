import type { GameBundle, MatureTheme, ModelChoice, ReferenceCard, VariantMark } from "@gen/spec";
import { updateGame } from "./games";
import { draftKeys, versionKeys } from "./keys";
import { IMMUTABLE, type Storage, type StoredGame } from "./storage/types";

export type PublishReason = "created" | "revised" | "controls" | "rebalanced" | "manual" | "backfill" | "variant";

export interface PublishCreate {
  jobId: string;
  editTokenHash: string;
  model?: ModelChoice;
}

const PUBLISHES_A_DRAFT: ReadonlySet<PublishReason> = new Set<PublishReason>(["manual", "backfill", "variant"]);

export interface PublishInput {
  gameId: string;
  bundle: GameBundle;
  reason: PublishReason;
  create?: PublishCreate;
  expectedVersion?: number;
  thumbUrl?: string;
  mature?: { themes: MatureTheme[] };
  reference?: ReferenceCard;
  variant?: VariantMark;
  title?: string;
}

export interface PublishResult {
  draft?: boolean;
  game: StoredGame;
  version: number;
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

export const PUBLISH_HISTORY = 20;
const MAX_ATTEMPTS = 8;

const JSON_OPTS = { contentType: "application/json", cacheControl: IMMUTABLE };

export async function publishVersion(deps: { storage: Storage }, input: PublishInput): Promise<PublishResult> {
  const { storage } = deps;
  const { bundle, gameId } = input;
  const enc = new TextEncoder();
  const bundleBytes = enc.encode(JSON.stringify(bundle));
  const assetsBytes = enc.encode(JSON.stringify(bundle.assets));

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
    const title = input.title ?? (cur?.variant ? cur.title : meta.title);
    if (cur && !cur.published && !PUBLISHES_A_DRAFT.has(input.reason)) {
      const kept: StoredGame = {
        ...cur, title, tagline: meta.tagline, synopsis: meta.synopsis, view: meta.view, render: meta.render,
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
      ...(cur ?? {}),
      id: gameId,
      title,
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
      ...(meta.difficulty ? { difficulty: meta.difficulty } : {}),
      editTokenHash: cur?.editTokenHash ?? input.create!.editTokenHash,
      jobId: cur?.jobId ?? input.create!.jobId,
      draftKey: draft.bundle,
      draftAssetsKey: draft.assets,
      ...(cur?.model ?? input.create?.model ? { model: cur?.model ?? input.create?.model } : {}),
      contentVersion: input.reason === "controls" && cur ? (cur.contentVersion ?? cur.version) : version,
      publishedAt: cur?.publishedAt ?? now,
      updatedAt: now,
      check: undefined,
      history: [...(cur?.history ?? []), { version, at: now, reason: input.reason }].slice(-PUBLISH_HISTORY),
      ...(input.variant ? { variant: input.variant } : {}),
    };
    if (await storage.putGameIf(next, cur)) claimed = next;
  }
  if (!claimed) throw new PublishError("contended", `Could not publish game ${gameId}: other versions kept being published at the same time.`);

  const keys = versionKeys(gameId, claimed.version);
  let current: StoredGame = claimed;
  try {
    await storage.putFile(keys.bundle, bundleBytes, JSON_OPTS);
    await storage.putFile(keys.assets, assetsBytes, JSON_OPTS);
    const urls = { specUrl: storage.publicUrl(keys.bundle), assetsUrl: storage.publicUrl(keys.assets) };
    current = (await updateGame(deps, gameId, (g) => (g.version === claimed!.version ? { ...g, ...urls } : null))) ?? { ...claimed, ...urls };
  } catch (err) {
    console.error(`[gen/server] game ${gameId} v${claimed.version}: published, but its versioned copy could not be settled`, err);
  }
  const settled: StoredGame = current.version === claimed.version ? current : claimed;

  const reference = await storeReference(storage, input, settled);
  return { game: current, version: settled.version, ...(reference ? { reference } : {}) };
}

async function storeReference(storage: Storage, input: PublishInput, game: StoredGame): Promise<ReferenceCard | undefined> {
  if (game.variant) return undefined;
  try {
    const base = input.reference ?? (await storage.getReference(game.id));
    if (!base) return undefined;
    const card: ReferenceCard = {
      ...base,
      gameId: game.id,
      version: game.version,
      at: input.reference ? (game.updatedAt ?? Date.now()) : base.at,
      mature: !!game.mature || base.mature,
      ...(input.reference ? {} : { made: { ...base.made, balance: balanceByKind(input.bundle.balance, base.made.balance) } }),
    };
    const stored = await storage.getReference(game.id);
    if (stored && stored.version > card.version) return stored;
    await storage.putReference(card);
    return card;
  } catch (err) {
    console.error(`[gen/server] game ${game.id} v${game.version}: could not store its reference card`, err);
    return undefined;
  }
}

function balanceByKind(balance: Record<string, number>, kept: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...kept };
  for (const k of Object.keys(kept)) if (typeof balance[k] === "number") out[k] = balance[k]!;
  return out;
}

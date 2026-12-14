/**
 * POST /api/games/:id/controls (docs/feedback/streams/d-controls.md): the creator makes
 * their bindings the game's own. The newest bundle is loaded, only `spec.controls`
 * changes, and the result becomes the game's next version. No model call, no spend, and it
 * is not one of the game's revisions. The caller has checked the edit token.
 */
import { controlKind, type ControlsSpec, type GameBundle } from "@gen/spec";
import type { ServerDeps } from "../deps";
import { badRequest, conflict, notFound } from "../errors";
import { writeDraft } from "../jobs/host";
import { versionKeys } from "../keys";
import type { StoredGame } from "../storage/types";
import { parseControls } from "../validate";
// Stream F's publish function replaces the stub: change this import to "../publish" and delete the stub.
import { PublishError, publishVersion } from "./publish-stub";

export const CONTENDED_MESSAGE = "This game is being changed right now. Try again in a moment.";

/** The bundle players get now: the published version's, else the draft's. */
async function newestBundle(deps: ServerDeps, game: StoredGame): Promise<GameBundle> {
  const key = game.published && game.version > 0 ? versionKeys(game.id, game.version).bundle : game.draftKey;
  const bytes = await deps.storage.getFile(key);
  if (!bytes) throw notFound("That game's files could not be found.");
  return JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
}

/** The same bundle with `spec.controls` set, or removed when `controls` is undefined. Nothing else changes. */
export function withControls(bundle: GameBundle, controls: ControlsSpec | undefined): GameBundle {
  const spec = { ...bundle.spec };
  if (controls) spec.controls = controls;
  else delete spec.controls;
  return { ...bundle, spec };
}

export async function saveGameControls(deps: ServerDeps, game: StoredGame, value: unknown): Promise<StoredGame> {
  const bundle = await newestBundle(deps, game);
  if (value === undefined || value === null) throw badRequest("Send the controls to save (an empty object puts back the usual controls).");
  // An empty object is allowed: it removes the game's own controls.
  const controls = parseControls(value, controlKind(bundle.spec));
  const next = withControls(bundle, controls);

  if (!game.published) {
    // A draft stays a draft: rewrite it and point the record at it. This branch goes away
    // once stream F's automatic publishing (every finished game is version 1) is integrated.
    const keys = await writeDraft(deps, game.id, next);
    const draft: StoredGame = {
      ...game,
      specUrl: deps.storage.publicUrl(keys.bundle),
      assetsUrl: deps.storage.publicUrl(keys.assets),
      draftKey: keys.bundle,
      draftAssetsKey: keys.assets,
    };
    await deps.storage.putGame(draft);
    return draft;
  }

  try {
    return (await publishVersion(deps, { gameId: game.id, bundle: next, reason: "controls" })).game;
  } catch (err) {
    if (err instanceof PublishError) {
      throw err.code === "not_found" ? notFound("That game does not exist.") : conflict(CONTENDED_MESSAGE);
    }
    throw err;
  }
}

/**
 * Stand-in for stream F's one publish function (docs/FEEDBACK.md, "Where the streams meet",
 * 1). Same name, arguments, result and errors as F's `publishVersion` in
 * `packages/server/src/publish.ts`, so swapping to it is an import change in
 * `controls/save.ts` and this file is deleted. It does what the publish route does today:
 * the bundle and its assets go to `games/<id>/v<n>/`, and the record points at them.
 */
import type { GameBundle } from "@gen/spec";
import { versionKeys } from "../keys";
import { IMMUTABLE, type Storage, type StoredGame } from "../storage/types";

export class PublishError extends Error {
  constructor(
    readonly code: "not_found" | "contended",
    message: string,
  ) {
    super(message);
    this.name = "PublishError";
  }
}

export async function publishVersion(
  deps: { storage: Storage },
  input: { gameId: string; bundle: GameBundle; reason: "created" | "revised" | "controls" | "rebalanced" | "manual" },
): Promise<{ game: StoredGame; version: number }> {
  const { storage } = deps;
  const game = await storage.getGame(input.gameId);
  if (!game) throw new PublishError("not_found", "That game does not exist.");
  const version = game.version + 1;
  const keys = versionKeys(game.id, version);
  // F claims the version with a conditional write; the stub can only see that it is already taken.
  if (await storage.getFile(keys.bundle)) throw new PublishError("contended", "Another version is being published.");
  const opts = { contentType: "application/json", cacheControl: IMMUTABLE };
  const enc = new TextEncoder();
  await storage.putFile(keys.bundle, enc.encode(JSON.stringify(input.bundle)), opts);
  await storage.putFile(keys.assets, enc.encode(JSON.stringify(input.bundle.assets)), opts);
  const published: StoredGame = {
    ...game,
    version,
    specUrl: storage.publicUrl(keys.bundle),
    assetsUrl: storage.publicUrl(keys.assets),
    published: true,
    publishedAt: Date.now(),
  };
  await storage.putGame(published);
  return { game: published, version };
}

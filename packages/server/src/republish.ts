/**
 * Republishing a live game on the current build (design review 1, ruling 18;
 * docs/OPERATIONS.md, "Republishing a game").
 *
 * A stored game is verified again with today's engine (balance, and the human profile of
 * its difficulty) and, when that proves it, published as the game's next version with
 * reason "rebalanced" through publishVersion. A game that cannot be proved is left exactly
 * as it is. This is how a published game whose numbers turned out wrong is fixed in
 * place. It is an operator action run by scripts/republish.ts: no edit token is involved.
 */
import type { GameBundle } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { versionKeys } from "./keys";
import { PublishError, publishVersion } from "./publish";

export interface RepublishOutcome {
  id: string;
  title: string;
  outcome: "would_republish" | "republished" | "unchanged" | "not_proved" | "skipped";
  /** The new version, or why nothing was published. */
  note: string;
  /** What verification said, for the log. */
  notes: string[];
}

export async function republishGames(deps: Pick<ServerDeps, "storage" | "pipeline">, ids: string[], opts: { apply: boolean; env?: Record<string, string | undefined> }): Promise<RepublishOutcome[]> {
  const { storage, pipeline } = deps;
  const out: RepublishOutcome[] = [];
  for (const id of ids) {
    const row = { id, title: "", notes: [] as string[] };
    try {
      const game = await storage.getGame(id);
      if (!game) {
        out.push({ ...row, outcome: "skipped", note: "no such game" });
        continue;
      }
      row.title = game.title;
      if (!pipeline.reverify) {
        out.push({ ...row, outcome: "skipped", note: "this pipeline cannot re-verify a stored game" });
        continue;
      }
      const bytes = (game.published && game.version > 0 ? await storage.getFile(versionKeys(id, game.version).bundle) : null) ?? (await storage.getFile(game.draftKey));
      if (!bytes) {
        out.push({ ...row, outcome: "skipped", note: "its bundle is missing" });
        continue;
      }
      const before = new TextDecoder().decode(bytes);
      const res = await pipeline.reverify(JSON.parse(before) as GameBundle, opts.env ?? {});
      row.notes = res.notes.slice(0, 12);
      if (!res.ok || !res.bundle) {
        out.push({ ...row, outcome: "not_proved", note: "verification did not prove the game on this build; nothing was changed" });
        continue;
      }
      if (JSON.stringify(res.bundle) === JSON.stringify(JSON.parse(before))) {
        out.push({ ...row, outcome: "unchanged", note: "the game is already what this build would publish" });
        continue;
      }
      if (!opts.apply) {
        out.push({ ...row, outcome: "would_republish", note: "dry run" });
        continue;
      }
      // expectedVersion: a revision or a controls save made meanwhile wins, and this republish is skipped.
      const pub = await publishVersion(deps, { gameId: id, bundle: res.bundle, reason: "rebalanced", expectedVersion: game.version });
      out.push({ ...row, outcome: "republished", note: pub.draft ? "its private draft was replaced (the game is not published)" : `version ${pub.version}` });
    } catch (err) {
      const stale = err instanceof PublishError && err.code === "stale";
      out.push({ ...row, outcome: "skipped", note: stale ? "the game changed while it was being verified; run the request again" : String((err as Error).message).slice(0, 160) });
    }
  }
  return out;
}

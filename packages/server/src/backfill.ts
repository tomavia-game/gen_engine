/**
 * Publishing the drafts made before automatic publishing (docs/OPERATIONS.md, "Old drafts").
 *
 * Games finished before every game was published automatically stayed private unless
 * their creator published them. This puts them in the gallery through publishVersion,
 * one by one, as version 1. It is never run by a request: scripts/publish-drafts.ts runs
 * it, by default as a dry run that only lists what it would publish.
 */
import type { GameBundle } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { publishVersion } from "./publish";

export interface DraftOutcome {
  id: string;
  title: string;
  mature: boolean;
  outcome: "would_publish" | "published" | "skipped";
  /** Why a draft was skipped, or the new version. */
  note: string;
}

export async function publishDrafts(deps: Pick<ServerDeps, "storage">, opts: { apply: boolean; limit?: number; only?: string[] }): Promise<DraftOutcome[]> {
  const { storage } = deps;
  const out: DraftOutcome[] = [];
  for (const game of await storage.listDraftGames(opts.limit ?? 500)) {
    if (opts.only?.length && !opts.only.includes(game.id)) continue;
    const row = { id: game.id, title: game.title, mature: !!game.mature };
    try {
      const bytes = game.draftKey ? await storage.getFile(game.draftKey) : null;
      if (!bytes) {
        out.push({ ...row, outcome: "skipped", note: "its draft bundle is missing" });
        continue;
      }
      const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
      if (!bundle?.spec?.meta?.title) {
        out.push({ ...row, outcome: "skipped", note: "its draft bundle is not a game bundle" });
        continue;
      }
      if (!opts.apply) {
        out.push({ ...row, outcome: "would_publish", note: "dry run" });
        continue;
      }
      // The record keeps its mature tag and themes, its creator and its picture; no card is passed, so the
      // next job that loads the reference library writes one (references.ts).
      const res = await publishVersion(deps, { gameId: game.id, bundle, reason: "backfill" });
      out.push({ ...row, outcome: "published", note: `version ${res.version}` });
    } catch (err) {
      out.push({ ...row, outcome: "skipped", note: String((err as Error).message).slice(0, 160) });
    }
  }
  return out;
}

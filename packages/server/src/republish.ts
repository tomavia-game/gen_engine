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
import type { GameBundle, ReferenceCard } from "@gen/spec";
import type { ServerDeps } from "./deps";
import { updateGame } from "./games";
import { versionKeys } from "./keys";
import { readPlayData } from "./playData";
import { PublishError, publishVersion } from "./publish";

export interface RepublishOutcome {
  id: string;
  title: string;
  /**
   * unchanged: passes as it is. would_republish: passes with new balance or human numbers.
   * would_repair: passes only after the engine's own code repair of the stored spec (`repairs` says what
   * changed). republished: a new version was published (apply). not_proved: fails. skipped: could not be checked.
   */
  outcome: "would_republish" | "would_repair" | "republished" | "unchanged" | "not_proved" | "skipped";
  /** Brought to the current simulation version (opts.sim): what a player will notice, one plain line per rule. */
  simChanged?: string[];
  /** would_repair, or republished after a repair: what the code repair changed. */
  repairs?: string[];
  /**
   * A pass with conditions: the game verifies only with findings of newer checks carried as conditions it already
   * had, or only as stored because the code repairs of those checks made its playtest fail. The lines say which.
   * Absent for a plain pass and for a game that fails.
   */
  conditions?: string[];
  /** The version that was checked (absent when the game could not be read). A verdict is recorded only while the game is still at it. */
  version?: number;
  /** The new version, or why nothing was published. */
  note: string;
  /** What verification said, for the log. */
  notes: string[];
  /** A game that failed: the blocking verification issue codes, when the pipeline gives them. */
  codes?: string[];
  /** Seconds the verification of this game took. */
  seconds?: number;
}

/** The bundle as compared between builds: the human report's wall-clock time is not part of what the game is. */
function comparable(bundle: GameBundle): string {
  const human = bundle.human ? { ...(bundle.human as unknown as Record<string, unknown>) } : undefined;
  if (human) delete human.ms;
  return JSON.stringify({ ...bundle, ...(human ? { human } : {}) });
}

/**
 * The card of the republished version: what the game is made of and how it was proven are read
 * again from the new bundle (balance, the human verdict, the fights); what the game is (the axes and
 * keywords of the creator's request, the embedding) is kept from the stored card, because a stored
 * bundle does not hold the request. No card when the pipeline cannot build one or it fails.
 */
async function rebuiltCard(deps: Pick<ServerDeps, "storage" | "pipeline">, id: string, bundle: GameBundle, env: Record<string, string | undefined>): Promise<{ reference?: ReferenceCard }> {
  try {
    if (!deps.pipeline.buildReference) return {};
    // The pipeline decides what the new card says the game is: the stored card's subject when that came from the
    // creator's request, else the game's own text (reference/card.ts), so a republished game can be a reference.
    const stored = await deps.storage.getReference(id);
    return { reference: await deps.pipeline.buildReference(bundle, env, stored ?? undefined) };
  } catch (err) {
    console.error(`[gen/server] game ${id}: could not rebuild its reference card`, err);
    return {};
  }
}

/** The notes by which the pipeline's re-verification says a pass came with conditions (rebalance.ts reverifyOne and reverify). */
export const CONDITION_NOTE = /^Known conditions of this game\b|^The code repairs of the newer checks were not kept\b/;

/** What the list says of a pass whose code repairs were tried and dropped. */
export const REPAIRS_NOT_KEPT = "the code repairs of the newer checks were not kept (the playtest failed with them)";

/** How many published games `"all"` checks at most in one run. */
export const REPUBLISH_ALL_LIMIT = 200;

/**
 * `ids` is a list of game ids, or "all" for every published game (newest first, at most
 * REPUBLISH_ALL_LIMIT). Without `apply` this is the check mode: nothing is written, and each
 * game comes back as `unchanged` (it passes on this build as it is), `would_republish` (it
 * passes with different balance or human numbers), `not_proved` (it fails; `notes` say why)
 * or `skipped`.
 */
export async function republishGames(deps: Pick<ServerDeps, "storage" | "pipeline">, ids: string[] | "all", opts: { apply: boolean; env?: Record<string, string | undefined>; mark?: boolean; sim?: "current" }): Promise<RepublishOutcome[]> {
  const { storage, pipeline } = deps;
  // A game is brought to the current simulation version only by name, never in a check of every game.
  if (opts.sim && ids === "all") throw new Error('sim "current" goes with named games, never with "all"');
  if (ids === "all") ids = (await storage.listPublishedGames(REPUBLISH_ALL_LIMIT)).map((g) => g.id);
  const out: RepublishOutcome[] = [];
  for (const id of ids) {
    const row: { id: string; title: string; notes: string[]; version?: number } = { id, title: "", notes: [] };
    try {
      const game = await storage.getGame(id);
      if (!game) {
        out.push({ ...row, outcome: "skipped", note: "no such game" });
        continue;
      }
      row.title = game.title;
      // The version that is checked: the verdict belongs to it and to no later one.
      row.version = game.version;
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
      const t0 = Date.now();
      // The play data a build reads (playData.ts), so the check verifies with the same calibration.
      const res = await pipeline.reverify(JSON.parse(before) as GameBundle, opts.env ?? {}, { playData: () => readPlayData(storage) }, opts.sim ? { sim: opts.sim } : undefined);
      // A game that passes only with conditions it already had (pipeline rebalance.ts: the newer checks' findings
      // carried as known, or their code repairs not kept) passes, but the list must say so in its headline, not
      // only in a note: those notes come first, are never cut, and are kept apart as `conditions`.
      // By structure when the pipeline says so: `conditions` (the codes of the conditions the game already had,
      // listed and not repaired) and `repairsNotKept` (the newer checks' code repairs were tried and dropped because
      // the playtest failed with them). By the notes' opening words for a pipeline that gives neither.
      const r = res as { conditions?: unknown; repairsNotKept?: unknown };
      const structured = Array.isArray(r.conditions) || typeof r.repairsNotKept === "boolean";
      const codesGiven = Array.isArray(r.conditions) ? r.conditions.filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim().slice(0, 80)) : [];
      const sentences = res.notes.filter((n) => CONDITION_NOTE.test(n));
      const conditional = structured
        ? [...(codesGiven.length ? [`known conditions: ${codesGiven.join(", ")}`] : []), ...(r.repairsNotKept === true ? [REPAIRS_NOT_KEPT] : [])]
        : sentences.map((n) => n.replace(/\s+/g, " ").trim().slice(0, 300));
      // The pipeline's own sentences about it come first among the notes and are never cut.
      row.notes = [...sentences, ...res.notes.filter((n) => !CONDITION_NOTE.test(n))].slice(0, Math.max(12, sentences.length));
      if (res.ok && conditional.length) (row as { conditions?: string[] }).conditions = conditional;
      const codes = Array.isArray(res.codes) ? res.codes.filter((c): c is string => typeof c === "string" && /^[a-z][a-z0-9_.]{0,60}$/.test(c)).slice(0, 8) : [];
      if (!res.ok && codes.length) (row as { codes?: string[] }).codes = codes;
      (row as { seconds?: number }).seconds = Math.round((Date.now() - t0) / 1000);
      if (!res.ok || !res.bundle) {
        out.push({ ...row, outcome: "not_proved", note: "verification did not prove the game on this build; nothing was changed" });
        continue;
      }
      const simChanged = Array.isArray(res.simChanged) ? res.simChanged.filter((l): l is string => typeof l === "string" && !!l.trim()).map((l) => l.trim().slice(0, 200)).slice(0, 4) : [];
      if (simChanged.length) (row as { simChanged?: string[] }).simChanged = simChanged;
      const repairs = Array.isArray(res.repaired) ? res.repaired.filter((r): r is string => typeof r === "string").map((r) => r.replace(/\s+/g, " ").trim().slice(0, 200)).filter(Boolean).slice(0, 12) : [];
      if (repairs.length) (row as { repairs?: string[] }).repairs = repairs;
      if (comparable(res.bundle) === comparable(JSON.parse(before) as GameBundle)) {
        out.push({ ...row, outcome: "unchanged", note: "the game is already what this build would publish" });
        continue;
      }
      if (!opts.apply) {
        out.push({ ...row, outcome: repairs.length ? "would_repair" : "would_republish", note: repairs.length ? "passes after a code repair of the stored game; nothing was published" : "dry run" });
        continue;
      }
      // expectedVersion: a revision or a controls save made meanwhile wins, and this republish is skipped.
      const pub = await publishVersion(deps, { gameId: id, bundle: res.bundle, reason: "rebalanced", expectedVersion: game.version, ...(await rebuiltCard(deps, id, res.bundle, opts.env ?? {})) });
      out.push({ ...row, outcome: "republished", note: `${pub.draft ? "its private draft was replaced (the game is not published)" : `version ${pub.version}`}${repairs.length ? ", after a code repair" : ""}` });
    } catch (err) {
      const stale = err instanceof PublishError && err.code === "stale";
      out.push({ ...row, outcome: "skipped", note: stale ? "the game changed while it was being verified; run the request again" : String((err as Error).message).slice(0, 160) });
    }
  }
  // With `mark`, the verdict of a check is recorded on each game (never its bundle): the creator's page can then
  // say that a game no longer verifies. A republished game needs no mark: its new version starts unchecked.
  if (opts.mark && !opts.apply) {
    const VERDICT = { unchanged: "passes", would_republish: "new_numbers", would_repair: "repair", not_proved: "fails" } as const;
    for (const row of out) {
      const verdict = VERDICT[row.outcome as keyof typeof VERDICT];
      if (!verdict) continue;
      try {
        // Only on the version that was checked: a revision or a controls save published while the run went on
        // is a different game, and an old version's "fails" must never be shown on it.
        const checked = row.version;
        await updateGame(deps, row.id, (g) => (g.version !== checked ? null : { ...g, check: { version: g.version, at: Date.now(), verdict, ...(verdict === "fails" && row.codes?.length ? { codes: row.codes } : {}) } }));
      } catch (err) {
        console.error(`[gen/server] game ${row.id}: could not record its check`, err);
      }
    }
  }
  return out;
}

/**
 * The reference check during generation: load the published games' cards, score them against
 * the game being made, and build a pack from those close enough.
 *
 * Costs nothing when there is nothing to find: a host without `loadReferences`, one that
 * throws, or an empty library returns null before any model call. The query's concept is
 * embedded only when at least one card both has an embedding and passes the cheap offline
 * pre-filter (kind, view, the mature rule); when that call fails the offline score is used.
 */
import type { PipelineHost, ReferenceCard, ReferencePack } from "@gen/spec";
import { embedText } from "./embed";
import { buildPack } from "./pack";
import { queryOf } from "./query";
import { admissible } from "./similarity";
import { withPeople } from "./people";

export async function referenceCheck(input: {
  host: PipelineHost;
  axes: Record<string, string>;
  open?: string;
  prompt: string;
  mature: boolean;
  log?: (s: string) => void;
  timeoutMs?: number;
  /** Tests: a telemetry index in place of the bundled `telemetry/index.json`. */
  telemetry?: unknown;
  /** Tests: the fetch the embedding call uses. */
  fetch?: typeof fetch;
}): Promise<ReferencePack | null> {
  const log = input.log ?? (() => {});
  if (!input.host.loadReferences) return null;
  let cards: ReferenceCard[];
  try {
    cards = (await input.host.loadReferences()) ?? [];
  } catch (err) {
    log(`[references] could not load cards: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    return null;
  }
  if (!Array.isArray(cards) || !cards.length) return null;
  const query = queryOf(input);
  cards = withPeople(cards, input.telemetry);
  const usable = cards.filter((c) => c?.what && admissible(query, c));
  if (!usable.length) return null;
  if (usable.some((c) => c.what.embedding)) {
    const e = await embedText(input.host.env, query.what.concept, { timeoutMs: input.timeoutMs, fetch: input.fetch });
    if (e) query.what = { ...query.what, embedding: e };
    else log("[references] embedding failed; using axes and keywords");
  }
  const pack = buildPack(query, usable);
  log(pack ? `[references] ${pack.sources.length} close game(s): ${pack.sources.map((s) => `${s.gameId} ${s.score}`).join(", ")}` : `[references] none of ${cards.length} close enough`);
  return pack;
}

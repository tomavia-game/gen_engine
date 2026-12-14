/**
 * The reference check during generation: load the published games' cards, score them against
 * the game being made, and build a pack from those close enough.
 *
 * Costs nothing when there is nothing to find: a host without `loadReferences`, one that
 * throws, or an empty library returns null before any model call. The query's concept is
 * embedded only when at least one card both has an embedding and passes the cheap offline
 * pre-filter (kind, view, the mature rule); when that call fails the offline score is used.
 * How people fared comes from `host.playData` (people.ts) and only reorders cards already close.
 *
 * The caller decides whether to run it at all: run.ts skips it under PIPELINE_REFERENCES=0 (mode.ts).
 */
import type { PipelineHost, ReferenceCard, ReferenceCheckSummary, ReferencePack } from "@gen/spec";
import { embedText } from "./embed";
import { buildPack } from "./pack";
import { queryOf } from "./query";
import { admissible, REFERENCE_TUNING, similarity } from "./similarity";
import { playIndex, withPeople } from "./people";

/** How long the check waits for the library before going on without it. */
export const LOAD_TIMEOUT_MS = 6_000;

/** An error's class name when it is a plain identifier, else "error": safe to keep in a record. */
export function errorName(err: unknown): string {
  const name = (err as { name?: unknown } | null)?.name;
  return typeof name === "string" && /^[A-Za-z][A-Za-z0-9]{0,59}$/.test(name) ? name : "error";
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function referenceCheck(input: {
  host: PipelineHost;
  axes: Record<string, string>;
  open?: string;
  prompt: string;
  mature: boolean;
  log?: (s: string) => void;
  timeoutMs?: number;
  /** How long to wait for the cards (default LOAD_TIMEOUT_MS). */
  loadTimeoutMs?: number;
  /** Tests: the fetch the embedding call uses. */
  fetch?: typeof fetch;
  /**
   * Told once, whatever happens, what the check did (ReferenceCheckSummary without the mode, which the
   * caller knows): the game goes on without references when the library cannot be read, but the caller
   * can then say so in the job's record. An unread library is a fault; "nothing close enough" is not.
   */
  report?: (s: Omit<ReferenceCheckSummary, "mode">) => void;
}): Promise<ReferencePack | null> {
  const log = input.log ?? (() => {});
  const bar = REFERENCE_TUNING.useAt;
  if (!input.host.loadReferences) return null;
  let cards: ReferenceCard[];
  try {
    // A library that does not answer in time is a library with nothing in it: the game goes on without references.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), input.loadTimeoutMs ?? LOAD_TIMEOUT_MS)));
    const loaded = await Promise.race([input.host.loadReferences(), late]).finally(() => clearTimeout(timer));
    if (loaded === null) {
      log("[references] the cards did not load in time; going on without references");
      input.report?.({ state: "unread", why: "no answer in time", cards: 0, compared: 0, bar });
      return null;
    }
    cards = loaded ?? [];
  } catch (err) {
    // The class name only: a storage error's message can carry a role or an account id.
    const name = errorName(err);
    log(`[references] could not load cards: ${name}`);
    input.report?.({ state: "unread", why: name, cards: 0, compared: 0, bar });
    return null;
  }
  if (!Array.isArray(cards) || !cards.length) {
    input.report?.({ state: "empty", cards: 0, compared: 0, bar });
    return null;
  }
  const query = queryOf(input);
  cards = withPeople(cards, await playIndex(input.host, log));
  const usable = cards.filter((c) => c?.what && admissible(query, c));
  if (!usable.length) {
    input.report?.({ state: "none_close", cards: cards.length, compared: 0, bar });
    return null;
  }
  if (usable.some((c) => c.what.embedding)) {
    const e = await embedText(input.host.env, query.what.concept, { timeoutMs: input.timeoutMs, fetch: input.fetch });
    if (e) query.what = { ...query.what, embedding: e };
    else log("[references] embedding failed; using axes and keywords");
  }
  const pack = buildPack(query, usable);
  // The best card whether or not it reached the bar: what tells a near miss from a library of other kinds of game.
  let best: { gameId: string; score: number } | undefined;
  for (const c of usable) {
    const score = round2(similarity(query, c));
    if (!best || score > best.score) best = { gameId: c.gameId, score };
  }
  input.report?.({
    state: pack ? "used" : "none_close", cards: cards.length, compared: usable.length, bar, embedded: !!query.what.embedding,
    ...(best ? { closest: best } : {}),
    ...(pack ? { sources: pack.sources.map((x) => ({ gameId: x.gameId, score: round2(x.score) })) } : {}),
  });
  log(pack ? `[references] ${pack.sources.length} close game(s): ${pack.sources.map((s) => `${s.gameId} ${s.score}`).join(", ")}` : `[references] none of ${cards.length} close enough`);
  return pack;
}

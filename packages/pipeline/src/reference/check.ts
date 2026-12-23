import type { PipelineHost, ReferenceCard, ReferenceCheckSummary, ReferencePack } from "@gen/spec";
import { embedText } from "./embed";
import { buildPack } from "./pack";
import { queryOf } from "./query";
import { admissible, REFERENCE_TUNING, similarity } from "./similarity";
import { playIndex, withPeople } from "./people";

export const LOAD_TIMEOUT_MS = 6_000;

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
  loadTimeoutMs?: number;
  fetch?: typeof fetch;
  report?: (s: Omit<ReferenceCheckSummary, "mode">) => void;
}): Promise<ReferencePack | null> {
  const log = input.log ?? (() => {});
  const bar = REFERENCE_TUNING.useAt;
  if (!input.host.loadReferences) return null;
  let cards: ReferenceCard[];
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), input.loadTimeoutMs ?? LOAD_TIMEOUT_MS)));
    const loaded = await Promise.race([input.host.loadReferences(), late]).finally(() => clearTimeout(timer));
    if (loaded === null) {
      log("[references] the cards did not load in time; going on without references");
      input.report?.({ state: "late", cards: 0, compared: 0, bar });
      return null;
    }
    cards = loaded ?? [];
  } catch (err) {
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

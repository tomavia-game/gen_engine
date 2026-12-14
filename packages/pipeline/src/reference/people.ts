/**
 * How people fared in a reference game, from the play summaries of stream H's export
 * (docs/feedback/streams/h-telemetry.md). Among games that are close enough, one that players
 * finish is a better reference than one they leave.
 *
 * The index reaches the pipeline through the host seam (`PipelineHost.playData`, design review 1,
 * ruling 22), never as a file bundled with the code: a host without it gives no data. Only rows
 * with confidence "ok" count; a game with no row, a low-confidence row, or a missing or
 * unreadable index changes nothing.
 */
import { parseTelemetryIndex, type PipelineHost, type ReferenceCard } from "@gen/spec";

/** The play-data index from the host, or undefined: no method, `PIPELINE_TELEMETRY=0`, null, or an error. Never throws. */
export async function playIndex(host: PipelineHost, log: (s: string) => void = () => {}): Promise<unknown> {
  if (host.env.PIPELINE_TELEMETRY === "0" || !host.playData) return undefined;
  try {
    return (await host.playData())?.index;
  } catch (err) {
    log(`[references] play data failed: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    return undefined;
  }
}

/** Cards with `outcome.people` set where the index has trustworthy data for the game. Pure. */
export function withPeople(cards: ReferenceCard[], index: unknown): ReferenceCard[] {
  const fared = new Map(parseTelemetryIndex(index).games.filter((g) => g.confidence === "ok").map((g) => [g.game, g]));
  if (!fared.size) return cards;
  return cards.map((c) => {
    const g = fared.get(c.gameId);
    if (!g) return c;
    return { ...c, outcome: { ...c.outcome, people: { plays: g.sessions, finishedPct: Math.round(g.winRate * 100), medianMinutes: g.minutes } } };
  });
}

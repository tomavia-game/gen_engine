import { parseTelemetryIndex, type PipelineHost, type ReferenceCard } from "@gen/spec";

export async function playIndex(host: PipelineHost, log: (s: string) => void = () => {}): Promise<unknown> {
  if (host.env.PIPELINE_TELEMETRY === "0" || !host.playData) return undefined;
  try {
    return (await host.playData())?.index;
  } catch (err) {
    log(`[references] play data failed: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    return undefined;
  }
}

export function withPeople(cards: ReferenceCard[], index: unknown): ReferenceCard[] {
  const fared = new Map(parseTelemetryIndex(index).games.filter((g) => g.confidence === "ok").map((g) => [g.game, g]));
  if (!fared.size) return cards;
  return cards.map((c) => {
    const g = fared.get(c.gameId);
    if (!g) return c;
    return { ...c, outcome: { ...c.outcome, people: { plays: g.sessions, finishedPct: Math.round(g.winRate * 100), medianMinutes: g.minutes } } };
  });
}

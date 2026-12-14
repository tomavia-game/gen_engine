/**
 * How people fared in a reference game, from the play summaries stream H's export commits
 * to `telemetry/index.json` (docs/feedback/streams/h-telemetry.md). Among games that are
 * close enough, one that players finish is a better reference than one they leave.
 *
 * Only rows with confidence "ok" count; a game with no row, a low-confidence row, or a
 * missing or unreadable file changes nothing. The file is bundled with the code, so new
 * numbers arrive with a deploy.
 */
import { parseTelemetryIndex, type ReferenceCard } from "@gen/spec";
import bundled from "../../../../telemetry/index.json";

/** Cards with `outcome.people` set where the index has trustworthy data for the game. Pure; `index` defaults to the bundled file. */
export function withPeople(cards: ReferenceCard[], index: unknown = bundled): ReferenceCard[] {
  const fared = new Map(parseTelemetryIndex(index).games.filter((g) => g.confidence === "ok").map((g) => [g.game, g]));
  if (!fared.size) return cards;
  return cards.map((c) => {
    const g = fared.get(c.gameId);
    if (!g) return c;
    return { ...c, outcome: { ...c.outcome, people: { plays: g.sessions, finishedPct: Math.round(g.winRate * 100), medianMinutes: g.minutes } } };
  });
}

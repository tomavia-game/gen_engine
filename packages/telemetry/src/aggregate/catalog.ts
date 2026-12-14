/** `telemetry/index.json`: one row per game with play data, sorted by game id. */
import { TelemetryIndex, type GameFared } from "@gen/spec";
import type { GameAcc } from "./acc";
import { faredOf } from "./summary";
import { isoTime } from "./util";

export function buildIndex(accs: readonly GameAcc[], now: number): TelemetryIndex {
  const games: GameFared[] = [];
  for (const acc of accs) {
    const f = faredOf(acc);
    if (f && f.sessions > 0) games.push(f);
  }
  games.sort((a, b) => (a.game < b.game ? -1 : a.game > b.game ? 1 : 0));
  return TelemetryIndex.parse({
    v: 1,
    generatedAt: isoTime(now),
    sessions: games.reduce((s, g) => s + g.sessions, 0),
    games,
  });
}

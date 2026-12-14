/** `telemetry/index.json`: one row per game with people's play data, sorted by game id. */
import { TELEMETRY_LIMITS, TelemetryIndex, type GameFared } from "@gen/spec";
import type { GameAcc } from "./acc";
import type { EpochMap } from "./epoch";
import { faredOf } from "./summary";
import { isoTime } from "./util";

/**
 * Each game's row from people's play in its latest content epoch; a game under
 * TELEMETRY_LIMITS.minSessionsForPositions people's sessions there (automated play does not
 * count) has no row.
 */
export function buildIndex(accs: readonly GameAcc[], now: number, epochs: EpochMap = {}): TelemetryIndex {
  const games: GameFared[] = [];
  for (const acc of accs) {
    const f = faredOf(acc, epochs[acc.game]);
    if (f && f.sessions >= TELEMETRY_LIMITS.minSessionsForPositions) games.push(f);
  }
  games.sort((a, b) => (a.game < b.game ? -1 : a.game > b.game ? 1 : 0));
  return TelemetryIndex.parse({
    v: 1,
    generatedAt: isoTime(now),
    sessions: games.reduce((s, g) => s + g.sessions, 0),
    games,
  });
}

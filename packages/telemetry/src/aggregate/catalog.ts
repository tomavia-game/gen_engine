import { TELEMETRY_LIMITS, TelemetryIndex, type GameFared } from "@gen/spec";
import type { GameAcc } from "./acc";
import type { EpochMap } from "./epoch";
import { humanView } from "./epoch";
import { faredOf, humanAtFloor } from "./summary";
import { getOwn, isoDay } from "./util";

export function buildIndex(accs: readonly GameAcc[], now: number, epochs: EpochMap = {}): TelemetryIndex {
  const games: GameFared[] = [];
  for (const acc of accs) {
    const view = humanView(acc, getOwn(epochs, acc.game));
    if (!view || !humanAtFloor(view.v)) continue;
    const f = faredOf(acc, getOwn(epochs, acc.game));
    if (f && f.sessions >= TELEMETRY_LIMITS.minSessionsForPositions) games.push(f);
  }
  games.sort((a, b) => (a.game < b.game ? -1 : a.game > b.game ? 1 : 0));
  return TelemetryIndex.parse({
    v: 1,
    generatedAt: isoDay(now),
    sessions: games.reduce((s, g) => s + g.sessions, 0),
    games,
  });
}

/**
 * The bot's numbers for a game version, which the calibration and the lessons set people's
 * numbers against. Usually they come from the record stream G writes on a game's bundle
 * (`GameBundle.human`); for bot sessions recorded through the same recorder as people,
 * `baselineFromAcc` derives them from an accumulator.
 */
import { histQuantile } from "./hist";
import { dict, getOwn } from "./util";
import type { GameAcc } from "./acc";
import { bossStats, latestVersion, stageRefs } from "./summary";

export interface Baseline {
  /** Bot seconds per quest stage, keyed "<questId>:<stageIndex>". */
  stages: Record<string, number>;
  /** Per boss: attempts the bot took to win, and seconds of its winning attempt. */
  bosses: Record<string, { attempts: number; seconds: number }>;
  /** Falls per ten minutes of play outside boss fights. */
  fallsPer10min?: number;
}

/** Keyed "<game>@<version>". */
export type Baselines = Record<string, Baseline>;

export function baselineKey(game: string, version: number): string {
  return `${game}@${version}`;
}

/** A baseline from bot sessions folded into an accumulator: the given version, or the latest. */
export function baselineFromAcc(acc: GameAcc, version?: number): Baseline | null {
  const v = version === undefined ? latestVersion(acc)?.[1] : getOwn(acc.versions, String(version));
  if (!v) return null;
  const stages: Baseline["stages"] = dict();
  for (const r of stageRefs(v)) {
    const m = histQuantile(r.s.dt, 0.5);
    if (m !== null) stages[`${r.quest}:${r.stage}`] = m;
  }
  const bosses: Baseline["bosses"] = dict();
  for (const [ref, b] of Object.entries(v.bosses)) {
    const st = bossStats(b);
    if (st.wins <= 0) continue;
    const attempts = st.wonAt.reduce((s, n, i) => s + n * (i + 1), 0) / st.wins;
    bosses[ref] = { attempts, seconds: histQuantile(b.winDt, 0.5) ?? 0 };
  }
  const minutes = v.played10 / 600;
  const out: Baseline = { stages, bosses };
  if (minutes > 0) out.fallsPer10min = ((v.falls - v.fallsBoss) / minutes) * 10;
  return out;
}

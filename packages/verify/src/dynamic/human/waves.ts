/**
 * Waves as the difficulty's profile meets them (study issue #116: "bigger and bigger waves" of 3 to 7 enemies that
 * a player clears in a third of their time without a scratch). Nothing measured a waves game's density before: the
 * mid-bot balance judges a region by its total cost, and a region that also holds the boss is not judged at all.
 *
 * Judged on the profile's whole playthrough, per waves region, on its late waves (HUMAN_WAVES in tuning.ts):
 * - thin (`human.waves_thin`, warning): they take less than `clear[0]` of their time to clear and cost less than
 *   `hpLost[0]` health. Not steered: no balance key changes how many enemies a wave brings (the generator sizes
 *   waves, packages/worldgen/src/top/beats.ts), and raising the wave enemies' health would change fights the stage
 *   has already measured (a waves arena's enemies are often its boss's adds). The hint names what a repair can raise.
 * - too hard (`human.waves_hard`, warning): more falls in the waves than HUMAN_PASS.regionFalls, or late waves
 *   costing more than `hpLost[1]`. Steered like a hard region: each wave enemy's `<enemy>.damage` is eased once.
 */
import { HUMAN_PASS, HUMAN_WAVES, type Difficulty, type GameSpec, type Issue } from "@gen/spec";
import type { WaveStat } from "../bot";
import { enemyCost } from "../hurt";
import { issue } from "../shared";
import type { RegionStats } from "../types";

export interface WaveRegionResult {
  region: string;
  /** Waves the run met and closed (cleared or overrun), and their sizes in order. */
  met: number;
  sizes: number[];
  /** Median over the late waves: share of the wave's time spent clearing it, and health lost (percent). */
  clear: number;
  hpLost: number;
  falls: number;
  verdict: "ok" | "thin" | "hard";
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Each waves region the run met, judged for the difficulty (regions with fewer than two closed waves are left out). */
export function judgeWaves(waves: readonly WaveStat[], difficulty: Difficulty): WaveRegionResult[] {
  const w = HUMAN_WAVES[difficulty];
  const out: WaveRegionResult[] = [];
  for (const region of [...new Set(waves.map((x) => x.region))]) {
    const closed = waves.filter((x) => x.region === region && x.seconds >= 0 && x.limit > 0);
    if (closed.length < 2) continue;
    const late = closed.slice(closed.length - Math.ceil(closed.length / 3));
    const clear = r2(median(late.map((x) => x.seconds / x.limit)));
    const hpLost = Math.round(median(late.map((x) => x.hpLostPct)));
    const falls = closed.reduce((a, x) => a + x.falls, 0);
    const verdict = falls > HUMAN_PASS[difficulty].regionFalls || hpLost > w.hpLost[1] ? "hard" : clear < w.clear[0] && hpLost < w.hpLost[0] ? "thin" : "ok";
    out.push({ region, met: closed.length, sizes: closed.map((x) => x.size), clear, hpLost, falls, verdict });
  }
  return out;
}

/** Damage multipliers that ease a too-hard waves region's enemies (from the multipliers the run met, once, never below `floor`). */
export function easeWaves(spec: GameSpec, r: WaveRegionResult, difficulty: Difficulty, entering: Record<string, number>, floor: number, seen?: RegionStats): Record<string, number> {
  const w = HUMAN_WAVES[difficulty];
  const regionFalls = HUMAN_PASS[difficulty].regionFalls;
  const cost = seen ? enemyCost(seen, []) : undefined;
  const falls = cost ? Math.min(r.falls, cost.falls) : r.falls;
  const hpLost = seen?.hurt && cost ? (r.hpLost * (cost.damage + seen.hurt.boss)) / Math.max(1, seen.damage) : r.hpLost;
  const byFalls = falls > regionFalls ? 1 / (1 + falls - regionFalls) : 1;
  const byHealth = hpLost > w.hpLost[1] ? w.hpLost[1] / hpLost : 1;
  const mul = Math.max(0.4, Math.min(0.85, byFalls, byHealth));
  const out: Record<string, number> = {};
  if (byFalls === 1 && byHealth === 1) return out;
  const reg = spec.regions.find((x) => x.id === r.region);
  // In a boss's arena, never what the boss summons (those go by `<boss>.minions`, its fight's own steering).
  const summons = new Set(reg?.boss ? (spec.bosses.find((b) => b.id === reg.boss)?.phases ?? []).flatMap((p) => p.attacks.map((a) => a.minion)).filter(Boolean) : []);
  for (const e of (reg?.enemies ?? []).filter((x) => !summons.has(x.enemy) && (!cost || !seen?.hurt || cost.hurt.has(x.enemy)))) {
    const k = `${e.enemy}.damage`;
    const was = entering[k] ?? 1;
    out[k] = r2(Math.min(was, Math.max(floor, was * mul)));
  }
  return out;
}

/** The issues for judged waves regions; `eased` holds the multipliers applied to a hard region, by region. */
export function waveIssues(spec: GameSpec, results: readonly WaveRegionResult[], difficulty: Difficulty, who: string, eased: Record<string, Record<string, number>>): Issue[] {
  const w = HUMAN_WAVES[difficulty];
  const out: Issue[] = [];
  for (const r of results) {
    const ri = spec.regions.findIndex((x) => x.id === r.region);
    const reg = spec.regions[ri];
    if (!reg || r.verdict === "ok") continue;
    const seen = `the ${who} profile met ${r.met} of its ${reg.waves?.count ?? r.met} waves (${r.sizes.join(", ")} enemies)`;
    const pct = Math.round(r.clear * 100);
    if (r.verdict === "thin") {
      out.push(issue("human.waves_thin", `regions[${ri}].waves`,
        `${r.region}'s waves are thin for a ${difficulty} game: ${seen} and cleared the late ones in ${pct}% of their ${reg.waves?.seconds ?? 0} s, losing ${r.hpLost}% of its health (a ${difficulty} game wants at least ${Math.round(w.clear[0] * 100)}% of the time or ${w.hpLost[0]}% of the health).`,
        `Raise ${r.region}'s difficulty or size so each wave brings more enemies, give its enemy mix tougher kinds for the later waves (higher toughness tiers enter as the waves go on), or shorten its wave time.`));
    } else {
      const k = eased[r.region] ?? {};
      const note = Object.keys(k).length ? ` Its enemies' damage is now ${Object.entries(k).map(([key, v]) => `${key.replace(/\.damage$/, "")} x${v}`).join(", ")} (not played again with it).` : "";
      out.push(issue("human.waves_hard", `regions[${ri}].waves`,
        `${r.region}'s waves are too hard for a ${difficulty} game: ${seen}, fell ${r.falls} ${r.falls === 1 ? "time" : "times"} in them and lost ${r.hpLost}% of its health in a late wave (a ${difficulty} game allows ${HUMAN_PASS[difficulty].regionFalls} falls and ${w.hpLost[1]}%).${note}`,
        `Lower ${r.region}'s difficulty, its wave count, or the power tiers of its enemy mix, or lengthen its wave time.`));
    }
  }
  return out;
}

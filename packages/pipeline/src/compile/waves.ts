/**
 * Survive stages in a game with waves (issue #12). The sim reads a survive objective's n as
 * the number of waves to clear in that stage when any region runs waves, and as seconds
 * otherwise (packages/sim/src/logic/quests.ts). Models often write wave numbers instead
 * ("survive until wave 5", then "until wave 9"), which summed to more waves than the game
 * has. This pass makes the stages agree with the sim and with the regions' wave counts.
 */
import type { Quest, Region } from "@gen/spec";

/** Seconds a survive stage asks for when a game turns out to have no waves after all. */
const SECONDS_WITHOUT_WAVES = 60;

/**
 * Fit every survive stage to the waves there are. Per quest, in stage order:
 * - targets that rise and sum past the waves on offer are read as wave numbers to reach
 *   (3, 5, 9 becomes 3, 2, 4);
 * - then each stage asks for at most the waves still left after the earlier stages, and at
 *   least one;
 * - in a main quest the last survive stage takes the waves still left, so the stages add up to
 *   the waves the game runs (#108). The stage lines are made to name their own n by verify's
 *   wave-text fix (text.wave_count).
 * A game whose waves were all removed gets survive stages in seconds again.
 */
export function fitSurviveStages(regions: Region[], quests: Quest[], fix: (msg: string) => void): void {
  const pool = regions.reduce((n, r) => n + (r.waves && r.enemies.length ? r.waves.count : 0), 0);
  for (const q of quests) {
    const stages = q.stages.filter((s) => s.objective.type === "survive");
    if (!stages.length) continue;
    if (pool === 0) {
      for (const s of stages) {
        if (s.objective.n >= 5) continue;
        fix(`quest ${q.id}: survive asked for ${s.objective.n} waves in a game without waves; now ${SECONDS_WITHOUT_WAVES} seconds`);
        s.objective.n = SECONDS_WITHOUT_WAVES;
      }
      continue;
    }
    const asked = stages.map((s) => s.objective.n);
    const total = asked.reduce((a, n) => a + n, 0);
    const rising = asked.every((n, i) => i === 0 || n > asked[i - 1]!);
    const want = rising && total > pool ? asked.map((n, i) => n - (i ? asked[i - 1]! : 0)) : asked.slice();
    let left = pool;
    stages.forEach((s, i) => {
      const n = Math.max(1, Math.min(want[i]!, left));
      left = Math.max(0, left - n);
      if (n === s.objective.n) return;
      fix(`quest ${q.id}: survive stage asked for ${s.objective.n} waves; now ${n} (the game has ${pool} ${pool === 1 ? "wave" : "waves"} and each stage counts its own)`);
      s.objective.n = n;
    });
    // The main quest's survive stages play every wave the game runs (issue #108): the last one takes the
    // waves left over, so "Survive 5" then "Survive 1" in a game of 9 becomes 5 then 4.
    const last = stages[stages.length - 1]!;
    if (q.main && left > 0) {
      fix(`quest ${q.id}: the survive stages covered ${pool - left} of ${pool} waves; the last now asks for ${last.objective.n + left}`);
      last.objective.n += left;
    }
  }
}

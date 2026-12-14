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
 * - in a main quest the last survive stage takes the waves its own region still has, so the
 *   stages add up to the waves that region runs (#108; never waves of another region). The stage lines are made to name their own n by verify's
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
    // The main quest's survive stages play every wave their region runs (issue #108): the last one takes the
    // waves its region has left, so "Survive 5" then "Survive 1" in a region of 9 becomes 5 then 4. Each stage
    // counts in its own region (review d8): the one its line names, else the first wave region no earlier
    // survive stage used. Waves of another region are never asked of it.
    if (!q.main) continue;
    const waveRegions = regions.filter((r) => r.waves && r.enemies.length);
    const regionOf = new Map<Quest["stages"][number], Region>();
    const usedRegions = new Set<string>();
    for (const st of stages) {
      const text = st.text.toLowerCase();
      const named = waveRegions.find((r) => text.includes(r.name.toLowerCase()) || text.includes(r.id.replace(/_/g, " ")));
      const r = named ?? waveRegions.find((x) => !usedRegions.has(x.id)) ?? waveRegions[waveRegions.length - 1];
      if (!r) continue;
      regionOf.set(st, r);
      usedRegions.add(r.id);
    }
    // No stage asks for more waves than its own region has left after the earlier stages there: the
    // sim meets a survive stage once every wave the player has reached has run (logic/quests.ts), so a
    // castle stage raised past the castle's waves would pass short, or stall while another region's waves
    // the player once entered stay unplayed.
    const usedIn = new Map<string, number>();
    for (const st of stages) {
      const r = regionOf.get(st);
      if (!r) continue;
      const room = Math.max(1, r.waves!.count - (usedIn.get(r.id) ?? 0));
      if (st.objective.n > room) {
        fix(`quest ${q.id}: survive stage in ${r.id} asked for ${st.objective.n} waves; ${r.id} has ${room} left, now ${room}`);
        st.objective.n = room;
      }
      usedIn.set(r.id, (usedIn.get(r.id) ?? 0) + st.objective.n);
    }
    const last = stages[stages.length - 1]!;
    const home = regionOf.get(last);
    if (!home) continue;
    const before = stages.slice(0, -1).filter((st) => regionOf.get(st) === home).reduce((n, st) => n + st.objective.n, 0);
    const room = home.waves!.count - before - last.objective.n;
    if (room > 0) {
      fix(`quest ${q.id}: the survive stages in ${home.id} covered ${before + last.objective.n} of its ${home.waves!.count} waves; the last now asks for ${last.objective.n + room}`);
      last.objective.n += room;
    }
  }
}

/**
 * Proof that every boss pattern is both threatening and avoidable, at speed
 * tier 5: the telegraph-reading oracle bot survives several cycles without a
 * hit, while a player who stands still in front of the boss gets hit.
 * Instantiated once per view (dodge-side.test.ts, dodge-top.test.ts) so the
 * two run in parallel.
 */
import { describe, expect, it } from "vitest";
import { BOSS_PATTERNS, type BossAttack } from "@gen/spec";
import { atk, bossFight, runOracle, runStill } from "./dodge-kit";

/** The attacks a dodge test fights for each pattern id. */
export function attacksFor(id: string): BossAttack[] {
  switch (id) {
    case "enrage":
      return [atk("enrage"), atk("aimed_burst")];
    case "summon":
      return [atk(id, { minion: "minion" })];
    default:
      return [atk(id)];
  }
}

const TICKS = 1500;

export function dodgeSuite(view: "side" | "top", only?: string[]): void {
  describe(`boss dodge (${view})`, () => {
    for (const id of only ?? Object.keys(BOSS_PATTERNS)) {
      it(`${id}: the oracle survives several cycles at speed 5; standing still gets hit`, () => {
        const phases = [{ untilHpPct: 0, attacks: attacksFor(id), bark: "" }];
        const a = bossFight(view, phases);
        const r = runOracle(a.g, a.boss, TICKS);
        expect(r.attacks, `${id} attacked too rarely`).toBeGreaterThanOrEqual(3);
        expect(r.hurts, `${id}: oracle was hit (first at tick ${r.firstHurt})`).toBe(0);
        const b = bossFight(view, phases);
        const s = runStill(b.g, b.boss, TICKS);
        expect(s.hurts, `${id}: standing still was never hit`).toBeGreaterThan(0);
      }, 120_000);
    }
  });
}

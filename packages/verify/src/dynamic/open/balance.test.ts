/**
 * Open-world boss balance off the knife edge (the city fixture's glass_queen after the bot's damage shifted): steering
 * on one fight a step can keep numbers that the steering seed wins and most bot seeds lose. The chosen numbers are
 * confirmed on further seeds and eased while any is lost (OPEN_CONFIRM). The regional path is untouched.
 */
import { describe, expect, it } from "vitest";
// This module first: ../balance reaches it again through the open playtest, and OPEN_TARGETS spreads TARGETS.
import { OPEN_CONFIRM, OPEN_TARGETS, steerOpenBoss } from "./balance";
import { steerBoss, TARGETS, type FightSample } from "../balance";

/** A boss whose fight the steering seed (k = 0) wins up to damage x0.65; every other seed only up to x0.5. In the window when won. */
const knife = (calls: { hp: number; dmg: number; k: number }[] = []) => (hp: number, dmg: number, k: number): FightSample => {
  calls.push({ hp, dmg, k });
  const edge = k === 0 ? 0.65 : 0.5;
  return dmg <= edge ? { won: true, seconds: 60, hpLostPct: 50, bossLeftPct: 0 } : { won: false, seconds: 40, hpLostPct: 100, bossLeftPct: 30 };
};
const base = { "glass_queen.hp": 0.69, "glass_queen.damage": 0.62 };

describe("open-world boss balance on a knife edge", () => {
  it("the old rule (one fight a step) keeps the numbers the lucky seed won", () => {
    const old = steerBoss("glass_queen", base, knife(), OPEN_TARGETS);
    expect(old.after.won).toBe(true);
    expect(old.damage).toBe(0.62);
  });

  it("the new rule plays the chosen numbers on further seeds, eases them while one is lost and confirms them again", () => {
    const calls: { hp: number; dmg: number; k: number }[] = [];
    const out = steerOpenBoss("glass_queen", base, knife(calls), OPEN_TARGETS);
    expect(out.damage).toBeLessThanOrEqual(0.5);
    expect(out.hp).toBeLessThan(0.69);
    expect(out.confirm).toEqual({ won: OPEN_CONFIRM.seeds + OPEN_CONFIRM.drilled, of: OPEN_CONFIRM.seeds + OPEN_CONFIRM.drilled, eased: 1 });
    // Steering's own sample is k = 0; the confirmation plays k = 1 and 2 (other bot seeds) and k = 3 (a drilled fight),
    // only at the final numbers.
    expect(new Set(calls.filter((c) => c.k > 0).map((c) => c.k))).toEqual(new Set([1, 2, 3]));
    // Bounded: at most seeds x (rounds + 1) confirming fights.
    expect(calls.filter((c) => c.k > 0).length).toBeLessThanOrEqual((OPEN_CONFIRM.seeds + OPEN_CONFIRM.drilled) * (OPEN_CONFIRM.rounds + 1));
  });

  it("is deterministic and costs only the confirming fights when the numbers hold", () => {
    const calls: { hp: number; dmg: number; k: number }[] = [];
    const safe = { "glass_queen.hp": 0.55, "glass_queen.damage": 0.3 };
    const a = steerOpenBoss("glass_queen", safe, knife(calls), OPEN_TARGETS);
    expect(a.damage).toBe(0.3);
    expect(a.confirm).toEqual({ won: 3, of: 3, eased: 0 });
    expect(calls.filter((c) => c.k > 0)).toHaveLength(OPEN_CONFIRM.seeds + OPEN_CONFIRM.drilled);
    expect(steerOpenBoss("glass_queen", base, knife(), OPEN_TARGETS)).toEqual(steerOpenBoss("glass_queen", base, knife(), OPEN_TARGETS));
  });

  it("a finale met after a forced fail and retry is part of the confirmation: numbers only the plain seeds pass are eased (stream C, #130)", () => {
    // Seeds win at damage x0.5; the drilled fight (k = 3) only at x0.4: met with other health and ammo after a retry.
    const drilledHarder = (hp: number, dmg: number, k: number): FightSample =>
      dmg <= (k === 3 ? 0.4 : 0.5) ? { won: true, seconds: 60, hpLostPct: 50, bossLeftPct: 0 } : { won: false, seconds: 40, hpLostPct: 100, bossLeftPct: 58 };
    const out = steerOpenBoss("glass_queen", { "glass_queen.hp": 0.6, "glass_queen.damage": 0.5 }, drilledHarder, OPEN_TARGETS);
    expect(out.damage).toBeLessThanOrEqual(0.4);
    expect(out.confirm?.won).toBe(out.confirm?.of);
  });

  it("stops after its rounds and does not confirm a fight steering left lost", () => {
    const never = (): FightSample => ({ won: false, seconds: 40, hpLostPct: 100, bossLeftPct: 60 });
    let n = 0;
    const out = steerOpenBoss("b", {}, () => (n++, never()), { ...OPEN_TARGETS, rounds: 1 });
    expect(out.confirm).toBeUndefined();
    expect(n).toBe(2);
    // The regional targets keep their own samples and are not part of this.
    expect(TARGETS.samples).toBe(2);
  });
});

/**
 * Study issue #52: who dealt the damage in a boss fight, and how steering shares a cut between the boss and its adds.
 */
import { describe, expect, it } from "vitest";
import { HUMAN_ADDS, parseSpec, type Sim, type SimEvent } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { bossAdds, withAdds } from "./adds";
import { splitStep } from "./judge";
import { emptySplit, hurtTally, shareOf, type HurtSplit } from "./split";

/** A stand-in for the sim: an entity table behind get(), as the Game has. */
function fakeSim(table: Record<number, { kind: string; ref: string; ai?: Record<string, unknown> }>): Sim {
  return { state: { entities: [] }, get: (id: number) => table[id] } as unknown as Sim;
}
const hurt = (src: number | undefined, dmg: number): SimEvent => ({ t: "player_hurt", dmg, x: 0, y: 0, ...(src === undefined ? {} : { src }) });

describe("the damage split", () => {
  it("puts each hit on the boss, its summons, the arena's other enemies or the world", () => {
    const table: Record<number, { kind: string; ref: string; ai?: Record<string, unknown> }> = {
      1: { kind: "boss", ref: "owl" },
      2: { kind: "enemy", ref: "owlet", ai: { boss: 1 } },
      3: { kind: "enemy", ref: "turret", ai: {} },
      4: { kind: "zone", ref: "", ai: { source: 1 } },
    };
    const sim = fakeSim(table);
    const t = hurtTally(sim);
    t.take([hurt(1, 10), hurt(2, 4), hurt(3, 6), hurt(4, 5), hurt(0, 2), hurt(undefined, 1)]);
    expect(t.split).toEqual({ boss: 15, summons: 4, arena: 6, world: 3, refs: { owlet: 4, turret: 6 } });
    expect(shareOf(t.split, "summons", "arena")).toBeCloseTo(10 / 28);
  });

  it("remembers a shooter seen alive: its shot still counts after it died", () => {
    const table: Record<number, { kind: string; ref: string; ai?: Record<string, unknown> }> = { 7: { kind: "enemy", ref: "owlet", ai: { boss: 1 } } };
    const t = hurtTally(fakeSim(table));
    t.take([{ t: "spawn", id: 7, kind: "enemy", ref: "owlet", x: 0, y: 0 }]);
    delete table[7];
    t.take([hurt(7, 3)]);
    expect(t.split.summons).toBe(3);
  });
});

describe("sharing a damage step between the boss and its adds", () => {
  const split = (boss: number, summons: number): HurtSplit => ({ ...emptySplit(), boss, summons });

  it("a fight the summons decide: the cut goes to them and the boss keeps its damage and most of its health", () => {
    const s = splitStep(split(20, 80), { hpMul: 0.4, dmgMul: 0.6 }, 1, "hard");
    expect(s.dmgMul).toBe(1);
    expect(s.addsMul).toBeCloseTo((0.6 - 0.2) / 0.8);
    expect(s.hpMul).toBe(HUMAN_ADDS.hpStep);
  });

  it("past the adds' floor the boss's own damage takes the rest", () => {
    const s = splitStep(split(20, 80), { hpMul: 1, dmgMul: 0.4 }, 0.5, "hard");
    expect(0.5 * s.addsMul).toBeCloseTo(HUMAN_ADDS.floor);
    expect(s.dmgMul).toBeLessThan(1);
  });

  it("a fight the boss decides is steered as before, health included (code review 5, B1)", () => {
    expect(splitStep(split(90, 10), { hpMul: 1, dmgMul: 0.6 }, 1, "hard")).toEqual({ hpMul: 1, dmgMul: 0.6, addsMul: 1 });
    // Adds that are there but deal little of the damage do not hold the boss's health back.
    expect(splitStep(split(90, 10), { hpMul: 0.4, dmgMul: 0.6 }, 1, "hard")).toEqual({ hpMul: 0.4, dmgMul: 0.6, addsMul: 1 });
  });

  it("summons no attempt has met yet count as deciding the fight (their share was never measured)", () => {
    expect(splitStep(split(100, 0), { hpMul: 0.4, dmgMul: 0.6 }, 1, "hard", 0, true).hpMul).toBe(HUMAN_ADDS.hpStep);
    expect(splitStep(split(100, 0), { hpMul: 0.4, dmgMul: 0.6 }, 1, "hard", 0, false).hpMul).toBe(0.4);
  });

  it("the gentler cut in health holds only while the adds can still be softened", () => {
    expect(splitStep(split(20, 80), { hpMul: 0.4, dmgMul: 0.6 }, 1, "hard").hpMul).toBe(HUMAN_ADDS.hpStep);
    // Adds at their floor already: the boss's health takes the whole step.
    const s = splitStep(split(20, 80), { hpMul: 0.4, dmgMul: 0.6 }, HUMAN_ADDS.floor, "hard");
    expect(s.hpMul).toBe(0.4);
    expect(s.addsMul).toBe(1);
  });

  it("a rise in damage restores the adds first", () => {
    const s = splitStep(split(50, 50), { hpMul: 1, dmgMul: 1.3 }, 0.5, "ok");
    expect(s.addsMul).toBeCloseTo(1.3);
    expect(s.dmgMul).toBeCloseTo(1);
  });

  it("a fight its minions keep long behind a shield weakens them before shrinking the boss", () => {
    const s = splitStep(split(90, 10), { hpMul: 0.5, dmgMul: 1 }, 1, "ok", HUMAN_ADDS.shieldShare + 0.1);
    expect(s.addsMul).toBe(0.5);
    expect(s.hpMul).toBe(HUMAN_ADDS.hpStep);
  });
});

describe("the adds of a boss", () => {
  it("are its summons and the enemies only its region uses, written as boss-scoped and enemy keys", () => {
    const spec = parseSpec(FIXTURES.top_lanternfox);
    const a = bossAdds(spec, "the_unread");
    expect(a.minions).toEqual(["ink_moth"]);
    for (const e of a.arena) expect(spec.regions.filter((r) => r.boss !== "the_unread").some((r) => r.enemies.some((x) => x.enemy === e))).toBe(false);
    const b = withAdds({ "ink_moth.damage": 0.8 }, "the_unread", a, 0.5);
    expect(b["the_unread.minions"]).toBe(0.5);
    for (const e of a.arena) expect(b[`${e}.damage`]).toBe(0.5);
    expect(withAdds({}, "the_unread", a, 1)).toEqual({});
  });

  it("never takes a key under HUMAN_ADDS.floor, and never raises one already under it (code review 5, m6)", () => {
    const spec = parseSpec(FIXTURES.top_lanternfox);
    const a = bossAdds(spec, "the_unread");
    const e = a.arena[0]!;
    expect(withAdds({ [`${e}.damage`]: 0.5 }, "the_unread", a, 0.25)[`${e}.damage`]).toBe(HUMAN_ADDS.floor);
    expect(withAdds({ [`${e}.damage`]: 0.2 }, "the_unread", a, 0.5)[`${e}.damage`]).toBe(0.2);
    expect(withAdds({ [`${e}.damage`]: 0.5 }, "the_unread", a, 0.8)[`${e}.damage`]).toBe(0.4);
  });
});

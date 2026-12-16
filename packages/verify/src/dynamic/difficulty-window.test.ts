/**
 * #51: auto-balance had one target window for every difficulty, so a game asked to be tough was pulled back to the
 * standard fight. The human stage already steers each boss against the chosen difficulty's own player and window
 * (HUMAN_PASS); the mid bot's balance (its region targets, and its boss window when the human stage is off) now has
 * one window per difficulty too (BALANCE_WINDOW): standard as before, tough keeps more of its edge, relaxed eases sooner.
 */
import { describe, expect, it } from "vitest";
import { BALANCE_WINDOW, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { balanceRegions, steerBoss, TARGETS, targetsFor, type FightSample } from "./balance";

const spec = (d: "relaxed" | "standard" | "tough"): GameSpec => ({ ...FIXTURES.side_emberwake!, meta: { ...FIXTURES.side_emberwake!.meta, difficulty: d } });
const region = FIXTURES.side_emberwake!.regions.find((r) => !r.boss && r.enemies.length)!;
const run = (damage: number, deaths = 0) => ({ result: { bossFights: {} }, regions: { [region.id]: { seconds: 60, damage, deaths, maxHp: 100, entered: 1 } } }) as unknown as Parameters<typeof balanceRegions>[1];
const key = `${region.enemies[0]!.enemy}.damage`;

describe("balance windows by difficulty (#51)", () => {
  it("standard is the window every game had before", () => {
    expect(targetsFor(spec("standard"))).toEqual(TARGETS);
    expect(TARGETS.bossHpLost).toEqual([30, 70]);
    expect(TARGETS.regionMaxShare).toBe(1.5);
  });

  it("a region that costs the bot 1.8 times its health is eased for standard and relaxed, kept for tough", () => {
    const at = (d: "relaxed" | "standard" | "tough") => balanceRegions(spec(d), run(180), targetsFor(spec(d)))[key] ?? 1;
    expect(at("tough")).toBe(1);
    expect(at("standard")).toBeLessThan(1);
    expect(at("relaxed")).toBeLessThan(at("standard"));
  });

  it("a region that costs 7% of the bot's health is raised for tough only", () => {
    const at = (d: "relaxed" | "standard" | "tough") => balanceRegions(spec(d), run(7), targetsFor(spec(d)))[key] ?? 1;
    expect(at("tough")).toBeGreaterThan(1);
    expect(at("standard")).toBe(1);
    expect(at("relaxed")).toBe(1);
  });

  it("with the human stage off, the same boss fight is steered harder for tough and easier for relaxed", () => {
    // Stand-in fights: won in 60 s, losing health in proportion to the boss's damage multiplier.
    const fight = (lost: number) => (_hp: number, dmg: number): FightSample => ({ won: true, seconds: 60, hpLostPct: Math.min(100, lost * dmg), bossLeftPct: 0 });
    const dmg = (d: "relaxed" | "standard" | "tough", lost: number) => steerBoss("b", {}, fight(lost), targetsFor(spec(d))).damage;
    // Costing 35% of the bot's health: right for standard and relaxed, too gentle for tough.
    expect(dmg("standard", 35)).toBe(1);
    expect(dmg("tough", 35)).toBeGreaterThan(1);
    // Costing 62%: right for standard and tough, too much for relaxed.
    expect(dmg("standard", 62)).toBe(1);
    expect(dmg("relaxed", 62)).toBeLessThan(1);
    expect(BALANCE_WINDOW.tough.bossHpLost[0]).toBeGreaterThan(BALANCE_WINDOW.standard.bossHpLost[0]);
  });
});

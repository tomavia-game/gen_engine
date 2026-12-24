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
    const fight = (lost: number) => (_hp: number, dmg: number): FightSample => ({ won: true, seconds: 60, hpLostPct: Math.min(100, lost * dmg), bossLeftPct: 0 });
    const dmg = (d: "relaxed" | "standard" | "tough", lost: number) => steerBoss("b", {}, fight(lost), targetsFor(spec(d))).damage;
    expect(dmg("standard", 35)).toBe(1);
    expect(dmg("tough", 35)).toBeGreaterThan(1);
    expect(dmg("standard", 62)).toBe(1);
    expect(dmg("relaxed", 62)).toBeLessThan(1);
    expect(BALANCE_WINDOW.tough.bossHpLost[0]).toBeGreaterThan(BALANCE_WINDOW.standard.bossHpLost[0]);
  });
});

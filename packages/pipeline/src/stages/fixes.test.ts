import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, Issue, VerifyReport } from "@gen/spec";
import {
  bareRegionsFix, blocking, bossFirst, bossFix, bossRound, classify, countFix, lastResortFix, layoutFix, openFix, ownMinions, regionFix, regionOf, seedFix,
  spineFix, summonFix, trimFix, verdict, worldSupply, type Fix,
} from "./fixes";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;
const iss = (code: string, path = "", message = ""): Issue => ({ code, severity: "error", path, message });
const rep = (issues: Issue[], outcomes: string[] = []): VerifyReport =>
  ({ ok: false, issues, playtests: outcomes.map((o) => ({ outcome: o })) as unknown as VerifyReport["playtests"], balance: {}, checklist: [], ms: 0 });

describe("issue classes and verdicts", () => {
  it("classifies dynamic issues by the cheapest repair", () => {
    expect(classify(iss("playtest.unreachable"))).toBe("nav");
    expect(classify(iss("inject.gate_open"))).toBe("nav");
    expect(classify(iss("playtest.objective_stuck"))).toBe("count");
    expect(classify(iss("inject.quest_stage"))).toBe("count");
    expect(classify(iss("inject.boss_phase"))).toBe("boss");
    expect(classify(iss("balance.failed"))).toBe("boss");
  });
  it("ships only with no blocking errors and a won playtest (or none played)", () => {
    expect(verdict(rep([], ["won"])).pass).toBe(true);
    expect(verdict(rep([], ["softlock"])).pass).toBe(false);
    expect(verdict(rep([iss("checklist.fail")], ["won"])).pass).toBe(true);
    expect(verdict(rep([iss("playtest.timeout")], ["won"])).pass).toBe(false);
    // A stage replay that timed out does not block a game the bot won in full; other injection checks do.
    expect(verdict(rep([iss("inject.quest_stage")], ["won"])).pass).toBe(true);
    expect(verdict(rep([iss("inject.quest_stage")], ["softlock"])).pass).toBe(false);
    expect(verdict(rep([iss("inject.gate_leaks")], ["won"])).pass).toBe(false);
    expect(verdict(rep([])).pass).toBe(true);
    expect(blocking(rep([iss("checklist.fail"), { ...iss("x"), fixed: true }]))).toEqual([]);
  });
  it("finds the region an issue is about", () => {
    expect(regionOf(side, iss("playtest.unreachable", "regions[1].beats[2]"))).toBe("frozen_stair");
    expect(regionOf(side, iss("playtest.softlock", "", "made no progress at region summit (boss beat)"))).toBe("summit");
  });
});

describe("code fixes", () => {
  it("moves to another world seed", () => {
    const s = seedFix(1).apply(side).spec;
    expect(s.meta.seed).not.toBe(side.meta.seed);
    expect(seedFix(2).apply(side).spec.meta.seed).not.toBe(s.meta.seed);
  });

  it("lowers counts to what the built world holds", () => {
    const s = clone(side);
    // Shards are an enemy drop (repeatable, left alone); the beacon key is placed once.
    s.quests[1]!.stages[0]!.objective = { type: "collect", ref: "beacon_key", to: "", n: 40 };
    const have = worldSupply(s).get("beacon_key") ?? 0;
    const out = countFix.apply(s);
    expect(out.spec.quests[1]!.stages[0]!.objective.n).toBe(Math.max(1, have));
    expect(have).toBeLessThan(40);
    expect(out.changes.join(" ")).toMatch(/beacon_key/);
    const shards = clone(side);
    shards.quests[1]!.stages[0]!.objective.n = 40;
    expect(countFix.apply(shards).spec.quests[1]!.stages[0]!.objective.n).toBe(40);
  });

  it("softens bosses and trims long phase lists", () => {
    const s = clone(top);
    s.bosses[0]!.phases.push({ ...s.bosses[0]!.phases[0]!, untilHpPct: 0 });
    s.bosses[0]!.phases[2]!.untilHpPct = 10;
    const out = bossFix().apply(s).spec.bosses[0]!;
    expect(out.toughness).toBe(top.bosses[0]!.toughness - 1);
    expect(out.phases.length).toBe(3);
    expect(out.phases.map((p) => p.untilHpPct)).toEqual([67, 33, 0]);
  });

  it("simplifies a stubborn region and opens its soft gates", () => {
    const out = regionFix(["pinewood", "frozen_stair"]).apply(side).spec;
    expect(out.regions[0]!.connections[0]!.gate).toBeUndefined();
    expect(out.regions[1]!.connections[0]!.gate?.kind).toBe("key");
  });

  it("last resort keeps the main path and opens every gate", () => {
    const out = lastResortFix.apply(side).spec;
    expect(out.quests.every((q) => q.main || q.id === out.win.ref)).toBe(true);
    expect(out.regions.flatMap((r) => r.connections).some((c) => c.gate)).toBe(false);
    expect(out.objects.some((o) => o.gate && o.gate.kind !== "boss")).toBe(false);
  });
});

/**
 * Study issue #53 (Tick Tock Climb): with only a boss fault left, the ladder cut place after place while the owlets
 * the boss summoned, the real danger, were never touched. A boss-class failure is answered at the fight.
 */
describe("a lost or too-hard boss is answered at the fight", () => {
  const hard: Issue = { code: "human.boss_hard", severity: "error", path: "bosses[0]", message: "the_unread is too hard for a balanced game" };
  /** Lanternfox with its moths stronger and summoned only by The Unread. */
  const summoner = () => {
    const s = clone(top);
    const moth = s.enemies.find((e) => e.id === "ink_moth")!;
    moth.toughness = 3;
    moth.power = 3;
    for (const r of s.regions) r.enemies = r.enemies.filter((e) => e.enemy !== "ink_moth" || r.boss === "the_unread");
    return s;
  };

  it("the first fix is the boss fix, which softens what the boss summons and cuts no place", () => {
    const s = summoner();
    const fixes = bossRound(s, [hard], []);
    expect(fixes[0]!.name).toBe("bosses:the_unread");
    const out = fixes[0]!.apply(s);
    const moth = out.spec.enemies.find((e) => e.id === "ink_moth")!;
    expect([moth.toughness, moth.power]).toEqual([2, 2]);
    expect(out.changes.join(" ")).toMatch(/minion ink_moth/);
    expect(out.spec.regions.map((r) => [r.id, r.beats.length])).toEqual(s.regions.map((r) => [r.id, r.beats.length]));
  });

  it("leaves a minion other places use alone", () => {
    const s = clone(top);
    s.enemies.find((e) => e.id === "ink_moth")!.power = 3;
    expect(ownMinions(s, "the_unread")).toEqual([]);
    expect(bossFix(["the_unread"]).apply(s).spec.enemies.find((e) => e.id === "ink_moth")!.power).toBe(3);
  });

  it("a second round also takes the summon out of a phase with other attacks", () => {
    const s = summoner();
    const first = bossRound(s, [hard], []);
    const next = first.reduce((x, f) => f.apply(x).spec, s);
    const again = bossRound(next, [hard], first);
    expect(again.map((f) => f.name)).toEqual(["bosses:the_unread", "summons:the_unread"]);
    const out = again[1]!.apply(next).spec.bosses[0]!;
    expect(out.phases[0]!.attacks.some((a) => a.pattern === "summon")).toBe(false);
    expect(out.phases[0]!.attacks.length).toBe(2);
  });

  it("the simplification ladder softens the fight before it trims, opens or cuts anything", () => {
    // The ladder's "softer" step (repair.ts) by name.
    const bossFixStep: Fix = { name: "softer", apply: (spec) => ({ spec, changes: [] }) };
    const steps = [trimFix, openFix, layoutFix, bossFixStep, summonFix(), bareRegionsFix(["mill_cellars"]), spineFix(false), spineFix(true)].map((fix) => ({ fix }));
    const order = bossFirst(steps, [hard]).map((t) => t.fix.name);
    expect(order.slice(0, 2)).toEqual(["softer", "summons"]);
    expect(order.indexOf("spine")).toBeGreaterThan(order.indexOf("softer"));
    // Any other failure keeps the order.
    const nav: Issue = { code: "playtest.softlock", severity: "error", path: "regions[1]", message: "stuck" };
    expect(bossFirst(steps, [hard, nav]).map((t) => t.fix.name)).toEqual(steps.map((t) => t.fix.name));
  });
});

import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, Issue, VerifyReport } from "@gen/spec";
import { blocking, bossFix, classify, countFix, lastResortFix, regionFix, regionOf, seedFix, verdict, worldSupply } from "./fixes";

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
    // Only a whole playthrough proves the game: a won replay from the first boss does not.
    const fromBoss = (outcomes: [string, boolean][]): VerifyReport => ({ ...rep([]), playtests: outcomes.map(([o, b]) => ({ outcome: o, ...(b ? { from: "boss" } : {}) })) as unknown as VerifyReport["playtests"] });
    expect(verdict(fromBoss([["lost", false], ["won", true]])).pass).toBe(false);
    expect(verdict(fromBoss([["won", false], ["lost", true]])).pass).toBe(true);
    expect(verdict({ ...fromBoss([["lost", false], ["won", true]]), issues: [iss("inject.quest_stage")] }).pass).toBe(false);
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

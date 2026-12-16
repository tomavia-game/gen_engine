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

  it("simplifies a stubborn region and opens its soft gates, keeping key and ability gates (#243)", () => {
    const out = regionFix(["pinewood", "frozen_stair"]).apply(side).spec;
    // Pinewood's way to the Frozen Stair needs the dash: a flat stage still builds the dash's gap, so it stays.
    expect(out.regions[0]!.connections[0]!.gate?.kind).toBe("ability");
    expect(out.regions[1]!.connections[0]!.gate?.kind).toBe("key");
    // A soft gate (a flag) still opens.
    const s = JSON.parse(JSON.stringify(side));
    s.regions[0].connections[0].gate = { kind: "flag", ref: "met_tamsin", n: 1 };
    expect(regionFix(["pinewood"]).apply(s).spec.regions[0]!.connections[0]!.gate).toBeUndefined();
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

  it("a minion that a spawner elsewhere, a behaviour or a faction also brings into play is not the boss's own (review 5, m2)", () => {
    // The fixture's own spawner (inkwell) stands only in the boss's region: its moths are still the boss's own.
    const viaSpawner = summoner();
    viaSpawner.regions.find((r) => r.boss !== "the_unread")!.enemies.push({ enemy: "inkwell", weight: 1 } as GameSpec["regions"][number]["enemies"][number]);
    expect(ownMinions(viaSpawner, "the_unread")).toEqual([]);
    const viaBehaviour = summoner();
    viaBehaviour.behaviors.push({ id: "caller", states: [{ id: "a", enter: [], tick: [{ do: "spawn_minion", n: 1, ref: "ink_moth", text: "" }], every: 1, transitions: [] }] });
    expect(ownMinions(viaBehaviour, "the_unread")).toEqual([]);
    const viaFaction = summoner();
    (viaFaction as GameSpec).factions = [{ id: "moths", name: "Moths", kind: "gang", color: "#8a8a8a", members: ["ink_moth"], vehicles: [], turf: [], attitude: "hostile", ranks: [], rivals: [] }] as unknown as GameSpec["factions"];
    expect(ownMinions(viaFaction, "the_unread")).toEqual([]);
    // Unshared, it is the boss's own.
    expect(ownMinions(summoner(), "the_unread")).toEqual(["ink_moth"]);
  });

  it("a loss that names no boss by path takes summons from the boss its message names, or the last boss, never from every boss (m3)", () => {
    const s = summoner();
    const other: GameSpec["bosses"][number] = JSON.parse(JSON.stringify(s.bosses[0]!));
    other.id = "second_boss";
    s.bosses.push(other);
    const lost = iss("playtest.lost", "", "The bot gave up on boss second_boss after 2 failed attempts.");
    const applied = [bossFix(["second_boss"])];
    expect(bossRound(s, [lost], applied).map((f) => f.name)).toContain("summons:second_boss");
    const nameless = iss("balance.failed", "", "Neither player finished the game.");
    const names = bossRound(s, [nameless], applied).map((f) => f.name);
    expect(names.some((n) => n === "summons")).toBe(false);
    expect(names).toContain("summons:the_unread");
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

describe("verdict after the sim outranks the solver (round B's detective hotel)", () => {
  it("a won game whose solver claim the sim disproved ships; a real softlock does not", async () => {
    const { outrankSolver } = await import("@gen/verify");
    const spec = FIXTURES.top_lanternfox!;
    const mk = () => ({
      ok: false, balance: {}, checklist: [], ms: 0,
      issues: [{ code: "progress.softlock", severity: "error" as const, path: "win", message: `after talk to ode, stage 2 of ${spec.win.ref} (collect x) is never completed` }],
      playtests: [{ seed: 1, skill: "mid" as const, outcome: "won" as const, seconds: 300, deaths: 0, kills: 0, damageTaken: 0, questsDone: [spec.win.ref], regionsVisited: [], bossFights: {} }],
    });
    const play = (completed: boolean) => () => ({ driven: true, completed, steps: ["talk to ode"], seconds: 20, note: "" });
    const disproved = mk();
    outrankSolver(spec, disproved, () => ({}) as never, play(true));
    expect(verdict(disproved).pass).toBe(true);
    expect(disproved.issues.map((i) => i.code)).toEqual(["verify.solver_disagrees"]);
    const real = mk();
    outrankSolver(spec, real, () => ({}) as never, play(false));
    expect(verdict(real).pass).toBe(false);
  });
});

describe("a run lost in a place is a place's fault, not a boss's (#222, #235)", () => {
  const at = (code: string, path: string, message: string): Issue => ({ code, path, message, severity: "error" });
  it("the one-life run lost outside a fight and a lost run whose note names no boss go to the place", () => {
    expect(classify(at("human.run_lost", "regions[1]", "One life: the average profile lost the whole run in Ink Study."))).toBe("room");
    expect(classify(at("balance.failed", "regions[1]", "After auto-balance: The mid-skill bot lost (seed 2) at region ink_study (room 4) at x 3, y 4: fell with 0 health."))).toBe("room");
  });
  it("a run lost at a boss, or a failure with no place, stays a boss's", () => {
    expect(classify(at("balance.failed", "regions[2]", "After auto-balance: The mid-skill bot lost (seed 2) at region shred_hall (boss beat) at x 3, y 4: gave up on boss the_shredder after 2 failed attempts."))).toBe("boss");
    expect(classify(at("balance.failed", "", "With the multipliers found ... neither the mid-skill bot nor the average profile finished the game."))).toBe("boss");
    expect(classify(at("human.boss_hard", "bosses[0]", "x"))).toBe("boss");
  });
});

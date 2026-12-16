/**
 * Two things real-model round 2 showed (docs/feedback/streams/e-revise.md): a line of text the
 * rebuild worded differently in an untouched part must not stop a good revision, and renaming a
 * mission is a rename, not a change to the missions.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { confineCheck, playsTheSame } from "./confine";
import { diffSpecs } from "./diff";
import { limitHits, restoreStrayText, runRevisionDetailed } from "./run";
import { reviseSetup, settle, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";
import { keywordTriage, normalise } from "./triage";
import { applyBalanceOps } from "./balance";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));

describe("stray text after a rebuild", () => {
  it("puts a reworded line of an untouched boss back and leaves the request's own change", () => {
    const before = FIXTURES.side_emberwake!;
    const after = clone(before);
    const boss = after.bosses[0]!;
    boss.intro = `${boss.intro} Different words.`;
    after.quests[0]!.title = "A New Title";
    expect(confineCheck(before, after, ["missions"]).ok).toBe(false);
    expect(restoreStrayText(before, after, ["missions"])).toBe(1);
    expect(after.bosses[0]!.intro).toBe(before.bosses[0]!.intro);
    expect(after.quests[0]!.title).toBe("A New Title");
    expect(confineCheck(before, after, ["missions"]).ok).toBe(true);
  });

  it("does not put back a change that is not text", () => {
    const before = FIXTURES.side_emberwake!;
    const after = clone(before);
    after.bosses[0]!.toughness = before.bosses[0]!.toughness === 5 ? 4 : 5;
    restoreStrayText(before, after, ["missions"]);
    expect(confineCheck(before, after, ["missions"]).ok).toBe(false);
  });
});

describe("renaming a mission", () => {
  const spec = FIXTURES.open_saltmarrow!;
  const mission = spec.quests.find((q) => q.mission)!;
  const boss = spec.bosses[0]!;
  const request = `Make ${boss.name} harder and rename the first story mission to First Blood Money.`;
  const out = {
    areas: ["text", "balance", "missions"], supported: true, reason: "", suggestions: [], rename: true, renameOnly: false, adds: false,
    renames: [{ from: mission.title, to: "First Blood Money" }], concerns: [boss.id, mission.id],
    balance: [{ target: "boss", ref: boss.id, direction: "harder", steps: "a_little" }],
  };

  it("is read as text and balance, so the stored spec is edited and the game is not rebuilt", () => {
    const t = normalise(out as never, spec, request);
    expect(t.areas.sort()).toEqual(["balance", "text"]);
  });

  it("stays a mission change when the request also changes the mission's steps", () => {
    const t = normalise(out as never, spec, `${request} Also add a step to it.`);
    expect(t.areas).toContain("missions");
  });
});

describe("the content limits hold for the whole game", () => {
  it("finds a line that breaks a limit wherever it is, and nothing in a clean game", () => {
    const clean = FIXTURES.open_saltmarrow!;
    expect(limitHits(clean)).toEqual([]);
    const bad = clone(clean);
    bad.items[0]!.desc = "First, mix 200 grams of ammonium nitrate with the fuel, then pack it.";
    expect(limitHits(bad).map((h) => h.limit)).toEqual([4]);
  });
});

describe("what a repair changed is named", () => {
  it("says when an item became another kind of thing", () => {
    const before = FIXTURES.side_emberwake!;
    const key = before.items.find((i) => i.kind === "key");
    if (!key) return;
    const after = clone(before);
    after.items.find((i) => i.id === key.id)!.kind = "quest" as never;
    expect(diffSpecs(before, after).join(" ")).toMatch(/is no longer a key: it is a quest now\./);
  });
});

describe("the judge of a boss bias", () => {
  it("is @gen/verify's checkBossFight (stream G) and nothing else: same verdict on the Bit Bounce fixture", async () => {
    const { readFileSync } = await import("node:fs");
    const { parseSpec } = await import("@gen/spec");
    const verify = await import("@gen/verify");
    const confirm = await import("./confirm");
    const fx = JSON.parse(readFileSync(new URL("../../../verify/src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
    const spec = parseSpec(fx.spec);
    const boss = spec.bosses.find((x) => x.id === spec.win.ref) ?? spec.bosses[spec.bosses.length - 1]!;
    const mine = await confirm.checkBossFight(spec, boss.id, fx.balance);
    const theirs = await verify.checkBossFight(spec, boss.id, fx.balance);
    expect(mine.measured).toBe(true);
    expect(mine).toEqual(theirs);
    // No second judge is left in the module.
    expect(Object.keys(confirm)).not.toContain("localCheck");
  });
});

describe("an edit that plays the same", () => {
  const before = FIXTURES.side_emberwake!;
  it("is one that changed only what is shown: text, names, looks", () => {
    const after = clone(before);
    after.text.goal = "Climb to the summit and light the beacon.";
    after.npcs[0]!.name = "Granny Wren";
    after.player.look = { ...after.player.look, tags: "a small blue flame" };
    after.regions[0]!.palette = after.regions[1]?.palette ?? after.regions[0]!.palette;
    expect(playsTheSame(before, after)).toBe(true);
  });
  it("is not one that changed a tier, a count, a stage, the seed or a body's size", () => {
    const harder = clone(before);
    harder.enemies[0]!.toughness = before.enemies[0]!.toughness === 5 ? 4 : 5;
    expect(playsTheSame(before, harder)).toBe(false);
    const stage = clone(before);
    stage.quests[0]!.stages[0]!.objective = { ...stage.quests[0]!.stages[0]!.objective, n: stage.quests[0]!.stages[0]!.objective.n + 1 };
    expect(playsTheSame(before, stage)).toBe(false);
    const seed = clone(before);
    seed.meta.seed = before.meta.seed + 1;
    expect(playsTheSame(before, seed)).toBe(false);
    const big = clone(before);
    big.bosses[0]!.look = { ...big.bosses[0]!.look, scale: (before.bosses[0]!.look.scale ?? 1.2) + 0.5 };
    expect(playsTheSame(before, big)).toBe(false);
    const more = clone(before);
    more.enemies.push({ ...before.enemies[0]!, id: "another_one" });
    expect(playsTheSame(before, more)).toBe(false);
  });
});

describe("\"slower\" means slower (study finding on a live revision)", () => {
  const spec = FIXTURES.side_emberwake!;
  const enemy = spec.enemies.find((e) => e.speed > 1)!;

  it("is read as a speed request for that enemy, by the keywords alone too", () => {
    const t = keywordTriage(spec, `Make ${enemy.name} slower`);
    expect(t.areas).toEqual(["balance"]);
    expect(t.balance).toEqual([{ target: "enemy", ref: enemy.id, direction: "easier", steps: 1, aspect: "speed" }]);
    expect(keywordTriage(spec, `Make ${enemy.name} faster`).balance[0]).toMatchObject({ direction: "harder", aspect: "speed" });
    // Not a speed request: the ordinary change.
    expect(keywordTriage(spec, `Make ${enemy.name} easier`).balance[0]!.aspect).toBeUndefined();
  });

  it("changes that enemy's speed and nothing else, and the change list says slower", () => {
    const after = applyBalanceOps(spec, [{ target: "enemy", ref: enemy.id, direction: "easier", steps: 1, aspect: "speed" }]).spec;
    const e = after.enemies.find((x) => x.id === enemy.id)!;
    expect(e.speed).toBe(enemy.speed - 1);
    expect([e.toughness, e.power, e.aggression]).toEqual([enemy.toughness, enemy.power, enemy.aggression]);
    expect(JSON.stringify({ ...after, enemies: after.enemies.map((x) => (x.id === enemy.id ? { ...x, speed: enemy.speed } : x)) })).toBe(JSON.stringify(spec));
    const lines = diffSpecs(spec, after);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/ is slower now\.$/);
    expect(confineCheck(spec, after, ["balance"]).ok).toBe(true);
  });
});

describe("a boss nobody asked about keeps its stored numbers (study finding on a live revision)", () => {
  const spec = settle(FIXTURES.side_emberwake!);
  const enemy = spec.enemies.find((e) => e.speed > 1)!;
  // Numbers no verification of this game writes today, as an older engine might have left them.
  const stored = Object.fromEntries(spec.bosses.map((b) => [`${b.id}.hp`, 0.777]));
  const slower = triageOut({ areas: ["balance"], balance: [{ target: "enemy", ref: enemy.id, direction: "easier", amount: "a_little", aspect: "speed" }] });
  const judge = (pass: boolean): CheckBossFight => (s, id) => ({ measured: true, pass, difficulty: s.meta.difficulty, profile: "average", result: { ref: id, tries: pass ? 2 : 9, wonShare: pass ? 1 : 0, firstTryShare: 0, seconds: 40, hpLostPct: 50, verdict: pass ? "ok" : "hard" } }) as never;

  it("an enemy made slower: every boss ships with the stored numbers when its fight still passes with them", async () => {
    const s = reviseSetup(spec, `Make ${enemy.name} slower`, slower, {}, { balance: stored });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge(true) });
    expect(r.output.outcome).toBe("published");
    for (const b of spec.bosses) expect(r.output.bundle!.balance[`${b.id}.hp`]).toBe(0.777);
    expect(r.output.changes.join(" ")).toMatch(/ is slower now\./);
    expect(r.output.changes.join(" ")).not.toMatch(/re-balanced/);
    expect(r.output.bundle!.spec.enemies.find((e) => e.id === enemy.id)!.speed).toBe(enemy.speed - 1);
  }, 240_000);

  it("a boss whose stored numbers no longer pass is re-tuned to easier ones, and the creator is told which", async () => {
    // Stored far above what verification finds today: the fight does not pass with them, the fresh numbers are lower.
    const high = Object.fromEntries(spec.bosses.map((b) => [`${b.id}.hp`, 3]));
    const s = reviseSetup(spec, `Make ${enemy.name} slower`, slower, {}, { balance: high });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge(false) });
    expect(r.output.outcome).toBe("published");
    for (const b of spec.bosses) {
      expect(r.output.bundle!.balance[`${b.id}.hp`] ?? 1).toBeLessThan(3);
      expect(r.output.changes).toContain(`Our playtest also re-balanced ${b.name}, so the game can still be finished.`);
    }
  }, 240_000);

  it("but never to harder ones: an edit that did not ask for harder keeps the published number (never-harder.ts)", async () => {
    // Stored below what verification finds today, and the judge does not pass them: the fresh numbers would be
    // harder, so the published ones stand and nothing is said to have been re-balanced.
    const s = reviseSetup(spec, `Make ${enemy.name} slower`, slower, {}, { balance: stored });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: judge(false) });
    expect(r.output.outcome).toBe("published");
    for (const b of spec.bosses) expect(r.output.bundle!.balance[`${b.id}.hp`]).toBe(0.777);
    expect(r.output.changes.join(" ")).not.toMatch(/re-balanced/);
  }, 240_000);

  it("the whole game made easier is every boss's business: fresh numbers, and no re-tune to report", async () => {
    const s = reviseSetup(spec, "Make the game easier", triageOut({ areas: ["balance"], balance: [{ target: "game", ref: "", direction: "easier", amount: "a_little" }] }), {}, { balance: stored });
    let asked = 0;
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, check: ((...a: Parameters<CheckBossFight>) => (asked++, judge(true)(...a))) as CheckBossFight });
    expect(r.output.outcome).toBe("published");
    expect(asked).toBe(0);
    // Fresh numbers for every boss, held to the direction asked: on "easier" none ends above its stored value
    // (direction.ts; a fresh number above the stored one goes back to it).
    for (const b of spec.bosses) expect(r.output.bundle!.balance[`${b.id}.hp`] ?? 1).toBeLessThanOrEqual(0.777);
    expect(r.output.changes.join(" ")).not.toMatch(/re-balanced/);
  }, 240_000);
});

/**
 * Promises of the request kept through repair (stages/promises.ts), reproduced from the playthrough
 * study's round A (docs/study/2026-12-14 on the study branch):
 *
 * - sky-shepherd (sky-shepherd-02, -03): a `combat: none` open world shipped with a sword, a defeat
 *   stage, fighting companions and a boss win, because the repair armed the player (`weaponFix`);
 * - clockwork-mouse (clockwork-mouse-01, -05): a four-room climb answered a lost boss fight with the
 *   ladder's spine and shipped with fewer places than the checklist promised;
 * - hotel-heron: the Storm Lantern (light for the dark cellar) lost its only source in a cut;
 * - and the wording of what the creator is told ("Cut to make the game playable: No fighting: ...").
 *
 * Fixtures in ../testing/study/ are the shipped specs from the study's data folders (`bundle.json`'s
 * spec) and, for the climb, the study's reconstruction of the four-region game (`repro/recon-full.json`).
 * Verification is the real static verify; the playtest is a stand-in (mocked below) that decides who
 * wins from the spec, so the ladder's choices are exercised without minutes of bot play.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { evaluateChecklist, FIGHT_BEATS, fightsIn, staticCheck } from "@gen/verify";
import { coreLost, coreOf } from "./core";
import { weaponFix } from "./fixes";
import { brokenPromises, coreFailures, promisedNoFighting, keepAbilities, NO_FIGHTING, peaceFix, promiseNotes, withSheetPromises, peaceBase } from "./promises";
import { creatorChanges } from "./changes";
import { verifyAndRepair } from "./repair";
import { decompile } from "../compile/decompile";
import { CostMeter } from "../providers/cost";
import { Deadline, realClock } from "../util/clock";
import type { Run } from "./context";
import type { Models } from "../providers/types";

/* ---------------------------------------------------------- the stand-in playtest */

/** Who wins a full run: open worlds always (every story mission proved); regional games once the boss is soft enough. */
const play = { regional: (s: GameSpec) => s.bosses.every((b) => b.toughness <= 1 && b.phases.every((p) => p.attacks.every((a) => a.power <= 1))) };

vi.mock("../adapters/verify", async (orig) => {
  const real = await orig<typeof import("../adapters/verify")>();
  return {
    ...real,
    runVerify: async (spec: GameSpec, opts: { staticOnly?: boolean } = {}) => {
      const r = await real.runVerify(spec, { staticOnly: true });
      if (opts.staticOnly) return r;
      const won = r.spec.open ? true : play.regional(r.spec);
      const quests = r.spec.quests.map((q) => q.id);
      const report: VerifyReport = {
        ...r.report,
        playtests: [{ seed: r.spec.meta.seed, skill: "mid", outcome: won ? "won" : "lost", seconds: 60, deaths: won ? 0 : 3, kills: 0, damageTaken: 0, questsDone: won ? quests : [], regionsVisited: r.spec.regions.map((x) => x.id), bossFights: {} }],
        issues: [...r.report.issues, ...(won ? [] : [{ code: "playtest.lost", severity: "error" as const, path: "bosses[0]", message: "The mid-skill bot lost to the boss." }])],
      };
      return { spec: r.spec, report };
    },
  };
});

const noModels = {
  json: async () => { throw new Error("no models in this test"); },
  vision: async () => { throw new Error("no models in this test"); },
  moderate: async () => { throw new Error("no models in this test"); },
  image: async () => { throw new Error("no models in this test"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;

async function ladder(spec: GameSpec, combat?: string, axes: Partial<Run["axes"]> = {}) {
  const d = decompile(spec);
  const run = {
    host: { env: {} } as Run["host"], models: noModels, meter: new CostMeter(), clock: realClock, deadline: new Deadline(realClock, 1_200_000),
    prompt: "", gameId: "promises", seed: spec.meta.seed, axes: { ...d.axes, ...(combat ? { combat } : {}), ...axes } as Run["axes"], preferences: [], log: () => {}, timings: {}, notes: [] as string[],
    progress: async () => {},
    ...(spec.open ? { open: spec.open.family } : {}),
  } satisfies Run;
  return verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) });
}

const study = (name: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../testing/study/${name}.spec.json`, import.meta.url), "utf8")));
const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const passes = (s: GameSpec, id: string) => evaluateChecklist(s).find((r) => r.id === id)?.pass;

/** The Woolwind game as the study's trace has it before the repair: the crook a weapon of kind none (sky-shepherd-02). */
function woolwindAuthored(): GameSpec {
  const s = study("sky-shepherd");
  s.weapons.find((w) => w.id === "shepherds_crook")!.kind = "none";
  return s;
}

/** A small regional "no fighting" game with a boss and a defeat stage, the shape of the stored paper-boat and paper-bird results. */
function peacefulTop(): GameSpec {
  const s = clone(FIXTURES.top_lanternfox!);
  s.brief.checklist.push({ id: "c_uses_weapon_kind_none", text: "No fighting: the fox carries only a lantern.", check: "uses_weapon_kind", ref: "none", n: 0 });
  for (const w of s.weapons) w.kind = "none";
  return parseSpec(s);
}

/* ------------------------------------------------------------------- no fighting */

describe("no fighting (sky-shepherd-02, -03)", () => {
  it("weaponFix never arms a game that promised no fighting", () => {
    const s = peacefulTop();
    expect(staticCheck(s).issues.some((i) => i.code === "player.cannot_damage")).toBe(true);
    expect(weaponFix.apply(s).changes).toEqual([]);
  });

  it("the peace repair takes the fights out of a regional game and keeps it valid", () => {
    const s = peacefulTop();
    expect(fightsIn(s).length).toBeGreaterThan(0);
    const r = peaceFix(false).apply(s);
    expect(fightsIn(r.spec)).toEqual([]);
    expect(r.spec.bosses).toEqual([]);
    expect(r.spec.win.kind).toBe("quest");
    expect(passes(r.spec, "c_uses_weapon_kind_none")).toBe(true);
    const errs = staticCheck(r.spec).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");
    expect(errs).toEqual([]);
  });

  it("a region that is full of beats keeps room for the challenge that replaces its boss", () => {
    const game = JSON.parse(readFileSync(new URL("../../smoke-results/text-before/a_rowing_adventure_across_foggy_islands_to_reach.json", import.meta.url), "utf8"));
    const before = parseSpec(game.spec);
    expect(before.regions[0]!.beats).toHaveLength(16);
    const { spec } = peaceFix(true).apply(before);
    const beats = spec.regions[0]!.beats;
    expect(beats.length).toBeLessThanOrEqual(16);
    expect(beats.some((b) => b.beat === "hazards")).toBe(true);
    for (const b of before.regions[0]!.beats) if (b.beat === "treasure") expect(beats).toContainEqual(b);
    expect(fightsIn(spec)).toEqual([]);
  });

  it("a combat: none sheet answer is a promise even when the brief wrote none", () => {
    const s = clone(FIXTURES.top_lanternfox!);
    const r = peaceFix(true).apply(s);
    expect(r.spec.brief.checklist.some((c) => c.id === NO_FIGHTING.id)).toBe(true);
    expect(fightsIn(r.spec)).toEqual([]);
    // Without the sheet's answer or a checklist entry, a game with fighting is left alone.
    expect(peaceFix(false).apply(s).changes).toEqual([]);
  });

  it("the first build turns the sheet's combat: none into the checklist entry; other answers add nothing", () => {
    const sections = { brief: { checklist: [{ text: "Find the key.", check: "has_item_kind", ref: "key", n: 1 }] } };
    expect(withSheetPromises(sections, { combat: "none" }).brief.checklist.map((c) => c.check)).toEqual(["has_item_kind", "uses_weapon_kind"]);
    expect(withSheetPromises(sections, { combat: "close" })).toBe(sections);
    expect(promisedNoFighting(study("sky-shepherd"))).toBe(true);
    expect(promisedNoFighting(FIXTURES.top_lanternfox!)).toBe(false);
  });

  it("Woolwind: the peace repair ends the game on the finale, not a fight with Rumble", () => {
    const r = peaceFix(false).apply(study("sky-shepherd"));
    const s = r.spec;
    expect(fightsIn(s)).toEqual([]);
    expect(s.win.kind).toBe("quest");
    expect(s.quests.find((q) => q.id === s.win.ref)?.mission?.kind).toBe("finale");
    expect(s.weapons.find((w) => w.id === "shepherds_crook")?.kind).toBe("none");
    expect((s.open?.life?.companions ?? []).every((c) => c.role === "medic")).toBe(true);
    expect(s.regions.every((x) => !x.enemies.length)).toBe(true);
    expect(s.quests.flatMap((q) => q.stages).some((st) => st.objective.type === "defeat")).toBe(false);
  });

  it("regional ladder: the game ships without a fight, and the creator is told plainly", async () => {
    const r = await ladder(peacefulTop());
    expect(fightsIn(r.spec)).toEqual([]);
    expect(passes(r.spec, "c_uses_weapon_kind_none")).toBe(true);
    expect(r.changes.join("\n")).not.toMatch(/Cut to make the game playable: No fighting/);
    expect(r.changes[0]).toMatch(/^You asked for no fighting; the game has none/);
  }, 120_000);

  it("open-world ladder: Woolwind as written ships peaceful, won by its finale", async () => {
    const r = await ladder(woolwindAuthored(), "none");
    expect(fightsIn(r.spec).map((f) => f.words)).toEqual([]);
    expect(r.spec.win.kind).toBe("quest");
    expect(passes(r.spec, "c_uses_weapon_kind_none")).toBe(true);
    expect(r.report.issues.some((i) => i.code === "checklist.fail" && /No fighting/.test(i.message))).toBe(false);
    // Compile already makes an open world's win its finale (stream K), so the line names the
    // win only when the repair itself had to move it.
    expect(r.changes[0]).toMatch(/^You asked for no fighting; the game has none: the boss Rumble and one fight in a mission or place were taken out,? (and )?Barley and Dot no longer fight beside you/);
    expect(r.changes.join("\n")).not.toMatch(/Cut to make the game playable/);
  }, 240_000);

  it("a broken core promise fails the job instead of shipping", () => {
    const s = study("sky-shepherd");
    expect(coreFailures(s).map((c) => c.id)).toEqual(["c_uses_weapon_kind_none"]);
    expect(coreFailures(peaceFix(false).apply(s).spec)).toEqual([]);
  });
});

/* ------------------------------------------------------------ structure promises */

/**
 * The four-room climb as the study reconstructed it, with its boss as written: the shipped boss was softened
 * four times on the way (clockwork-mouse-02), so it starts four attack tiers up, and the stand-in bot wins only
 * once all four softenings are in (two in rung 1, the softer step, and the one the spine or the chain brings).
 */
function climbAuthored(): GameSpec {
  const s = study("clockwork-mouse-recon");
  const b = s.bosses[0]!;
  b.toughness = 5;
  for (const p of b.phases) for (const a of p.attacks) a.power = 5;
  return s;
}

describe("structure promises (clockwork-mouse-01, -05)", () => {
  it("a rung that breaks a promise the game kept is recorded, and the creator is told what the game has instead", async () => {
    const r = await ladder(climbAuthored());
    expect(r.ladder.fixes).toContain(`promise: spine breaks "The climb has 4 stages, ending at the Clock Face."`);
    expect(brokenPromises(climbAuthored(), r.spec).map((c) => c.id)).toContain("c_min_regions_4");
    const names = r.spec.regions.map((x) => x.name);
    expect(r.changes[0]).toBe(`You asked for "The climb has 4 stages, ending at the Clock Face"; the game has two places: ${names.join(" and ")}, because the playtest could not finish the game with it.`);
    expect(r.changes.join("\n")).not.toMatch(/Cut to make the game playable/);
  }, 240_000);
});

/* ------------------------------------------------------------------ what is said */

describe("what the creator is told", () => {
  it("names what the game has instead, never a double negative", () => {
    const lines = creatorChanges(study("clockwork-mouse-recon"), study("clockwork-mouse"));
    expect(lines.join("\n")).not.toMatch(/Cut to make the game playable/);
    expect(lines[0]).toBe(`You asked for "The climb has 4 stages, ending at the Clock Face"; the game has one place: The Clock Face, because the playtest could not finish the game with it.`.replace("The Clock Face", study("clockwork-mouse").regions[0]!.name));
    expect(lines[1]).toMatch(/^You asked for "Weight Shaft is a vertical climb past crushing weights"; no place in the game is a climb/);
  });

  it("a promise the written game never kept is told too (the engine's own goals are not)", () => {
    const s = study("hotel-heron");
    const lines = promiseNotes(s, s);
    expect(lines).toEqual([`You asked for "The Storm Lantern grants light to search the dark Cold Cellar"; you cannot get the light in the game.`]);
  });

  it("the Storm Lantern comes back when a cut took its only source", () => {
    const shipped = study("hotel-heron");
    const written = clone(shipped);
    written.regions.find((r) => r.id === "frozen_garden")!.beats.push({ beat: "treasure", ref: "storm_lantern" });
    expect(passes(written, "c_has_ability_light")).toBe(true);
    expect(passes(shipped, "c_has_ability_light")).toBe(false);
    const r = keepAbilities(written, shipped);
    expect(r.changes.length).toBe(1);
    expect(passes(r.spec, "c_has_ability_light")).toBe(true);
  });
});

/**
 * Code review 4, row L1: a stored game whose sheet said no fighting and whose brief also wrote a
 * two-phase boss ("a hard precision platformer about a paper bird escaping a burning library").
 * The sheet wins: the boss goes. The creator is told so by name, and the boss's room keeps a
 * challenge that is not a fight.
 */
describe("no fighting against a boss the brief added (the paper bird)", () => {
  const stored = (): GameSpec =>
    parseSpec(JSON.parse(readFileSync(new URL("../../smoke-results/regional-check/a_hard_precision_platformer_about_a_paper_bird_e.json", import.meta.url), "utf8")).spec);

  it("the boss's room is not an empty walk after the repair", () => {
    const before = stored();
    expect(before.regions.find((r) => r.id === "bell_tower")).toMatchObject({ layout: "side_arena", boss: "the_blaze" });
    const s = peaceFix(false).apply(before).spec;
    const tower = s.regions.find((r) => r.id === "bell_tower")!;
    expect(s.bosses).toEqual([]);
    expect(fightsIn(s)).toEqual([]);
    const beats = tower.beats.map((b) => b.beat);
    expect(beats).not.toContain("boss");
    // Where the fight stood: things to time and dodge, and jumps (a treasure the boss dropped may follow).
    expect(beats.slice(0, 6)).toEqual(["intro", "rest", "landmark", "hazards", "platforming", "hazards"]);
    // An arena is one room built for a fight; the run that replaces it has room for the hazards.
    expect(tower.layout).toBe("side_linear");
  });

  it("the creator is told the boss went, by name, and why", () => {
    const before = stored();
    const notes = promiseNotes(before, peaceFix(false).apply(before).spec);
    expect(notes[0]).toMatch(/^You asked for no fighting; the game has none: the boss The Blaze /);
    expect(notes).toContain(`You asked for "The Blaze has two phases dodged by movement alone in the Bell Tower"; the game has no boss fight, because you asked for no fighting.`);
  });
});

/** Code review 5, finding 8: a key only an enemy dropped cannot be won by a player who does not fight. */
describe("no fighting and an item only a fight gave", () => {
  function keyFromAnEnemy(): GameSpec {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    const foe = s.enemies[0]!;
    s.items.push({ ...s.items[0]!, id: "study_gate_key", name: "Gate Key", kind: "key" } as GameSpec["items"][number]);
    foe.drops = [{ item: "study_gate_key", chance: 0.3 }];
    const main = s.quests.find((q) => q.main) ?? s.quests[0]!;
    main.stages.unshift({ text: "Get the Gate Key", objective: { type: "collect", ref: "study_gate_key", to: "", n: 1 }, then: [] } as GameSpec["quests"][number]["stages"][number]);
    s.brief.checklist.push({ id: "c_uses_weapon_kind_none", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 1 } as GameSpec["brief"]["checklist"][number]);
    return s;
  }

  it("the item goes into a chest where that enemy stood, and the change list says so", () => {
    const before = keyFromAnEnemy();
    const foe = before.enemies[0]!.id;
    const home = before.regions.find((r) => r.enemies.some((x) => x.enemy === foe))!.id;
    const r = peaceFix(false).apply(before);
    expect(r.spec.regions.find((x) => x.id === home)!.beats).toContainEqual({ beat: "treasure", ref: "study_gate_key" });
    expect(r.changes).toContain(`item study_gate_key: now in a chest in ${home}, because only fighting ${foe} gave it`);
    expect(fightsIn(r.spec)).toEqual([]);
  });

  it("an item with another source is left alone", () => {
    const s = keyFromAnEnemy();
    s.regions[0]!.beats.push({ beat: "treasure", ref: "study_gate_key" });
    const r = peaceFix(false).apply(s);
    expect(r.changes.some((c) => c.startsWith("item study_gate_key"))).toBe(false);
    expect(r.spec.regions.flatMap((x) => x.beats).filter((b) => b.ref === "study_gate_key")).toHaveLength(1);
  });
});

/**
 * Code review of the merged tree (11:16 UTC): where the no-fighting promise meets the request's
 * core (stages/core.ts, #38) and the change list. A fight that peace removed is not part of the
 * core, and is never said to have been cut "to make the game playable".
 */
describe("no fighting, the request's core and the change list", () => {
  /** The top-view fixture (a dungeon with combat rooms, a miniboss and a boss), told not to fight. */
  function peaceful(): GameSpec {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    s.brief.checklist.push({ id: "c_uses_weapon_kind_none", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 1 } as GameSpec["brief"]["checklist"][number]);
    return s;
  }
  const axes = { genre: "dungeon_crawler", structure: "linear" };

  it("the fixture has regions whose core is a fight, as the genre plans", () => {
    const core = coreOf(FIXTURES.top_lanternfox!, axes);
    expect(core.beats).toContain("combat_room");
  });

  it("the core of a game that promised no fighting holds nothing peace removes, so no rung is refused for lost fights", () => {
    const authored = peaceful();
    const repaired = peaceFix(false).apply(authored).spec;
    // Read from the game as written, the core of a game that promised no fighting holds no fight beats either
    // (core.ts, round B's hotel), so it does not refuse the peace-repaired game.
    expect(coreOf(authored, axes).beats.filter((b) => FIGHT_BEATS.has(b))).toEqual([]);
    // The fix: the core is read from the peace-repaired written game.
    const core = coreOf(peaceBase(authored), axes);
    expect(core.beats.filter((b) => FIGHT_BEATS.has(b))).toEqual([]);
    expect(coreLost(core, repaired)).toEqual([]);
    // A game that promised nothing is measured from itself.
    expect(peaceBase(FIXTURES.top_lanternfox!)).toBe(FIXTURES.top_lanternfox!);
  });

  it("the change list blames playability only for what the ladder cut, and the peace note stays first", () => {
    const authored = peaceful();
    expect(authored.bosses.length).toBeGreaterThan(0);
    const shipped = peaceFix(false).apply(authored).spec;
    const lines = creatorChanges(authored, shipped);
    expect(lines[0]).toMatch(/^You asked for no fighting; the game has none: /);
    expect(lines[0]).toContain(authored.bosses[0]!.name);
    // Nothing peace removed is said to have been cut to make the game playable.
    expect(lines.filter((l) => /playable/.test(l))).toEqual([]);
    // What the ladder cuts on top of that still is.
    const cut = { ...shipped, regions: shipped.regions.slice(0, -1) } as GameSpec;
    expect(creatorChanges(authored, cut).some((l) => /cut to make the game playable/.test(l) && l.includes(shipped.regions[shipped.regions.length - 1]!.name))).toBe(true);
  });
});

/**
 * The same, through the whole regional ladder (the round's lead, after code review 5): a dungeon crawler
 * (its recipe plans combat_room) that promised no fighting, with a region whose only core beat is a fight.
 * The stand-in bot loses until the third rung that is played, so the ladder has to climb; the rungs are
 * played rather than refused for the fights peace took out, and nothing the creator reads says fights
 * were cut or could not be made playable.
 */
describe("no fighting through the regional ladder (dungeon_crawler)", () => {
  const axes = { genre: "dungeon_crawler" as const };
  function crawler(): GameSpec {
    const s = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    s.brief.checklist.push({ id: "c_uses_weapon_kind_none", text: "No fighting.", check: "uses_weapon_kind", ref: "none", n: 1 } as GameSpec["brief"]["checklist"][number]);
    // The Marsh Road's only challenge is a fight room (no ambush, no miniboss): its core is a fight.
    const road = s.regions.find((r) => r.id === "marsh_road")!;
    road.beats = road.beats.map((b) => (b.beat === "ambush" ? { beat: "combat_room" } : b)).filter((b) => b.beat !== "miniboss") as typeof road.beats;
    return parseSpec(s);
  }
  const blamesFights = /fights?\b[^.]*(cut|playable)|lost its fights|no fights are left|fights?[^.]*unplayable/i;

  it("the written game's core has the road's fight, and only the peace promise takes it out", () => {
    // Without the promise the road's fight is the genre's core there.
    const fighting = crawler();
    fighting.brief.checklist = fighting.brief.checklist.filter((c) => c.check !== "uses_weapon_kind");
    expect(coreOf(fighting, axes).regions["marsh_road"]).toEqual(["combat_room"]);
    // With it, the core has no fight: `coreOf` leaves fights out of a peaceful game's core itself (stream L's
    // story-core work, merged here), and the ladder's base is the game after peace (`peaceBase`), which agrees.
    expect(coreOf(crawler(), axes).regions["marsh_road"]).toBeUndefined();
    expect(coreOf(peaceBase(crawler()), axes).regions["marsh_road"]).toBeUndefined();
  });

  it("a rung is played and lost, the rung that settles the situation is won, and no line blames the fights", async () => {
    const was = play.regional;
    // The situation, not a count of bot runs: the bot loses while the Marsh Road is still the large open
    // overworld, which only the layouts rung (fixes.ts, layoutFix) turns into a medium dungeon. The rung before
    // it (leaving out extras) is played on its two seeds and lost; the layouts rung is won. Peace took the
    // road's fight out, and no rung is refused for it (core_lost).
    const wide = (s: GameSpec) => s.regions.some((r) => r.layout === "top_overworld" || r.size === "L");
    play.regional = (s) => !wide(s);
    try {
      const r = await ladder(crawler(), "none", axes);
      expect(r.ladder.steps, JSON.stringify(r.ladder.runs)).toEqual(["trim", "layouts"]);
      expect(r.ladder.runs.filter((x) => /^trim/.test(x) && /lost/.test(x)).length).toBe(2);
      expect(wide(r.spec)).toBe(false);
      expect(r.ladder.fixes.filter((f) => /core_lost/.test(f) && /fight|waves/.test(f))).toEqual([]);
      expect(fightsIn(r.spec)).toEqual([]);
      expect(r.changes[0]).toMatch(/^You asked for no fighting; the game has none/);
      expect(r.changes.filter((l) => blamesFights.test(l))).toEqual([]);
    } finally {
      play.regional = was;
    }
  }, 240_000);

  it("when every rung fails, the error the creator reads does not say the fights were unplayable", async () => {
    const was = play.regional;
    play.regional = () => false;
    try {
      const err = await ladder(crawler(), "none", axes).then(() => null, (e: Error) => e);
      expect(err).toBeTruthy();
      expect(err!.message).not.toMatch(blamesFights);
      const detail = (err as Error & { detail?: { ladder?: { steps: string[]; fixes: string[] } } }).detail;
      expect(detail?.ladder?.steps.length).toBeGreaterThanOrEqual(3);
      expect((detail?.ladder?.fixes ?? []).filter((f) => /core_lost/.test(f) && /fight|waves/.test(f))).toEqual([]);
    } finally {
      play.regional = was;
    }
  }, 240_000);
});

describe("a promised step that changed kind is told as kept in another form (issue #48, round C)", () => {
  // Round C, tide-knight: the request's "collect 3 Pearl Lanterns and bring them to the Lantern Altar" was told as
  // "no quest asks you to deliver something", while the game still had the player find the lanterns and use the altar.
  const fox = () => structuredClone(FIXTURES.top_lanternfox!);
  const deliveries = (s: ReturnType<typeof fox>) => s.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "deliver");

  it("every delivery became a talk with the person it went to: the note names each step as it is now", () => {
    const before = fox();
    const after = fox();
    for (const st of deliveries(after)) {
      st.text = `Talk to ${after.npcs.find((n) => n.id === st.objective.to)?.name ?? "them"}`;
      st.objective = { ...st.objective, type: "talk", ref: st.objective.to, to: "" };
    }
    const note = promiseNotes(before, after).find((l) => l.startsWith('You asked for "Deliver letters'))!;
    expect(note).toBeDefined();
    expect(note).not.toMatch(/no quest asks you to deliver/);
    expect(note).toMatch(/the game keeps those steps in another form: "Deliver Fen's letter" is now "Talk to [^"]+"/);
    expect(note).toMatch(/because the playtest could not finish the game the first way\.$/);
  });

  it("deliveries that were removed outright are still told as gone", () => {
    const before = fox();
    const after = fox();
    for (const q of after.quests) q.stages = q.stages.filter((st) => st.objective.type !== "deliver");
    const note = promiseNotes(before, after).find((l) => l.startsWith('You asked for "Deliver letters'))!;
    expect(note).toMatch(/no quest asks you to deliver something, because the playtest could not finish the game with it\.$/);
  });
});


describe("a promise about a number of waves (#329)", () => {
  const heart = (n: number): GameSpec => {
    const s = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/white-cell.json", import.meta.url), "utf8")).spec);
    s.brief.checklist.find((c) => c.check === "has_waves")!.n = n;
    return s;
  };
  it("Heart Guard's ten waves keep the promise of ten: no line for the creator", () => {
    expect(promiseNotes(heart(10), heart(10)).filter((l) => /wave/.test(l))).toEqual([]);
  });
  it("a promise of eleven is told with the number the game has", () => {
    expect(promiseNotes(heart(11), heart(11))).toContain('You asked for "Germs pour in as waves that grow bigger, and you must survive 10 of them"; the game has 10 waves of enemies.');
  });
});

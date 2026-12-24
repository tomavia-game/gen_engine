/** The generator version compile writes: 2 for a defended pylon in a top arena (#69 d), 3 for a new regional top view with people (#316, #318), none otherwise. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ARENA_PYLONS, GEN_CLEAR_WALKS, GEN_FIGHT_PLACES, GEN_ONE_COPY, GEN_OPEN_SECRETS, GEN_OWN_GATES, GEN_OWN_STAIRS, GEN_PEOPLE_AT, GEN_PEOPLE_SEEN, GEN_PUZZLE_OUTSIDE, GEN_ROOM_PEOPLE, GEN_SECRET_HOLLOW, parseSpec, GEN_PATH_WIDTH, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { build } from "../stages/repair";
import { rebuildGate, sectionsOf } from "../revise/run";
import { hasDefendedArenaPylon, hasGatedChoice, hasTopViewPeople, settleGenVersion, settleOpenGenVersion, hasDungeonStairs, hasOutdoorPuzzle } from "./gen";

const recompile = (spec: GameSpec) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
};

describe("generator version (meta.gen)", () => {
  it("a compiled game with a defended pylon in a top arena gets GEN_ARENA_PYLONS or later", () => {
    const file = path.join(__dirname, "../../smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(spec.meta.gen).toBeUndefined();
    expect(hasDefendedArenaPylon(spec)).toBe(true);
    const s = structuredClone(spec);
    settleGenVersion(s);
    expect(s.meta.gen).toBe(GEN_ARENA_PYLONS);
    expect(recompile(spec).meta.gen).toBeGreaterThanOrEqual(GEN_ARENA_PYLONS);
  });

  it("a top-view game whose key item could lie twice, or whose hero cannot break a secret's screen, gets version 3 (#307, #299)", () => {
    const stored = (slug: string) => parseSpec((JSON.parse(readFileSync(path.join(__dirname, `../../../../docs/study/2026-12-23/bundles/${slug}.json`), "utf8")) as { spec: unknown }).spec);
    const night = stored("museum-night"), tiles = stored("pharaoh-tiles");
    expect(night.meta.gen).toBeUndefined();
    expect(tiles.meta.gen).toBeUndefined();
    expect(recompile(night).meta.gen).toBe(GEN_ONE_COPY);
    expect(recompile(tiles).meta.gen).toBe(GEN_OPEN_SECRETS);
    const single = structuredClone(tiles);
    single.objects = single.objects.filter((o) => o.item !== "jackal_key");
    single.weapons.find((w) => w.id === "reed_pen")!.kind = "melee_swing";
    settleGenVersion(single);
    expect(single.meta.gen).toBeUndefined();
  });

  it("a new regional top view with people gets the version that shows them where the game says", () => {
    const want = Math.max(GEN_PEOPLE_SEEN, GEN_PEOPLE_AT);
    expect(recompile(FIXTURES.top_lanternfox!).meta.gen).toBe(want);
    const empty = structuredClone(FIXTURES.top_lanternfox!);
    empty.npcs = [];
    settleGenVersion(empty, true);
    expect(empty.meta.gen).toBeUndefined();
  });

  it("a new open world with a vehicle that drives on land gets GEN_PATH_WIDTH; a rebuild, a world without one and one with a defended object do not", () => {
    const gen = (isNew: boolean, edit?: (s: GameSpec) => void) => {
      const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
      for (const l of s.regions.flatMap((r) => r.landmarks)) l.interior = false;
      edit?.(s);
      settleOpenGenVersion(s, isNew);
      return s.meta.gen;
    };
    expect(gen(true)).toBe(GEN_PATH_WIDTH);
    expect(gen(false)).toBeUndefined();
    expect(gen(true, (s) => (s.vehicles = s.vehicles!.filter((v) => v.kind === "boat")))).toBeUndefined();
    expect(gen(true, (s) => (s.quests[0]!.stages[0]!.objective = { ...s.quests[0]!.stages[0]!.objective, type: "defend", ref: s.objects[0]!.id }))).toBeUndefined();
  });

  it("compile writes the version into a new open world, and a rebuild of one keeps what it had, 3 or none", async () => {
    const stored = OPEN_FIXTURES.open_saltmarrow!;
    expect(recompile(stored).meta.gen).toBe(GEN_PATH_WIDTH);
    const run = { seed: stored.meta.seed, axes: decompile(stored).axes };
    expect(build(run, sectionsOf(stored)).spec.meta.gen).toBeUndefined();
    const current = structuredClone(stored);
    current.meta.gen = GEN_PATH_WIDTH;
    const gate = await rebuildGate(run, current, sectionsOf(current));
    expect(build(run, { ...sectionsOf(current), keep: gate.keep! }).spec.meta.gen).toBe(GEN_PATH_WIDTH);
  }, 120_000);

  it("a new top view with a puzzle outside a dungeon gets GEN_PUZZLE_OUTSIDE, people or not (#326)", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.npcs = [];
    expect(hasOutdoorPuzzle(s)).toBe(false);
    const r = s.regions.find((x) => x.layout === "top_overworld" || x.layout === "top_town")!;
    r.beats.splice(1, 0, { beat: "puzzle", ref: "" });
    expect(hasOutdoorPuzzle(s)).toBe(true);
    const old = structuredClone(s);
    settleGenVersion(old);
    expect(old.meta.gen).toBeUndefined();
    settleGenVersion(s, true);
    expect(s.meta.gen).toBe(GEN_PUZZLE_OUTSIDE);
  });

  it("a new open world with a person in a room gets GEN_ROOM_PEOPLE, a stored one and one without keep what they have (#327)", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    s.vehicles = [];
    settleOpenGenVersion(s, false);
    expect(s.meta.gen ?? 1).toBeLessThan(GEN_ROOM_PEOPLE);
    settleOpenGenVersion(s, true);
    expect(s.meta.gen).toBe(GEN_ROOM_PEOPLE);
    const none = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    for (const r of none.regions) for (const l of r.landmarks) l.interior = false;
    none.vehicles = [];
    settleOpenGenVersion(none, true);
    expect(none.meta.gen ?? 1).toBeLessThan(GEN_ROOM_PEOPLE);
  });

  it("a rebuild of a stored top view keeps its version, also when the edit adds its first person or removes the last", async () => {
    const people = FIXTURES.top_lanternfox!;
    const run = { seed: people.meta.seed, axes: decompile(people).axes };
    expect(build(run, sectionsOf(people)).spec.meta.gen).toBeUndefined();

    const current = structuredClone(people);
    current.meta.gen = GEN_PEOPLE_SEEN;
    const gate = await rebuildGate(run, current, sectionsOf(current));
    expect(gate.keep!.some((k) => k.path === "meta.gen" && k.stored === GEN_PEOPLE_SEEN)).toBe(true);
    const sections = sectionsOf(current);
    expect(build(run, { ...sections, keep: gate.keep! }).spec.meta.gen).toBe(GEN_PEOPLE_SEEN);
    const emptied = { ...sections, keep: gate.keep!, skeleton: { ...sections.skeleton, npcs: [] } };
    expect(build(run, emptied).spec.meta.gen).toBe(GEN_PEOPLE_SEEN);
  }, 120_000);

  it("a compiled side-view game with a hub gets GEN_SECRET_HOLLOW, and a stored one keeps what it has", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-16/bundles/tide-knight.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(spec.meta.gen).toBeUndefined();
    expect(recompile(spec).meta.gen).toBe(GEN_SECRET_HOLLOW);
  });

  it("a side-view region with a free way and a gated way needs GEN_OWN_GATES", () => {
    const s = structuredClone(FIXTURES.side_emberwake!);
    expect(hasGatedChoice(s)).toBe(false);
    s.regions[0]!.connections.push({ to: s.regions[2]!.id });
    expect(hasGatedChoice(s)).toBe(true);
    settleGenVersion(s);
    expect(s.meta.gen).toBe(GEN_OWN_GATES);
  });

  it("a new dungeon with a way on gets GEN_OWN_STAIRS, a stored one keeps what it has", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-23/bundles/museum-night.json");
    const s = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    s.npcs = [];
    delete s.meta.gen;
    expect(hasDungeonStairs(s)).toBe(true);
    settleGenVersion(s, true);
    expect(s.meta.gen).toBe(GEN_OWN_STAIRS);
  });

  it("a new arena whose rule sends foes to a named place gets GEN_FIGHT_PLACES, a stored one keeps what it has (#328)", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-23/bundles/white-cell.json");
    const s = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    s.npcs = [];
    delete s.meta.gen;
    settleGenVersion(s);
    expect(s.meta.gen).toBeUndefined();
    settleGenVersion(s, true);
    expect(s.meta.gen).toBe(GEN_FIGHT_PLACES);
  });

  it("a new side-view game whose step pays a move, or with a climb that teaches the double jump, gets version 3, a stored one keeps what it has (#307)", () => {
    const s = parseSpec(structuredClone(FIXTURES.side_emberwake!));
    const settled = (spec: GameSpec, isNew: boolean) => {
      const c = structuredClone(spec);
      settleGenVersion(c, isNew);
      return c.meta.gen;
    };
    const paying = structuredClone(s);
    const step = paying.quests.flatMap((q) => q.stages).find((t) => paying.regions.some((r) => r.id === t.objective.ref || r.boss === t.objective.ref || r.landmarks.some((l) => l.id === t.objective.ref)))!;
    step.then.push({ ...paying.rules[0]!.do[0]!, do: "grant_ability", ref: "glide", n: 1 });
    const climb = structuredClone(s);
    climb.regions.find((r) => r.layout === "side_vertical")!.beats.splice(1, 0, { beat: "teach", ref: "double_jump" });
    for (const spec of [paying, climb]) {
      expect(settled(spec, true)).toBe(GEN_CLEAR_WALKS);
      expect(settled(spec, false)).toBeUndefined();
    }
  });

  it("no other fixture gets one, so their compiled specs are unchanged", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      expect(hasDefendedArenaPylon(s), name).toBe(false);
      if (!s.open && !hasTopViewPeople(s) && !hasDungeonStairs(s)) expect(recompile(s).meta.gen, name).toBeUndefined();
    }
  });
});

import { describe, expect, it } from "vitest";
import {
  BLOCK_KINDS, BOSS_PATTERNS, ELEMENTS, ENEMY_ARCHETYPES, OBJECT_TYPES, VISUAL_STATES, WEAPON_KINDS, parseSpec, type GameSpec,
} from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { ARCHETYPE_REACH, BLOCK_REACH, ELEMENT_REACH, OBJECT_REACH, PATTERN_REACH, WEAPON_REACH, reachableStates } from "./reach";
import { visualStateIssues } from "./check";
import { runStatic } from "../static";

const ROWS = new Set(VISUAL_STATES.map((r) => r.id));
const clone = (s: GameSpec): GameSpec => structuredClone(s);

describe("reachableStates", () => {
  it("has a decision for every vocabulary id that can burn, explode, break or change a look", () => {
    // Keyed by every id: a new id fails here until someone writes what it reaches (or "none").
    const tables: [Record<string, unknown>, Record<string, unknown>][] = [
      [WEAPON_KINDS, WEAPON_REACH], [ENEMY_ARCHETYPES, ARCHETYPE_REACH], [BOSS_PATTERNS, PATTERN_REACH],
      [ELEMENTS, ELEMENT_REACH], [OBJECT_TYPES, OBJECT_REACH], [BLOCK_KINDS, BLOCK_REACH],
    ];
    for (const [vocab, table] of tables) expect(Object.keys(table).sort()).toEqual(Object.keys(vocab).sort());
    const named = [WEAPON_REACH, ARCHETYPE_REACH, PATTERN_REACH, OBJECT_REACH].flatMap((t) => Object.values(t).flatMap((v) => (v === "none" ? [] : v)));
    named.push(...Object.values(BLOCK_REACH).flatMap((b) => b.states));
    for (const id of named) expect(ROWS, id).toContain(id);
  });

  it("only reaches states the table has, on every fixture", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const needs = reachableStates(spec);
      expect(needs.length, name).toBeGreaterThan(0);
      for (const n of needs) expect(ROWS, `${name}: ${n.state}`).toContain(n.state);
      // Most seen first.
      for (let i = 1; i < needs.length; i++) expect(needs[i - 1]!.seen).toBeGreaterThanOrEqual(needs[i]!.seen);
    }
  });

  it("gives every vehicle with a wreck class its five states and the class wrecks as slots; mounts get none", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const needs = reachableStates(city);
    for (const v of city.vehicles ?? []) {
      const mine = needs.filter((n) => n.subject === v.id).map((n) => n.state).sort();
      if (v.kind === "mount") expect(mine).toEqual([]);
      else expect(mine).toEqual(["vehicle.burning", "vehicle.dented", "vehicle.explode", "vehicle.smoking", "vehicle.wreck"]);
    }
    const wreck = needs.find((n) => n.state === "vehicle.wreck")!;
    expect(wreck.slots[0]).toBe(`vehicle:${wreck.subject}#wreck`);
    expect(wreck.slots[1]).toMatch(/^vehicle:_wreck_/);
    expect(needs.find((n) => n.state === "world.explosion")?.slots).toEqual(["fx:explosion", "fx:smoke"]);
  });

  it("reaches explosions, statuses, phases and breaking from the mechanics that cause them", () => {
    const side = clone(FIXTURES.side_emberwake!);
    const base = new Set(reachableStates(side).map((n) => n.state));
    expect(base.has("player.hurt")).toBe(true);

    side.enemies[0]!.archetype = "exploder";
    side.weapons[0]!.element = "fire";
    side.weapons[0]!.kind = "thrown_bomb";
    side.bosses[0]!.phases = [
      { untilHpPct: 50, attacks: [{ pattern: "bomb_lob", power: 3, speed: 3, element: "poison", minion: "" }], bark: "" },
      { untilHpPct: 0, attacks: [{ pattern: "enrage", power: 3, speed: 3, element: "none", minion: "" }], bark: "" },
    ];
    side.objects.push({ id: "crate_x", type: "breakable", name: "", region: side.regions[0]!.id, at: "", item: "", flag: "", text: "", hidden: false });
    const needs = reachableStates(parseSpec(side));
    const has = (state: string, subject?: string) => needs.some((n) => n.state === state && (!subject || n.subject === subject));
    expect(has("world.explosion")).toBe(true);
    expect(has("enemy.burning")).toBe(true);
    expect(has("boss.burning")).toBe(true);
    expect(has("player.poisoned")).toBe(true);
    expect(has("enemy.tell", side.enemies[0]!.id)).toBe(true);
    expect(has("boss.phase", side.bosses[0]!.id)).toBe(true);
    expect(has("boss.enraged", side.bosses[0]!.id)).toBe(true);
    expect(has("object.broken", "crate_x")).toBe(true);
    expect(has("object.broken", "*")).toBe(true);
  });

  it("reaches cracks and breaking for the blocks of a survival world, with debris by material", () => {
    const vale = OPEN_FIXTURES.open_sundered_vale!;
    const needs = reachableStates(vale);
    const tree = (vale.blocks ?? []).find((b) => b.kind === "tree")!;
    const mined = needs.find((n) => n.state === "block.mined" && n.subject === tree.id)!;
    expect(mined.slots).toEqual([`block:${tree.id}#mined`, "fx:debris_wood"]);
    expect(needs.some((n) => n.state === "block.cracked" && n.subject === tree.id)).toBe(true);
  });

  it("is fast", () => {
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) for (const s of Object.values(FIXTURES)) reachableStates(s);
    expect((performance.now() - t0) / 200).toBeLessThan(5);
  });
});

describe("visual.state_uncovered", () => {
  it("never fires on the reference games with the table as it stands", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      expect(visualStateIssues(spec), name).toEqual([]);
      expect(runStatic(spec).issues.filter((i) => i.code === "visual.state_uncovered"), name).toEqual([]);
    }
  });

  it("fires for a reachable state whose row has no stand-in, and for a state with no row", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const noStandIn = VISUAL_STATES.map((r) => (r.id === "vehicle.wreck" ? { ...r, standIn: undefined as never } : r));
    const issues = visualStateIssues(city, noStandIn);
    const vehicles = (city.vehicles ?? []).filter((v) => v.kind !== "mount");
    expect(issues.length).toBe(vehicles.length);
    expect(issues[0]).toMatchObject({ code: "visual.state_uncovered", severity: "warn" });
    expect(issues[0]!.path).toMatch(/^visuals\.vehicle\.wreck\./);
    const noRow = VISUAL_STATES.filter((r) => r.id !== "world.explosion");
    expect(visualStateIssues(city, noRow).map((i) => i.path)).toEqual(["visuals.world.explosion.*"]);
  });
});

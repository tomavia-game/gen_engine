/**
 * A finale written "clear the boss's building, then defeat the boss" (issue #73): the clear
 * stage counts the guards only, so the boss is fought under his own stage; a begin call is not
 * played after the fact: not after the mission it belongs to ended in the tick the call's stage
 * began, nor from a boss who is down.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { districtAt, type GameSpec, type SimEvent } from "@gen/spec";
import { memory } from "../../area";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { startQuest } from "../../logic/quests";
import { run } from "../../testing";
import { live, openGame, openSpec, quest } from "../core/test-helpers";
import { openTestWorld } from "../core/testworld";
import { setMissionDeps } from "./deps";
import { story } from "../story/data";

let restore: (() => void) | null = null;
beforeEach(() => {
  restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const TOWER = "nightjar_tower";
const TAUNT = "So you came all the way up. Good.";

/** Saltmarrow with two guards placed in the tower (the test world puts Madame Orrin there), and these quests. */
function towerGame(quests: Record<string, unknown>[], mut?: (s: GameSpec) => void): Game {
  const spec = openSpec("open_saltmarrow", true, (s) => {
    s.quests = quests.map((q) => quest(q));
    mut?.(s);
  });
  const world = openTestWorld(spec, 1);
  world.areas[TOWER]!.spawns.push(
    { uid: "tg1", kind: "enemy", ref: "tower_guard", x: 3, y: 3 },
    { uid: "tg2", kind: "enemy", ref: "tower_guard", x: 16, y: 3 },
  );
  return openGame(spec, {}, 1, world);
}

const finale = (stages: Record<string, unknown>[], mission = true) => ({
  id: "fin", title: "The Glass Queen", desc: "Clear the tower and defeat Madame Orrin.", main: true, stages,
  ...(mission ? { mission: { kind: "finale", giver: "rook_tamsin", reward: 1 } } : {}),
});

const clearThenBoss = [
  { text: "Clear the Tower Guards", objective: { type: "clear", ref: TOWER } },
  { text: "Defeat Madame Orrin", objective: { type: "defeat", ref: "glass_queen" }, begin: [{ do: "call", ref: "vesper_kade", text: TAUNT }] },
];

const qstate = (g: Game) => g.d.quests.find((q) => q.id === "fin")!;
const guards = (g: Game) => live(g).filter((e) => e.kind === "enemy" && e.ref === "tower_guard" && e.alive);

/** Into the tower with the mission on its first stage. */
function enter(g: Game): void {
  g.inject({ area: TOWER });
  run(g, 2);
  expect(g.area.id).toBe(TOWER);
  // Accepted as a player accepts it (offers.ts), so its first stage begins like any other.
  startQuest(g, "fin");
  run(g, 1);
}

/** Defeated for good, as the area remembers a kill. */
function kill(g: Game, e: Entity): void {
  memory(g, g.area.id).gone.push(e.uid);
  g.remove(e);
}

function killGuards(g: Game): SimEvent[] {
  for (const e of guards(g)) kill(g, e);
  return run(g, 3);
}

describe("a mission's clear stage before the defeat of the area's boss (#73)", () => {
  it("passes once the guards are down; the boss is fought under his own stage", () => {
    const g = towerGame([finale(clearThenBoss)]);
    enter(g);
    expect(guards(g)).toHaveLength(2);
    expect(g.state.quests.find((q) => q.id === "fin")!.instruction).toMatch(/^Defeat every enemy in the Nightjar Tower \(2 left\)/);
    killGuards(g);
    const q = qstate(g);
    expect(q.state).toBe("active");
    expect(q.stage).toBe(1);
    expect(live(g).some((e) => e.kind === "boss" && e.alive)).toBe(true);
    expect(g.state.quests.find((x) => x.id === "fin")!.instruction).toMatch(/^Defeat Madame Orrin/);
  });

  it("the guide never names the boss while the guards are the step, whatever the boss summons", () => {
    const g = towerGame([finale(clearThenBoss)]);
    enter(g);
    const boss = live(g).find((e) => e.kind === "boss")!;
    // Down to one guard, with two of the boss's summons about: the count and the step are the guard's.
    kill(g, guards(g)[0]!);
    run(g, 2);
    // Two of the boss's summons (boss/helpers spawnMinion marks them with ai.boss), next to the player.
    for (const x of [8, 12]) {
      const m = spawnEnemy(g, "nightjar_shooter", x, 10, true)!;
      m.ai.boss = boss.id;
    }
    for (let i = 0; i < 5; i++) {
      g.d.guideDirty = true;
      run(g, 1);
      const text = g.state.quests.find((x) => x.id === "fin")!.instruction;
      expect(text).toMatch(/^Defeat every enemy in the Nightjar Tower \(1 left\)/);
      expect(text).not.toMatch(/Madame Orrin/);
    }
    // The last guard down: the summons do not hold the clear, and the boss is the next stage.
    kill(g, guards(g)[0]!);
    run(g, 3);
    expect(qstate(g).stage).toBe(1);
  });

  it("the same in a district of the open map: its placed boss is left to the defeat stage", () => {
    const spec = openSpec("open_saltmarrow", true, (s) => {
      s.quests = [quest(finale([
        { text: "Clear the Glass Mile", objective: { type: "clear", ref: "glass_mile" } },
        { text: "Defeat Madame Orrin", objective: { type: "defeat", ref: "glass_queen" } },
      ]))];
    });
    const world = openTestWorld(spec, 1);
    const a = world.areas.open!;
    const d = a.open!.districts.find((x) => x.regionId === "glass_mile")!;
    // Far from the player's start, so nothing streams in or fights during the test.
    a.spawns.push({ uid: "queen_street", kind: "boss", ref: "glass_queen", x: d.center.x, y: d.center.y });
    const g = openGame(spec, {}, 1, world);
    g.d.regionsSeen.push("glass_mile");
    const mem = memory(g, a.id);
    for (const sp of a.spawns) if (sp.kind === "enemy" && districtAt(a, sp.x, sp.y) === "glass_mile") mem.gone.push(sp.uid);
    startQuest(g, "fin");
    run(g, 2);
    expect(qstate(g).stage).toBe(1);
  });

  it("a quest that is not a mission keeps the rule: a region is clear only once its boss is down", () => {
    const g = towerGame([finale(clearThenBoss, false)]);
    enter(g);
    killGuards(g);
    expect(qstate(g).stage).toBe(0);
  });
});

describe("begin calls and a stage that passes the tick it begins (#73)", () => {
  it("the calls of a mission that is over in the tick its last stages began are not played after it", () => {
    // Already inside the tower when the mission starts: it is done at once, and its call would ring after the end.
    const g = towerGame([finale([
      { text: "Enter the Nightjar Tower", objective: { type: "reach", ref: TOWER }, begin: [{ do: "call", ref: "vesper_kade", text: TAUNT }] },
    ])]);
    g.inject({ area: TOWER });
    run(g, 2);
    startQuest(g, "fin");
    const ev = run(g, 200);
    expect(qstate(g).state).toBe("done");
    expect(ev.some((e: SimEvent) => e.t === "call" && e.text === TAUNT)).toBe(false);
    expect(story(g).queue.some((c) => c.text === TAUNT)).toBe(false);
  });

  it("with the mission still on, the call of a stage passed at once still introduces what comes next", () => {
    const g = towerGame([finale([
      { text: "Enter the Nightjar Tower", objective: { type: "reach", ref: TOWER }, begin: [{ do: "call", ref: "vesper_kade", text: TAUNT }] },
      { text: "Defeat Madame Orrin", objective: { type: "defeat", ref: "glass_queen" } },
    ])]);
    g.inject({ area: TOWER });
    run(g, 2);
    startQuest(g, "fin");
    const ev = run(g, 200);
    expect(qstate(g).stage).toBe(1);
    expect(ev.some((e: SimEvent) => e.t === "call" && e.text === TAUNT)).toBe(true);
  });

  it("a boss's own call does not ring once he is down", () => {
    // The study game's boss was also an NPC with a pre-fight call; it rang after he died.
    const g = towerGame([finale(clearThenBoss.map((st, i) => (i === 1 ? { ...st, begin: [{ do: "call", ref: "glass_queen", text: TAUNT }] } : st)))], (s) => {
      s.npcs.push({ ...structuredClone(s.npcs.find((n) => n.id === "vesper_kade")!), id: "glass_queen", name: "Madame Orrin" });
    });
    enter(g);
    g.d.bossesDown.push("glass_queen");
    const ev = [...killGuards(g), ...run(g, 200)];
    expect(ev.some((e: SimEvent) => e.t === "call" && e.text === TAUNT)).toBe(false);
  });

  it("is played when the stage is still on after its first tick", () => {
    const g = towerGame([finale(clearThenBoss)]);
    enter(g);
    const ev = [...killGuards(g), ...run(g, 200)];
    expect(ev.some((e: SimEvent) => e.t === "call" && e.text === TAUNT)).toBe(true);
  });
});

/** Missions with the real crime system: escape, the wanted and spotted fail conditions, reputation rewards. */
import { describe, expect, it } from "vitest";
import { FACTION, Flag, STORY, WANTED } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { run } from "../../testing";
import { openGame, openSpec, quest } from "../core/test-helpers";
import { crime } from "./data";
import { repOf } from "./factions";
import { onRoad, put, ROAD_Y } from "./test-helpers";

const mission = (id: string, stages: Record<string, unknown>[], extra: Record<string, unknown> = {}) => ({
  id, title: "Test Job", desc: "A job for the test.", main: true, stages, mission: { kind: "story", giver: "rook_tamsin", reward: 1, ...extra },
});

function game(quests: Record<string, unknown>[]): Game {
  const g = openGame(openSpec("open_saltmarrow", true, (s) => (s.quests = quests.map((q) => quest(q)))), { camps: 0 });
  crime(g).spawnT = 1e9;
  return g;
}

const qstate = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!;

function start(g: Game, id: string): void {
  g.inject({ quests: { [id]: 0 }, godMode: true });
  run(g, 1);
}

describe("missions and the wanted level", () => {
  it("add_wanted in begin actions raises real stars; escape completes only when they are lost", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "escape", n: 1 }, begin: [{ do: "add_wanted", n: 2 }] }])]);
    onRoad(g, 120.5);
    start(g, "m");
    expect(crime(g).stars).toBe(2);
    run(g, 30);
    expect(qstate(g, "m").state).toBe("active");
    onRoad(g, 120.5 + WANTED.searchRadius[2]! + 5);
    run(g, Math.round((WANTED.escape[2]! + WANTED.escape[1]!) * 60) + 10);
    expect(crime(g).stars).toBe(0);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("the wanted fail condition reads the real level", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "wanted", n: 2 }] }])]);
    onRoad(g, 120.5);
    start(g, "m");
    g.inject({ wanted: 2 });
    run(g, 2);
    expect(g.state.open!.failed?.why).toBe("You reached 2 wanted stars.");
  });

  it("spotted: a hostile member of the faction in sight fails the stage once its notice fills; neutral ones do not count", () => {
    const g = game([mission("m", [{ text: "y", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "spotted", ref: "nightjar" }] }])]);
    onRoad(g, 120.5);
    start(g, "m");
    const thug = put(g, "nightjar_thug", 126.5, ROAD_Y);
    run(g, 5);
    expect(g.state.mode).toBe("playing");
    thug.ai.owProv = true;
    // Not at first sight (M1 stealth): the thug's notice fills over STORY.noticeFill seconds first.
    run(g, 3);
    expect(g.state.mode).toBe("playing");
    run(g, Math.ceil(STORY.noticeFill * 60) + 30);
    expect(g.state.open!.failed?.why).toBe("The Nightjar Syndicate saw you.");
  });

  it("mission rep rewards move reputation in tiers", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "escape", n: 1 } }], { rep: [{ faction: "brass_gulls", n: 2 }, { faction: "nightjar", n: -1 }] })]);
    onRoad(g, 120.5);
    start(g, "m");
    run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
    expect(repOf(g, "brass_gulls")).toBe(FACTION.repTier[1]);
    expect(repOf(g, "nightjar")).toBe(-FACTION.repTier[0]!);
  });

  it("foes a stage spawns to be defeated come to fight, even from a faction that is neutral to the player", () => {
    const g = game([mission("m", [{ text: "Defeat 2 Gull Deckhands at Pier Four", objective: { type: "defeat", ref: "gull_deckhand", n: 2 }, begin: [{ do: "spawn_enemy", ref: "gull_deckhand", n: 2, at: "pier_four" }] }])]);
    onRoad(g, 120.5);
    start(g, "m");
    run(g, 2);
    const spawned = (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.ref === "gull_deckhand" && e.ai.owMission === "m");
    expect(spawned.length).toBe(2);
    for (const e of spawned) {
      expect(e.flags & Flag.Hostile).toBeTruthy();
      expect(e.flags & Flag.Neutral).toBeFalsy();
    }
    // A member of the same faction the stage did not spawn stays neutral.
    const other = put(g, "gull_deckhand", 126.5, ROAD_Y);
    run(g, 1);
    expect(other.flags & Flag.Neutral).toBeTruthy();
  });

  it("officers a defeat stage sends are hostile without stars; members a stage posts for another objective keep their attitude", () => {
    const g = game([mission("m", [
      { text: "Defeat 2 Watch Officers at Pier Four", objective: { type: "defeat", ref: "watch_officer", n: 2 }, begin: [{ do: "spawn_enemy", ref: "watch_officer", n: 2, at: "pier_four" }, { do: "spawn_enemy", ref: "gull_deckhand", n: 1, at: "pier_four" }] },
    ])]);
    onRoad(g, 120.5);
    start(g, "m");
    run(g, 2);
    expect(crime(g).stars).toBe(0);
    const mine = (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.ai.owMission === "m");
    const cops = mine.filter((e) => e.ref === "watch_officer");
    expect(cops.length).toBe(2);
    for (const e of cops) expect(e.flags & Flag.Hostile).toBeTruthy();
    const deckhand = mine.find((e) => e.ref === "gull_deckhand")!;
    expect(deckhand.flags & Flag.Neutral).toBeTruthy();
  });
});

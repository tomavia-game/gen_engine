import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Flag, OPEN_FAIR, SIM_FOES_POSTED } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { loadArea } from "../../area";
import { damage } from "../../combat/damage";
import { startQuest } from "../../logic/quests";
import { run } from "../../testing";
import { hostileClear } from "../core";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";
import { failStage, retryStage } from "./stages";

let restore: (() => void) | null = null;
beforeEach(() => {
  restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const AT = "pier_four";
const FOE = "nightjar_shooter";

function game(sim: number | undefined, first = AT): Game {
  return openGame(openSpec("open_saltmarrow", true, (s) => {
    if (sim) s.meta.sim = sim;
    else delete s.meta.sim;
    s.quests = [quest({
      id: "job", title: "Job", desc: "Go there and fight.", main: true,
      stages: [
        { text: "Reach the pier", objective: { type: "reach", ref: first, n: 1 } },
        { text: "Defeat 3 Nightjar Shooters", objective: { type: "defeat", ref: FOE, n: 3 }, begin: [{ do: "spawn_enemy", ref: FOE, n: 3, at: AT }] },
      ],
      mission: { kind: "story", at: "glass_plaza", reward: 1 },
    })];
  }));
}

const foes = (g: Game) => live(g).filter((e) => e.kind === "enemy" && e.ai.owMission === "job" && e.alive && !e.gone);
const dist = (e: { x: number; y: number }, p: { x: number; y: number }) => Math.hypot(e.x - p.x, e.y - p.y);
const spot = (g: Game) => landmarkPoint(g, AT)!;

function beginAt(g: Game, dx: number): void {
  place(g, spot(g).x + dx, spot(g).y);
  run(g, 2);
  startQuest(g, "job");
}

function arrive(g: Game): Entity[] {
  const p = spot(g);
  place(g, p.x, p.y);
  g.d.landmarksSeen.push(AT);
  run(g, 2);
  expect(g.d.quests[0]!.stage).toBe(1);
  return foes(g);
}

describe("foes a stage sends stand at the place before the player gets there (#331)", () => {
  it("are posted harmless while the player is on the way, and are the ones fought on arrival", () => {
    const g = game(SIM_FOES_POSTED);
    beginAt(g, 60);
    const posted = foes(g);
    expect(posted).toHaveLength(3);
    for (const e of posted) {
      expect(dist(e, spot(g))).toBeLessThanOrEqual(OPEN_FAIR.postReach);
      expect(dist(e, g.player)).toBeGreaterThan(OPEN_FAIR.minSpawnDistance);
      expect(e.flags & Flag.Hostile).toBe(0);
    }
    const ids = posted.map((e) => e.id).sort();
    const met = arrive(g);
    expect(met.map((e) => e.id).sort()).toEqual(ids);
    for (const e of met) {
      expect(e.flags & Flag.Hostile).not.toBe(0);
      expect(e.spawnT).toBeGreaterThan(1);
      expect(dist(e, spot(g))).toBeLessThanOrEqual(OPEN_FAIR.postReach);
    }
    const t = g.d.state.guide!.target!;
    expect(dist(t, spot(g))).toBeLessThanOrEqual(OPEN_FAIR.postReach);
  });

  it("do no harm before their stage, even to a player standing on them", () => {
    const g = game(SIM_FOES_POSTED, "lighthouse_point");
    beginAt(g, 60);
    run(g, 60);
    const e = foes(g)[0]!;
    place(g, e.x, e.y);
    const hp = g.player.hp;
    run(g, 120);
    expect(g.d.quests[0]!.stage).toBe(0);
    expect(g.player.hp).toBe(hp);
    expect(live(g).some((x) => x.kind === "projectile" && x.flags & Flag.Hostile)).toBe(false);
  });

  it("appear at least minSpawnDistance away: with the player at the place, only once they have stepped back", () => {
    const g = game(SIM_FOES_POSTED);
    beginAt(g, 12);
    run(g, 30);
    expect(foes(g)).toHaveLength(0);
    place(g, spot(g).x + 45, spot(g).y);
    run(g, 2);
    expect(foes(g)).toHaveLength(3);
  });

  it("count when they fall before their stage", () => {
    const g = game(SIM_FOES_POSTED);
    beginAt(g, 60);
    run(g, 60);
    const first = foes(g)[0]!;
    first.spawnT = 0;
    damage(g, first, 1e6, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "melee" });
    run(g, 30);
    expect(foes(g)).toHaveLength(2);
    expect(arrive(g)).toHaveLength(2);
    expect(g.d.quests[0]!.progress).toBe(1);
  });

  it("stand there again after a retry, which begins out of their sight", () => {
    const g = game(SIM_FOES_POSTED);
    beginAt(g, 60);
    arrive(g);
    failStage(g, "job", "test");
    retryStage(g);
    run(g, 2);
    const again = foes(g);
    expect(again).toHaveLength(3);
    for (const e of again) {
      expect(dist(e, spot(g))).toBeLessThanOrEqual(OPEN_FAIR.postReach);
      expect(dist(e, g.player)).toBeGreaterThan(hostileClear(g));
    }
  });

  it("are still at the place when the player comes back out of a building", () => {
    const g = game(SIM_FOES_POSTED);
    beginAt(g, 60);
    arrive(g);
    const inside = Object.values(g.world.areas).find((a) => !a.open)!;
    loadArea(g, inside.id, "", null);
    run(g, 5);
    loadArea(g, "open", "", spot(g));
    run(g, 2);
    const again = foes(g);
    expect(again).toHaveLength(3);
    for (const e of again) expect(dist(e, spot(g))).toBeLessThanOrEqual(OPEN_FAIR.postReach + 1);
  });

  it.each([undefined, 3])("a stored game (sim %s) plays as before: nobody is posted, and the foes are sent out of sight", (sim) => {
    const g = game(sim);
    beginAt(g, 60);
    run(g, 60);
    expect(foes(g)).toHaveLength(0);
    for (const e of arrive(g)) expect(dist(e, g.player)).toBeGreaterThan(hostileClear(g) - 1);
  });
});

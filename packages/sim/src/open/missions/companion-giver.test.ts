/**
 * Issue #150: a giver who follows the player as a companion offered his missions wherever he walked (a Pier Row
 * bounty offered in the Tar Yards), and a defeat stage's guide hunted ambient foes of the same kind instead of the
 * ones the stage sent. A giver's missions are offered at his own place (his district, or the mission's place), and
 * a defeat stage that sends its own foes points at them, or at where they are sent, never at others of the kind.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Button, districtAt, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { stageInstruction } from "../../guide";
import { spawnEnemy } from "../../spawn";
import { run } from "../../testing";
import { walkable } from "../core";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { life } from "../life/data";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";

let restore: (() => void) | null = null;
beforeEach(() => (restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false })));
afterEach(() => restore?.());

/** Rook (Old Quarter) gives a bounty sending three thugs to Rook's Garage, and follows the player as a companion. */
const bounty = quest({
  id: "bounty", title: "Garage Bounty", desc: "Rook pays you to put down 3 thugs at the garage.", main: false,
  stages: [{ text: "Defeat 3 thugs", objective: { type: "defeat", ref: "nightjar_thug", n: 3 }, begin: [{ do: "spawn_enemy", ref: "nightjar_thug", n: 3, at: "rooks_garage" }] }],
  mission: { kind: "side", giver: "rook_tamsin", reward: 1 },
});

function game(mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec("open_saltmarrow", true, (s) => {
    s.quests = [bounty];
    s.open!.life = { talk: true, rob: false, events: 0, eventKinds: [], companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "", after: "" }] };
    for (const r of s.regions) r.enemies = [];
    mut?.(s);
  }), { camps: 0 });
}

/** A walkable spot in `district`, as far as possible from (x, y) is not needed: the first found. */
function spotIn(g: Game, district: string): { x: number; y: number } {
  const a = g.area;
  for (let y = 4; y < a.h - 4; y += 3) for (let x = 4; x < a.w - 4; x += 3) {
    if (districtAt(a, x, y) === district && walkable(g, x + 0.5, y + 0.5) && walkable(g, x + 1.5, y + 0.5)) return { x: x + 0.5, y: y + 0.5 };
  }
  throw new Error(`no spot in ${district}`);
}

/** Rook joins and stands beside the player at `at`; the player faces him and presses Interact. */
function talkToFollowingRook(g: Game, at: { x: number; y: number }): Entity {
  g.inject({ companions: ["rook_tamsin"] });
  run(g, 2);
  const rook = g.get(life(g).comps[0]!.id)!;
  place(g, at.x, at.y);
  rook.x = at.x + 1;
  rook.y = at.y;
  rook.vx = rook.vy = 0;
  run(g, 1, { buttons: Button.Interact });
  run(g, 2);
  return rook;
}

describe("a companion who gives missions (issue #150)", () => {
  it("does not offer them outside his own district, and the map marker stays at his place", () => {
    const g = game();
    run(g, 2);
    const rook = talkToFollowingRook(g, spotIn(g, "harbor_row"));
    expect(g.state.mode).not.toBe("offer");
    const m = g.state.open!.markers.find((x) => x.id === "mission:bounty");
    expect(m).toBeTruthy();
    expect(m!.entity).toBeUndefined();
    expect(districtAt(g.area, m!.x, m!.y)).toBe("old_quarter");
    void rook;
  });

  it("offers them in his own district", () => {
    const g = game();
    run(g, 2);
    talkToFollowingRook(g, spotIn(g, "old_quarter"));
    expect(g.state.mode).toBe("offer");
    expect(g.state.open!.offer?.quest).toBe("bounty");
  });
});

describe("a defeat stage that sends its own foes (issue #150)", () => {
  it("points at the foes it sent, not at a nearer one of the same kind elsewhere", () => {
    const g = game();
    run(g, 2);
    const far = spotIn(g, "harbor_row");
    place(g, far.x, far.y);
    run(g, 2);
    // An ambient thug right by the player, far from the garage.
    const amb = spawnEnemy(g, "nightjar_thug", far.x + 3, far.y, false)!;
    g.inject({ quests: { bounty: 0 } });
    run(g, 2);
    const sent = live(g).filter((e) => e.kind === "enemy" && e.ref === "nightjar_thug" && e.ai.owMission === "bounty");
    expect(sent.length).toBe(3);
    const t = g.state.guide!.target!;
    expect(t.entity).not.toBe(amb.id);
    expect(sent.map((e) => e.id)).toContain(t.entity);
  });

  it("before the foes exist (the offer card's step), names where they are sent", () => {
    const g = game();
    run(g, 2);
    const far = spotIn(g, "harbor_row");
    place(g, far.x, far.y);
    spawnEnemy(g, "nightjar_thug", far.x + 3, far.y, false);
    run(g, 2);
    const ins = stageInstruction(g, { id: "bounty", state: "inactive", stage: 0, progress: 0, timer: 0, base: 0 });
    const garage = landmarkPoint(g, "rooks_garage")!;
    expect(ins.text).toMatch(/^Defeat 3 .* Rook's Garage/);
    expect(ins.text).not.toMatch(/Harbor Row/);
    expect(ins.target && Math.hypot(ins.target.x - garage.x, ins.target.y - garage.y)).toBeLessThan(3);
  });
});

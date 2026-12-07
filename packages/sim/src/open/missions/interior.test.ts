/**
 * Missions accepted inside a building (issues #1, #6 and #15): a stage whose begin action spawns outdoors
 * can be retried and finished, a timed stage's clock waits until the player is outside, the offer card
 * says the time limit and what fails the mission, and the card's money is what the mission pays.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ECONOMY, type GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { run } from "../../testing";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { missions } from "./data";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";
import { openOffer } from "./offers";

let driving: { id: number; ref: string; kind: string } | null = null;
let restore: (() => void) | null = null;

beforeEach(() => {
  driving = null;
  restore = setMissionDeps({ vehicle: () => driving, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const CITY = "open_saltmarrow";
const INSIDE = "int_dix_armory";

function game(quests: Record<string, unknown>[], mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec(CITY, true, (s) => {
    s.quests = quests.map((q) => quest(q));
    mut?.(s);
  }));
}

const mission = (id: string, stages: Record<string, unknown>[], extra: Record<string, unknown> = {}, rewards: Record<string, unknown>[] = []) => ({
  id, title: "Hot Van", desc: "Steal the van for Dix.", main: true, stages, rewards, mission: { kind: "story", giver: "dix_halloran", reward: 1, ...extra },
});

/** The stage of Neon Heat's Hot Van: an outdoor spawn, a timer, failing when time runs out. */
const hotVan = () => mission("m", [{
  text: "Steal the van", objective: { type: "steal", ref: "courier_van", to: "rooks_garage" }, timer: 2,
  begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "pier_four" }], fail: [{ kind: "time_out" }],
}]);

const qstate = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!;
const vans = (g: Game) => live(g).filter((e) => e.kind === "vehicle" && e.ref === "courier_van" && !e.gone);

/** Into the armory (an interior) and settled. */
function goInside(g: Game): void {
  g.inject({ area: INSIDE });
  run(g, 2);
  expect(g.area.id).toBe(INSIDE);
}

/** Walk out of the interior through its exit. */
function walkOut(g: Game): void {
  expect(g.area.open).toBeUndefined();
  const ex = g.area.exits[0]!;
  place(g, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2);
  run(g, 60);
  expect(g.area.open).toBeDefined();
}

function steal(g: Game): void {
  const van = vans(g)[0]!;
  driving = { id: van.id, ref: "courier_van", kind: "heavy" };
  place(g, van.x, van.y);
  run(g, 2);
  const garage = landmarkPoint(g, "rooks_garage")!;
  place(g, garage.x, garage.y);
  run(g, 3);
}

describe("a mission accepted indoors with an outdoor begin action (#1)", () => {
  it("can be finished after failing and retrying, more than once", () => {
    const g = game([hotVan()]);
    goInside(g);
    g.inject({ quests: { m: 0 } });
    run(g, 1);
    expect(missions(g).stages.m!.start.area).toBe(INSIDE);
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) {
        // Retry puts the player back where the stage began: inside the armory.
        run(g, 1, { ui: { type: "retry" } });
        run(g, 60);
        expect(g.area.id).toBe(INSIDE);
      }
      walkOut(g);
      const s = missions(g).stages.m!;
      expect(s.pending).toBe(false);
      expect(vans(g)).toHaveLength(1);
      expect(s.limit).toBeGreaterThan(0);
      // Let the clock run out.
      run(g, Math.ceil((s.limit - s.t) * 60) + 5);
      expect(g.state.mode).toBe("failed");
      expect(g.state.open!.failed?.why).toBe("Time ran out.");
    }
    run(g, 1, { ui: { type: "retry" } });
    run(g, 60);
    walkOut(g);
    expect(vans(g)).toHaveLength(1);
    const money = g.state.player.inventory.chits ?? 0;
    steal(g);
    expect(qstate(g, "m").state).toBe("done");
    expect(g.state.player.inventory.chits).toBe(money + ECONOMY.reward[1]!);
  });

  it("a retry while outside runs the begin action again even when the van is gone", () => {
    const g = game([hotVan()]);
    goInside(g);
    g.inject({ quests: { m: 0 } });
    run(g, 1);
    walkOut(g);
    const s = missions(g).stages.m!;
    run(g, Math.ceil((s.limit - s.t) * 60) + 5);
    expect(g.state.mode).toBe("failed");
    run(g, 1, { ui: { type: "retry" } });
    run(g, 60);
    // Back inside, nothing is waiting on the armory any more: only the street.
    expect(g.area.id).toBe(INSIDE);
    walkOut(g);
    expect(missions(g).stages.m!.pending).toBe(false);
    steal(g);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("retrying from inside a building", () => {
  it("the stage's stored vehicle does not come back beside the one the retry makes", () => {
    const g = game([hotVan()]);
    const startAt = { x: g.player.x, y: g.player.y };
    g.inject({ quests: { m: 0 } });
    run(g, 30);
    expect(vans(g)).toHaveLength(1);
    // Into a building with the van stored outside, and the stage fails there.
    goInside(g);
    g.inject({ failQuest: "m" });
    expect(g.state.mode).toBe("failed");
    run(g, 1, { ui: { type: "retry" } });
    run(g, 60);
    expect(g.area.open).toBeDefined();
    expect(Math.hypot(g.player.x - startAt.x, g.player.y - startAt.y)).toBeLessThan(1);
    run(g, 2);
    expect(vans(g)).toHaveLength(1);
    steal(g);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("a timed stage accepted indoors (#6)", () => {
  const drive = () => mission("m", [{ text: "Drive to Palm Gazebo", objective: { type: "drive", to: "palm_gazebo" }, timer: 2, fail: [{ kind: "time_out" }] }]);

  it("does not count down until the player is outside", () => {
    const g = game([drive()]);
    goInside(g);
    g.inject({ quests: { m: 0 } });
    run(g, 1);
    const s = missions(g).stages.m!;
    expect(s.pending).toBe(false);
    const full = g.state.quests.find((q) => q.id === "m")!.timeLeft!;
    expect(full).toBeGreaterThan(0);
    // Ten seconds inside: the clock holds.
    run(g, 600);
    expect(g.state.mode).toBe("playing");
    expect(g.state.quests.find((q) => q.id === "m")!.timeLeft).toBeCloseTo(full, 0);
    walkOut(g);
    const out = g.state.quests.find((q) => q.id === "m")!.timeLeft!;
    // Measured from the armory's door, it starts at the same length and now runs.
    expect(Math.abs(out - full)).toBeLessThan(2);
    run(g, 120);
    expect(g.state.quests.find((q) => q.id === "m")!.timeLeft!).toBeLessThan(out - 1.5);
  });

  it("the offer card says the time limit and what fails the mission", () => {
    const g = game([hotVan()]);
    goInside(g);
    openOffer(g, "m");
    run(g, 1);
    const card = g.state.open!.offer!;
    expect(card.timeLimit).toBeGreaterThan(0);
    expect(card.timeText).toMatch(/^Timed: \d+ (seconds|minutes?)( \d+ seconds?)?, from when you step outside\.$/);
    expect(card.fails).toEqual(["Do not get knocked out"]);
    run(g, 1, { ui: { type: "accept" } });
    walkOut(g);
    // The clock the stage sets is the one the card promised.
    const s = missions(g).stages.m!;
    expect(Math.abs(s.limit - s.t - card.timeLimit!)).toBeLessThan(2);
  });

  it("an untimed mission's card has no time limit", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }])]);
    openOffer(g, "m");
    run(g, 1);
    expect(g.state.open!.offer!.timeLimit).toBeUndefined();
    expect(g.state.open!.offer!.timeText).toBeUndefined();
  });
});

describe("mission money (#15)", () => {
  it("the card shows what the mission pays, a give_money reward included, and that is what is paid", () => {
    const g = game([mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }], {}, [{ do: "give_money", n: 1 }])]);
    openOffer(g, "m");
    run(g, 1);
    const card = g.state.open!.offer!;
    expect(card.reward).toBe(2 * ECONOMY.reward[1]!);
    run(g, 1, { ui: { type: "accept" } });
    const money = g.state.player.inventory.chits ?? 0;
    const to = landmarkPoint(g, "palm_gazebo")!;
    driving = { id: -1, ref: "sedan", kind: "car" };
    place(g, to.x, to.y);
    const ev = run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
    expect(g.state.player.inventory.chits).toBe(money + card.reward);
    const passed = ev.find((e) => e.t === "mission" && e.state === "passed");
    expect(passed).toMatchObject({ reward: card.reward });
  });
});

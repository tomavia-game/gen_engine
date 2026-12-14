/**
 * Missions end to end on the hand-built open world: offers and givers, every new
 * objective completing and failing, retry restoring the stage, abandon, rewards, timers,
 * dying in a timed stage, saves mid-stage, and markers. Vehicles (S2) and the wanted
 * level (S3) are faked through `setMissionDeps` and two stand-in actions.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Button, ECONOMY, Flag, MISSION, STORY, districtAt, type Action, type GameSpec, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { spawnEnemy } from "../../spawn";
import { run, stateHash } from "../../testing";
import { core } from "../core";
import { live, openGame, openSpec, place, quest, rule } from "../core/test-helpers";
import { missions } from "./data";
import { setMissionDeps, vehicleSpeed } from "./deps";
import { chaseShare } from "./objectives";
import { survivalData } from "../survival/api";
import { landmarkPoint } from "./places";
import { raceMinRoute, raceRouteOf } from "./race";
import { pathLength, roadPath, roadSearches } from "./roads";
import { reachableDistricts } from "../city/places";
import { createHash } from "node:crypto";
import { sharedName } from "./describe";
import { offerFirst } from "./offers";
import { spawnVehicle, vdata } from "../vehicles";
import { ramChased } from "./ram";
import { setStealthProbe } from "../story/stealth";

/* ------------------------------------------------------------- fakes */

let driving: { id: number; ref: string; kind: string } | null = null;
let wanted = 0;
let seen = false;
let restore: (() => void) | null = null;
let restoreProbe: (() => void) | null = null;
const saved: Record<string, ((g: Game, a: Action) => void) | undefined> = {};

beforeEach(() => {
  driving = null;
  wanted = 0;
  seen = false;
  restore = setMissionDeps({ vehicle: () => driving, wanted: () => wanted, seenBy: () => seen });
  // The spotted fail waits for the story system's notice meter (M1); it reads the same fake.
  restoreProbe = setStealthProbe(() => seen);
  for (const k of ["add_wanted"]) saved[k] = ACTION_IMPLS[k];
  // Stand-in for S3: a wanted level. Vehicles are the vehicle system's own; which one the
  // player is in is faked so tests need not drive.
  ACTION_IMPLS.add_wanted = (_g, a) => void (wanted += a.n);
});

afterEach(() => {
  restore?.();
  restoreProbe?.();
  for (const k in saved) {
    if (saved[k]) ACTION_IMPLS[k] = saved[k]!;
    else delete ACTION_IMPLS[k];
  }
});

/* ----------------------------------------------------------- helpers */

const CITY = "open_saltmarrow";
const VALE = "open_sundered_vale";

function game(id: string, quests: Record<string, unknown>[], mut?: (s: GameSpec) => void): Game {
  const spec = openSpec(id, true, (s) => {
    s.quests = quests.map((q) => quest(q));
    mut?.(s);
  });
  return openGame(spec);
}

const mission = (id: string, stages: Record<string, unknown>[], extra: Record<string, unknown> = {}) => ({
  id, title: "Test Job", desc: "A job for the test.", main: true, stages, mission: { kind: "story", giver: "rook_tamsin", reward: 1, ...extra },
});

/** Start a mission at its first stage, standing at a point. */
function start(g: Game, id: string, at?: { x: number; y: number }): void {
  if (at) place(g, at.x, at.y);
  g.inject({ quests: { [id]: 0 } });
  run(g, 1);
}

const view = (g: Game, id: string) => g.state.quests.find((q) => q.id === id)!;
const qstate = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!;
const lm = (g: Game, id: string) => landmarkPoint(g, id)!;
const mev = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "mission" }> => e.t === "mission");
const vehicles = (g: Game, ref: string) => live(g).filter((e) => e.kind === "vehicle" && e.ref === ref && !e.gone);

/* -------------------------------------------------------------- offers */

describe("offers", () => {
  it("a giver shows a marker; talking opens the card with what, where and the reward; accept starts it", () => {
    const g = game(CITY, [mission("job", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }])]);
    expect(g.state.open!.markers.find((m) => m.id === "mission:job")).toMatchObject({ icon: "story", label: "Rook: Test Job" });
    const rook = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "rook_tamsin")!;
    place(g, rook.x + 0.8, rook.y);
    run(g, 20);
    const ev = run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("offer");
    expect(mev(ev)[0]).toMatchObject({ state: "offered", quest: "job" });
    const card = g.state.open!.offer!;
    expect(card).toMatchObject({ title: "Test Job", giver: "Rook", desc: "A job for the test.", reward: ECONOMY.reward[1], currency: "chits", kind: "story" });
    expect(card.first).toBe("Drive to Palm Gazebo in Palm Heights. Get in a vehicle first.");
    const ev2 = run(g, 1, { ui: { type: "accept" } });
    expect(g.state.mode).toBe("playing");
    expect(qstate(g, "job").state).toBe("active");
    expect(mev(ev2)[0]).toMatchObject({ state: "started", text: card.first });
    // One mission at a time: no markers while it runs.
    expect(g.state.open!.markers.some((m) => m.id.startsWith("mission:"))).toBe(false);
  });

  it("decline closes the card; the giver offers again after the player walks away", () => {
    const g = game(CITY, [mission("job", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }])]);
    const rook = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "rook_tamsin")!;
    place(g, rook.x + 0.8, rook.y);
    run(g, 20);
    run(g, 1, { buttons: Button.Interact });
    run(g, 1, { ui: { type: "decline" } });
    expect(g.state.mode).toBe("playing");
    // Declined: the giver behaves as usual (Rook runs a shop) until the player walks away.
    run(g, 1);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("shop");
    run(g, 1, { ui: { type: "close" } });
    place(g, rook.x + 30, rook.y);
    run(g, 2);
    place(g, rook.x + 0.8, rook.y);
    run(g, 2);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("offer");
  });

  it("a mission with a place and no giver opens when the player walks onto it, once per visit", () => {
    const g = game(CITY, [mission("spot", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }], { giver: "", at: "race_line", kind: "activity" })]);
    const at = lm(g, "race_line");
    expect(g.state.open!.markers.find((m) => m.id === "mission:spot")).toMatchObject({ icon: "activity", label: "Test Job at Harbor Sprint Start" });
    place(g, at.x, at.y);
    run(g, 1);
    expect(g.state.mode).toBe("offer");
    run(g, 1, { ui: { type: "close" } });
    run(g, 5);
    expect(g.state.mode).toBe("playing");
  });

  it("a mission at a place opens for a player already standing there once the mission before it ends there", () => {
    const g = game(CITY, [
      mission("a", [{ text: "x", objective: { type: "reach", ref: "race_line" } }]),
      mission("b", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }], { giver: "", at: "race_line", requires: [{ kind: "quest", ref: "a" }] }),
    ]);
    const at = lm(g, "race_line");
    // Standing at B's place while B is held back must not use up B's card for this visit.
    place(g, at.x, at.y);
    run(g, 5);
    expect(g.state.mode).toBe("playing");
    start(g, "a");
    run(g, 10);
    expect(qstate(g, "a").state).toBe("done");
    expect(g.player.x).toBeCloseTo(at.x, 0);
    expect(g.state.mode).toBe("offer");
    expect(g.state.open!.offer).toMatchObject({ quest: "b" });
  });

  it("a declined mission at a place is not offered again until the player walks off and comes back", () => {
    const g = game(CITY, [mission("spot", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }], { giver: "", at: "race_line", kind: "activity" })]);
    const at = lm(g, "race_line");
    place(g, at.x, at.y);
    run(g, 1);
    expect(g.state.mode).toBe("offer");
    run(g, 1, { ui: { type: "decline" } });
    run(g, 60);
    expect(g.state.mode).toBe("playing");
    // Far enough to clear both the decline (12 tiles from the place) and the latch (twice the arrive radius).
    place(g, at.x + 20, at.y);
    run(g, 2);
    place(g, at.x, at.y);
    run(g, 2);
    expect(g.state.mode).toBe("offer");
  });

  it("one giver with several missions shows one marker that says so", () => {
    const g = game(CITY, [mission("a", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }]), mission("b", [{ text: "x", objective: { type: "drive", to: "glass_plaza" } }], { kind: "side" })]);
    expect(g.state.open!.markers.filter((m) => m.id.startsWith("mission:")).map((m) => m.label)).toEqual(["Rook: Test Job, and 1 more job"]);
  });

  it("requirements hold back a mission until they are met", () => {
    const g = game(CITY, [mission("a", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }]), mission("b", [{ text: "x", objective: { type: "drive", to: "glass_plaza" } }], { requires: [{ kind: "quest", ref: "a" }] })]);
    expect(g.state.open!.markers.map((m) => m.id).filter((x) => x.startsWith("mission:"))).toEqual(["mission:a"]);
    // The guide works back to the giver of the first mission.
    expect(g.state.guide).toMatchObject({ instruction: "Talk to Rook at Rook's Garage in the Old Quarter.", reason: "Rook offers Test Job." });
  });
});

/* ------------------------------------------------- objectives: complete and fail */

describe("steal", () => {
  const steal = () => mission("m", [{ text: "x", objective: { type: "steal", ref: "courier_van", to: "rooks_garage" }, begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "pier_four" }], fail: [{ kind: "vehicle_wrecked", ref: "courier_van" }] }]);

  it("take the vehicle, drive it to the destination, get paid and a save point", () => {
    const g = game(CITY, [steal()]);
    start(g, "m");
    const van = vehicles(g, "courier_van")[0]!;
    expect(view(g, "m").instruction).toBe("Steal the Courier Van at Pier Four in Harbor Row.");
    expect(view(g, "m").target).toMatchObject({ entity: van.id, label: "the Courier Van" });
    expect(view(g, "m").fails).toEqual(["Do not wreck the Courier Van"]);
    driving = { id: van.id, ref: "courier_van", kind: "heavy" };
    place(g, van.x, van.y);
    run(g, 2);
    expect(view(g, "m").instruction).toBe("Drive the Courier Van to Rook's Garage in the Old Quarter.");
    expect(view(g, "m").target?.label).toBe("Rook's Garage");
    const money = g.state.player.inventory.chits ?? 0;
    const garage = lm(g, "rooks_garage");
    place(g, garage.x, garage.y);
    const ev = run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
    expect(mev(ev).find((e) => e.state === "passed")).toMatchObject({ reward: ECONOMY.reward[1], text: `Mission passed. You earned ${ECONOMY.reward[1]} Chits.` });
    expect(g.state.player.inventory.chits).toBe(money + ECONOMY.reward[1]!);
    expect(ev.some((e) => e.t === "save")).toBe(true);
  });

  it("the offer's first step names where the stage puts the vehicle, not a parked one of the same kind nearer the player", () => {
    const g = game(CITY, [steal()]);
    // A courier van parked by the player, far from Pier Four (a generated city parks some in its streets).
    const parked = spawnVehicle(g, "courier_van", g.player.x + 3, g.player.y)!;
    expect(parked).toBeTruthy();
    const first = offerFirst(g, g.spec.quests[0]!);
    expect(first).toBe("Steal the Courier Van at Pier Four in Harbor Row.");
    start(g, "m");
    expect(view(g, "m").instruction).toBe(first);
    expect(view(g, "m").target?.entity).not.toBe(parked.id);
  });

  it("wrecking it fails the stage; retry puts everything back where the stage began", () => {
    const g = game(CITY, [steal()]);
    const home = { x: g.player.x, y: g.player.y };
    start(g, "m");
    const van = vehicles(g, "courier_van")[0]!;
    place(g, van.x, van.y);
    van.alive = false;
    const ev = run(g, 1);
    expect(g.state.mode).toBe("failed");
    expect(g.state.open!.failed).toMatchObject({ quest: "m", why: "The Courier Van was wrecked.", canRetry: true });
    expect(mev(ev)[0]).toMatchObject({ state: "failed", text: "Mission failed: The Courier Van was wrecked." });
    run(g, 30);
    expect(g.state.mode).toBe("failed");
    const ev2 = run(g, 1, { ui: { type: "retry" } });
    expect(mev(ev2)[0]?.state).toBe("retry");
    expect(g.state.mode).toBe("playing");
    expect(g.player.x).toBeCloseTo(home.x);
    expect(g.player.y).toBeCloseTo(home.y);
    expect(vehicles(g, "courier_van")).toHaveLength(1);
    expect(vehicles(g, "courier_van")[0]!.id).not.toBe(van.id);
    expect(view(g, "m").instruction).toBe("Steal the Courier Van at Pier Four in Harbor Row.");
  });
});

describe("escape", () => {
  it("lose the pursuit; reaching too many stars fails it", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "escape", n: 1 }, begin: [{ do: "add_wanted", n: 2 }], fail: [{ kind: "wanted", n: 4 }] }])]);
    start(g, "m");
    expect(wanted).toBe(2);
    expect(view(g, "m").instruction).toBe("Lose the Harbor Watch: get out of sight and leave the search circle.");
    expect(view(g, "m").target).toBeNull();
    expect(view(g, "m").fails).toEqual(["Keep your wanted level under 4 stars"]);
    wanted = 4;
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("You reached 4 wanted stars.");
    wanted = 0;
    run(g, 1, { ui: { type: "retry" } });
    expect(wanted).toBe(2);
    run(g, 3);
    expect(qstate(g, "m").state).toBe("active");
    wanted = 0;
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("out of sight of a faction; being seen fails a stealth stage", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "escape", ref: "nightjar" } }, { text: "y", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "spotted", ref: "nightjar" }] }])]);
    seen = true;
    start(g, "m");
    expect(view(g, "m").instruction).toBe("Get out of sight of the Nightjar Syndicate.");
    run(g, 5);
    expect(qstate(g, "m").stage).toBe(0);
    seen = false;
    run(g, 2);
    expect(qstate(g, "m").stage).toBe(1);
    expect(view(g, "m").fails).toEqual(["Do not let the Nightjar Syndicate see you"]);
    seen = true;
    // Not at first sight: the notice meter fills over STORY.noticeFill seconds.
    run(g, 1);
    expect(g.state.mode).toBe("playing");
    run(g, Math.ceil(STORY.noticeFill * 60) + 5);
    expect(g.state.open!.failed?.why).toBe("The Nightjar Syndicate saw you.");
  });
});

describe("chase", () => {
  const chase = () => mission("m", [{ text: "x", objective: { type: "chase", ref: "syndicate_driver", to: "lighthouse_point" }, begin: [{ do: "spawn_enemy", ref: "syndicate_driver", n: 1, at: "glass_plaza" }], fail: [{ kind: "target_escapes", ref: "syndicate_driver" }] }]);

  it("catch the target", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x + 6, y: plaza.y });
    const e = live(g).find((x) => x.ref === "syndicate_driver" && x.ai.owMission === "m")!;
    expect(view(g, "m").instruction).toBe("Take down the Syndicate Driver before they reach Lighthouse Point in Harbor Row.");
    expect(view(g, "m").target?.entity).toBe(e.id);
    e.alive = false;
    e.hp = 0;
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("fails when the target gets away", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x + 6, y: plaza.y });
    place(g, plaza.x - MISSION.chaseEscape - 20, plaza.y);
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("The Syndicate Driver got away.");
  });

  it("stepping into an interior does not count as catching the target; back outside the chase goes on", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x + 6, y: plaza.y });
    expect(missions(g).stages.m!.c.seen).toBe(1);
    g.inject({ area: "nightjar_tower" });
    run(g, 5);
    expect(qstate(g, "m").stage).toBe(0);
    expect(missions(g).stages.m!.c.caught ?? 0).toBe(0);
    // Back outside far from the plaza: the target is there again, and its escape condition is not armed.
    g.inject({ area: "open", pos: { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y } });
    run(g, 5);
    expect(g.state.open!.failed).toBeFalsy();
    expect(qstate(g, "m").state).toBe("active");
    expect(live(g).some((x) => x.ref === "syndicate_driver" && x.ai.owMission === "m")).toBe(true);
  });

  it("taken far from the target, the chase does not fail before the player has been near it (also on retry)", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    const far = { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y };
    start(g, "m", far);
    run(g, 30);
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.failed).toBeFalsy();
    // Once near, running off again fails it; a retry puts the player back far away, unarmed again.
    place(g, plaza.x + 6, plaza.y);
    run(g, 1);
    place(g, far.x, far.y);
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("The Syndicate Driver got away.");
    run(g, 1, { ui: { type: "retry" } });
    run(g, 30);
    expect(g.state.mode).toBe("playing");
  });

  it("a waiting target hurt by something else while the player is far off does not set off or fail the chase (review m1)", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape - 10, y: plaza.y });
    run(g, 5);
    const e = live(g).find((x) => x.ref === "syndicate_driver" && x.ai.owMission === "m")!;
    // Traffic, the law or an ambient foe scrapes it far from the player.
    e.hp = Math.max(1, e.hp - 1);
    run(g, 5);
    expect(missions(g).stages.m!.c.go ?? 0).toBe(0);
    expect(g.state.open!.failed).toBeFalsy();
    // Hurt with the player in reach, it runs.
    place(g, plaza.x - MISSION.chaseStart - 6, plaza.y);
    run(g, 2);
    expect(missions(g).stages.m!.c.go).toBe(1);
  });

  it("taken just inside chaseEscape of a waiting target, stepping back does not fail the chase (armed only from chaseStart)", () => {
    const g = game(CITY, [chase()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape + 1, y: plaza.y });
    run(g, 5);
    place(g, plaza.x - MISSION.chaseEscape - 2, plaza.y);
    run(g, 5);
    expect(g.state.open!.failed).toBeFalsy();
    expect(qstate(g, "m").state).toBe("active");
  });

  it("a chased vehicle waits until the player comes within chaseStart in a vehicle, then runs for its destination", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "chase", ref: "runner_car", to: "lighthouse_point" }, begin: [{ do: "spawn_vehicle", ref: "runner_car", n: 1, at: "glass_plaza", text: "syndicate_driver" }], fail: [{ kind: "target_escapes", ref: "runner_car" }] }])]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y });
    const car = vehicles(g, "runner_car")[0]!;
    const x0 = car.x;
    const y0 = car.y;
    run(g, 120);
    expect(Math.hypot(car.x - x0, car.y - y0)).toBeLessThan(1);
    expect(g.state.open!.failed).toBeFalsy();
    // On foot beside it, it still waits (the player is looking for a ride), and walking off does not lose it.
    place(g, car.x - 6, car.y);
    run(g, 120);
    expect(missions(g).stages.m!.c.go ?? 0).toBe(0);
    expect(Math.hypot(car.x - x0, car.y - y0)).toBeLessThan(1);
    place(g, car.x - MISSION.chaseEscape - 20, car.y);
    run(g, 5);
    expect(g.state.open!.failed).toBeFalsy();
    driving = { id: -1, ref: "sedan", kind: "car" };
    place(g, car.x - MISSION.chaseStart + 5, car.y);
    run(g, 120);
    expect(missions(g).stages.m!.c.go).toBe(1);
    expect(Math.hypot(car.x - x0, car.y - y0)).toBeGreaterThan(3);
    // It runs slower than the fastest car in traffic, so it can be caught.
    const share = (car.ai.c as { share: number }).share;
    expect(share).toBeCloseTo(chaseShare(g, "runner_car"));
    expect(share * vehicleSpeed(g.spec, "runner_car")).toBeLessThan(vehicleSpeed(g.spec, "sedan"));
  });
});

describe("chase targets that run (round A, ringside-couriers-04)", () => {
  const crewless = () => mission("m", [{ text: "x", objective: { type: "chase", ref: "runner_car", to: "lighthouse_point" }, begin: [{ do: "spawn_vehicle", ref: "runner_car", n: 1, at: "glass_plaza", text: "" }], fail: [{ kind: "target_escapes", ref: "runner_car" }] }]);

  it("a chase target spawned with no driver named is driven all the same once the chase begins", () => {
    const g = game(CITY, [crewless()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y });
    const car = vehicles(g, "runner_car")[0]!;
    const x0 = car.x;
    const y0 = car.y;
    driving = { id: -1, ref: "sedan", kind: "car" };
    place(g, car.x - MISSION.chaseStart + 5, car.y);
    run(g, 180);
    expect(missions(g).stages.m!.c.go).toBe(1);
    expect(car.ai.drv).toBe("ai");
    expect(Math.hypot(car.x - x0, car.y - y0)).toBeGreaterThan(5);
  });

  it("hurting a waiting target starts the chase, on foot too", () => {
    const g = game(CITY, [crewless()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y });
    const car = vehicles(g, "runner_car")[0]!;
    place(g, car.x - 4, car.y);
    run(g, 30);
    expect(missions(g).stages.m!.c.go ?? 0).toBe(0);
    car.hp -= 5;
    run(g, 2);
    expect(missions(g).stages.m!.c.go).toBe(1);
  });

  it("every ram by the player's vehicle takes 1/chaseRams of the target's health, whatever either drives; a scrape does not", () => {
    const g = game(CITY, [crewless()]);
    const plaza = lm(g, "glass_plaza");
    start(g, "m", { x: plaza.x - MISSION.chaseEscape - 20, y: plaza.y });
    const car = vehicles(g, "runner_car")[0]!;
    // The slowest thing in town against the runner: rams count all the same.
    const mine = spawnVehicle(g, "scooter", car.x - 30, car.y)!;
    vdata(g).drive = mine.id;
    const s = missions(g).stages.m!;
    s.c.go = 1;
    const hp0 = car.hp;
    const reach = (Math.max(mine.w, mine.h) + Math.max(car.w, car.h)) / 2;
    const ram = (closing: number) => {
      // The tick before contact: closing in; the tick of contact: bounced apart (missions tick after collisions).
      Object.assign(mine, { x: car.x - reach - 1, y: car.y, vx: closing + 1, vy: 0 });
      Object.assign(car, { vx: 1, vy: 0 });
      ramChased(g, s, [car]);
      Object.assign(mine, { x: car.x - reach, vx: -1 });
      ramChased(g, s, [car]);
      g.d.state.tick += Math.ceil(MISSION.chaseRamGap * 60);
    };
    ram(MISSION.chaseRamSpeed / 2);
    expect(car.hp).toBe(hp0);
    ram(MISSION.chaseRamSpeed + 1);
    expect(car.hp).toBe(hp0 - Math.ceil(car.maxHp / MISSION.chaseRams));
    for (let i = 1; i < MISSION.chaseRams; i++) ram(MISSION.chaseRamSpeed + 1);
    expect(car.hp).toBeLessThanOrEqual(0);
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("mission-sent attackers", () => {
  it("a crewed car a mission sent after the player stands down when the mission is won", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, begin: [{ do: "spawn_vehicle", ref: "runner_car", n: 1, at: "palm_gazebo", text: "nightjar_shooter" }] }])]);
    start(g, "m");
    const car = vehicles(g, "runner_car")[0]!;
    expect((car.ai.c as { m: string }).m).toBe("pursue");
    driving = { id: -1, ref: "sedan", kind: "car" };
    const at = lm(g, "palm_gazebo");
    place(g, at.x, at.y);
    run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
    expect((car.ai.c as { m: string }).m).toBe("flee");
  });
});

describe("a mission is no source for what its own stage needs", () => {
  it("money a stage asks for is never said to come from the mission that asks, or from one that waits on it", () => {
    const g = game(CITY, [
      mission("job", [{ text: "x", objective: { type: "deliver", ref: "chits", to: "rook_tamsin", n: 1 } }]),
      mission("job2", [{ text: "x", objective: { type: "talk", ref: "rook_tamsin" } }], { requires: [{ kind: "quest", ref: "job", n: 1 }] }),
    ]);
    start(g, "job");
    delete g.d.state.player.inventory.chits;
    g.d.guideDirty = true;
    run(g, 2);
    const guide = g.state.guide!;
    expect(`${guide.instruction} ${guide.reason}`).not.toMatch(/Test Job pays|Test Job opens|finish Test Job/);
    // A real way to the money: the gangs of the harbour carry it.
    expect(guide.instruction).toMatch(/some of them drop Chits/);
    expect(guide.reason).toBe("Rook is waiting for 1 Chits.");
  });
});

describe("foes an earlier stage posted", () => {
  const posted = () =>
    game(CITY, [mission("m", [
      { text: "x", objective: { type: "reach", ref: "glass_plaza" }, begin: [{ do: "spawn_enemy", ref: "watch_officer", n: 2, at: "glass_plaza" }] },
      { text: "y", objective: { type: "defeat", ref: "watch_officer", n: 2 } },
    ])]);
  const foes = (g: Game) => live(g).filter((e) => e.kind === "enemy" && e.ref === "watch_officer" && e.ai.owMission === "m" && e.alive && !e.gone);

  it("fight once the stage after asks the player to defeat them, whatever their faction thinks of the player", () => {
    const g = posted();
    const at = lm(g, "glass_plaza");
    start(g, "m", { x: at.x + 30, y: at.y });
    run(g, 10);
    // The law's officers with no wanted level: posted, they keep the peace.
    expect(foes(g).length).toBe(2);
    expect(foes(g).some((e) => e.flags & Flag.Hostile)).toBe(false);
    place(g, at.x, at.y);
    run(g, 10);
    expect(qstate(g, "m").stage).toBe(1);
    expect(foes(g).length).toBe(2);
    expect(foes(g).every((e) => e.flags & Flag.Hostile)).toBe(true);
  });

  it("are sent again when none is left as the defeat stage begins", () => {
    const g = posted();
    const at = lm(g, "glass_plaza");
    start(g, "m", { x: at.x + 30, y: at.y });
    run(g, 5);
    for (const e of foes(g)) g.remove(e);
    place(g, at.x, at.y);
    run(g, 10);
    expect(qstate(g, "m").stage).toBe(1);
    expect(foes(g).length).toBe(2);
    expect(foes(g).every((e) => e.flags & Flag.Hostile)).toBe(true);
  });
});

describe("fail conditions already true when a stage begins", () => {
  it("wanted stars held at the start fail the stage only after they dropped below the limit", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "wanted", ref: "", n: 2 }] }])]);
    wanted = 3;
    start(g, "m");
    run(g, 30);
    expect(g.state.open!.failed).toBeFalsy();
    wanted = 0;
    run(g, 1);
    wanted = 2;
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("You reached 2 wanted stars.");
  });

  it("seen at the start: the player gets the chance to get out of sight first", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "spotted", ref: "nightjar" }] }])]);
    seen = true;
    start(g, "m");
    // The chance is the notice meter's fill time (M1): out of sight before it fills, nothing happens.
    run(g, Math.floor(STORY.noticeFill * 60) - 10);
    expect(g.state.open!.failed).toBeFalsy();
    seen = false;
    run(g, Math.ceil(STORY.noticeDrain * 60) + 5);
    expect(g.state.open!.failed).toBeFalsy();
    seen = true;
    run(g, Math.ceil(STORY.noticeFill * 60) + 5);
    expect(g.state.open!.failed?.why).toBe("The Nightjar Syndicate saw you.");
  });
});

describe("race", () => {
  const race = () => mission("m", [{ text: "x", objective: { type: "race", ref: "race_line", to: "lighthouse_point", n: 3 }, timer: 3, fail: [{ kind: "time_out" }] }], { giver: "", at: "race_line", kind: "activity", repeat: true });

  it("checkpoints in order along the roads, the last at the finish", () => {
    const g = game(CITY, [race()]);
    // Taken from a little way off, so the first checkpoint is not under the player.
    const startAt = lm(g, "race_line");
    start(g, "m", { x: startAt.x, y: startAt.y + 12 });
    const s = missions(g).stages.m!;
    expect(s.gates).toHaveLength(3);
    const finish = lm(g, "lighthouse_point");
    expect(s.gates[2]!.x).toBeCloseTo(finish.x, 0);
    expect(view(g, "m").instruction).toBe("Race to checkpoint 1 of 3.");
    expect(view(g, "m").timeLeft).toBeGreaterThan(0);
    expect(g.state.open!.markers.filter((m) => m.icon === "race")).toHaveLength(3);
    const races: SimEvent[] = [];
    for (let i = 0; i < 3; i++) {
      if (i === 2) expect(view(g, "m").instruction).toBe("Race to the finish at Lighthouse Point.");
      place(g, s.gates[i]!.x, s.gates[i]!.y);
      races.push(...run(g, 1).filter((e) => e.t === "race"));
    }
    expect(races.map((e) => (e as Extract<SimEvent, { t: "race" }>).i)).toEqual([1, 2, 3]);
    run(g, 1);
    expect(qstate(g, "m").state).toBe("done");
  });

  // Issue #110: the shortest road between two places of one district made races of six seconds.
  it("the route is at least the tier's minimum along the roads, through other places or by laps, the same every time", () => {
    const g = game(CITY, [race()]);
    const a = g.world.areas.open!;
    const o = { type: "race" as const, ref: "race_line", to: "lighthouse_point", n: 3 };
    const direct = pathLength(roadPath(a, lm(g, "race_line"), lm(g, "lighthouse_point")));
    for (const tier of [1, 3, 5]) {
      const min = raceMinRoute(tier);
      expect(direct, "the start and finish are nearer than the minimum").toBeLessThan(min);
      const route = raceRouteOf(g, o, lm(g, "race_line"), tier);
      expect(pathLength(route), `tier ${tier}`).toBeGreaterThanOrEqual(min);
      expect(raceRouteOf(g, o, lm(g, "race_line"), tier)).toEqual(route);
      const fin = route[route.length - 1]!;
      expect(Math.hypot(fin.x - lm(g, "lighthouse_point").x, fin.y - lm(g, "lighthouse_point").y)).toBeLessThan(1);
    }
    // The clock follows the roads from gate to gate: at the race's fastest it takes a while.
    const startAt = lm(g, "race_line");
    start(g, "m", { x: startAt.x, y: startAt.y + 12 });
    expect(missions(g).stages.m!.limit).toBeGreaterThan(raceMinRoute(2) / 25);
  });

  // Review m3: the route kept to districts the player can reach, built with few road searches, the same as before.
  it("builds the same routes as before from a handful of road searches", () => {
    const g = game(CITY, [race()]);
    const o = { type: "race" as const, ref: "race_line", to: "lighthouse_point", n: 3 };
    const h = createHash("sha256");
    let most = 0;
    for (const t of [1, 2, 3, 4, 5]) {
      const before = roadSearches();
      h.update(JSON.stringify(raceRouteOf(g, o, lm(g, "race_line"), t)));
      most = Math.max(most, roadSearches() - before);
    }
    // Recorded from the routes as built before the searches were shared (one Dijkstra per leg per place).
    expect(h.digest("hex").slice(0, 16)).toBe("bb2b8bcc1eb048f5");
    // Every pair of places as a tier-5 race: two searches a round, one per leg kept, one back for the laps.
    const pois = g.world.areas.open!.open!.pois;
    for (const s of pois) for (const e of pois) {
      if (s === e) continue;
      const before = roadSearches();
      raceRouteOf(g, { type: "race", ref: s.id, to: e.id, n: 3 }, { x: s.x, y: s.y }, 5);
      most = Math.max(most, roadSearches() - before);
    }
    expect(most).toBeLessThanOrEqual(3 * MISSION.raceWaypoints + 3);
  });

  it("never routes a race through a district the player cannot reach yet", () => {
    const g = game(CITY, [race()], (s) => {
      for (const r of s.regions) for (const c of r.connections) if (c.to === "harbor_row") c.gate = { kind: "flag", ref: "harbor_shut", n: 1 };
    });
    const a = g.world.areas.open!;
    const ok = reachableDistricts(g);
    expect(ok.has("harbor_row")).toBe(false);
    const pois = a.open!.pois.filter((p) => ok.has(p.district));
    let races = 0;
    for (const s of pois) for (const e of pois) {
      if (s === e) continue;
      const route = raceRouteOf(g, { type: "race", ref: s.id, to: e.id, n: 3 }, { x: s.x, y: s.y }, 3);
      races++;
      for (const p of route) expect(districtAt(a, p.x, p.y), `${s.id} to ${e.id}`).not.toBe("harbor_row");
    }
    expect(races).toBeGreaterThan(10);
  });

  it("time runs out; retry restarts the clock from the start line", () => {
    const g = game(CITY, [race()]);
    const startAt = { x: lm(g, "race_line").x, y: lm(g, "race_line").y + 12 };
    start(g, "m", startAt);
    const limit = missions(g).stages.m!.limit;
    expect(view(g, "m").fails).toEqual(["Finish before the time runs out", "Do not get knocked out"]);
    run(g, Math.ceil(limit * 60) + 2);
    expect(g.state.open!.failed?.why).toBe("Time ran out.");
    run(g, 1, { ui: { type: "retry" } });
    expect(missions(g).stages.m!.t).toBeLessThan(0.1);
    expect(g.player.x).toBeCloseTo(startAt.x);
    expect(view(g, "m").instruction).toBe("Race to checkpoint 1 of 3.");
  });

  it("dying during a timed stage fails it", () => {
    const g = game(CITY, [race()]);
    start(g, "m", lm(g, "race_line"));
    core(g).respawns++;
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("You were knocked out.");
  });
});

describe("escort", () => {
  const escort = () => mission("m", [{ text: "x", objective: { type: "escort", ref: "ines_larkspur", to: "gull_hall" }, fail: [{ kind: "npc_dies", ref: "ines_larkspur" }] }]);
  const ines = (g: Game) => live(g).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;

  it("the escort follows, waits when left behind, and arriving completes it", () => {
    const g = game(CITY, [escort()]);
    const house = lm(g, "larkspur_house");
    start(g, "m", { x: house.x + 2, y: house.y + 1 });
    expect(view(g, "m").instruction).toBe("Take Ines Larkspur to Gull Hall in Harbor Row.");
    expect(view(g, "m").fails).toEqual(["Keep Ines Larkspur alive", "Do not get knocked out"]);
    const e = ines(g);
    place(g, e.x + 6, e.y);
    const before = Math.hypot(g.player.x - e.x, g.player.y - e.y);
    run(g, 60);
    expect(Math.hypot(g.player.x - e.x, g.player.y - e.y)).toBeLessThan(before);
    place(g, e.x + MISSION.escortWait + 10, e.y);
    run(g, 31);
    expect(view(g, "m").instruction).toBe("Go back for Ines Larkspur.");
    expect(view(g, "m").target?.entity).toBe(e.id);
    // Riding along in the player's vehicle, then arriving.
    place(g, e.x + 2, e.y);
    driving = { id: 999, ref: "scooter", kind: "bike" };
    run(g, 1);
    const hall = lm(g, "gull_hall");
    place(g, hall.x, hall.y);
    run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("fails when the escort is killed; retry brings them back where the stage began", () => {
    const g = game(CITY, [escort()]);
    const house = lm(g, "larkspur_house");
    start(g, "m", { x: house.x + 2, y: house.y + 1 });
    const e = ines(g);
    const at = { x: e.x, y: e.y };
    // A hostile body touching her hurts her until she falls.
    const foe = spawnEnemy(g, "nightjar_thug", e.x, e.y, true)!;
    // Gang members are neutral until provoked (S3); this one already is.
    foe.ai.owProv = true;
    for (let i = 0; i < 1200 && g.state.mode === "playing"; i++) {
      foe.x = e.x;
      foe.y = e.y;
      foe.spawnT = 0;
      run(g, 1);
    }
    expect(g.state.open!.failed?.why).toBe("Ines Larkspur was killed.");
    g.remove(foe);
    run(g, 1, { ui: { type: "retry" } });
    const back = ines(g);
    expect(back.alive).toBe(true);
    expect(back.x).toBeCloseTo(at.x);
    expect(back.y).toBeCloseTo(at.y);
  });
});

describe("destroy", () => {
  const destroy = () => mission("m", [{ text: "x", objective: { type: "destroy", ref: "relay_box", n: 3 }, timer: 2 }]);

  it("counts the matching objects as they break", () => {
    const g = game(CITY, [destroy()]);
    const yard = lm(g, "relay_yard");
    start(g, "m", { x: yard.x + 3, y: yard.y });
    run(g, 20);
    expect(view(g, "m").instruction).toBe("Smash 3 Relay Boxes at Relay Yard in the Cinder Yards (0 of 3).");
    const boxes = live(g).filter((e) => e.ref.startsWith("relay_box_"));
    expect(boxes).toHaveLength(3);
    expect(boxes.map((b) => b.id)).toContain(view(g, "m").target?.entity);
    for (const [i, b] of boxes.entries()) {
      b.hp = 0;
      g.d.areas[g.area.id]!.gone.push(b.uid);
      g.remove(b);
      run(g, 1);
      if (i < 2) expect(view(g, "m").instruction).toMatch(new RegExp(`\\(${i + 1} of 3\\)\\.$`));
    }
    expect(qstate(g, "m").state).toBe("done");
  });

  it("fails on time", () => {
    const g = game(CITY, [destroy()]);
    start(g, "m", lm(g, "relay_yard"));
    run(g, Math.ceil(missions(g).stages.m!.limit * 60) + 2);
    expect(g.state.open!.failed?.why).toBe("Time ran out.");
  });
});

describe("destroy vehicles: a burnt wreck is not the next target", () => {
  it("after the first of two is wrecked, the guide points at the live one, also while the wreck lies beside the player", async () => {
    const { damageVehicle } = await import("../vehicles");
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "destroy", ref: "hatchback", n: 2 } }])]);
    const yard = lm(g, "relay_yard");
    start(g, "m", { x: yard.x + 3, y: yard.y });
    for (const e of live(g).filter((v) => v.kind === "vehicle")) g.remove(e);
    const near = spawnVehicle(g, "hatchback", g.player.x + 4, g.player.y)!;
    const far = spawnVehicle(g, "hatchback", g.player.x + 14, g.player.y)!;
    g.inject({ godMode: true });
    run(g, 5);
    expect(view(g, "m").target?.entity).toBe(near.id);
    damageVehicle(g, near, 99999, g.player.id, "shot");
    run(g, 2);
    // Burning counts already: the target moves on at once, and stays on the live car once the wreck is there.
    expect(view(g, "m").target?.entity).toBe(far.id);
    run(g, 60 * 5);
    expect(near.gone).toBe(false);
    expect(near.flags & Flag.Wrecked).toBeTruthy();
    expect(view(g, "m").target?.entity).toBe(far.id);
    expect(qstate(g, "m").progress).toBe(1);
  });
});

describe("gather, craft, build", () => {
  it("gather counts what is gathered during the stage, not what is held; leaving the area fails it", () => {
    const g = game(VALE, [mission("m", [{ text: "x", objective: { type: "gather", ref: "stone", n: 4 }, fail: [{ kind: "left_area", ref: "greenhollow" }] }], { giver: "bramble" })]);
    const got = survivalData(g).got;
    got.stone = 5;
    g.inject({ items: { stone: 5 } });
    start(g, "m");
    expect(view(g, "m").instruction).toBe("Mine 4 Stone in Greenhollow.");
    expect(view(g, "m").fails).toEqual(["Stay in Greenhollow"]);
    // Two mined; spending stone does not undo it.
    got.stone = 7;
    g.inject({ items: { stone: 1 } });
    run(g, 1);
    expect(qstate(g, "m").progress).toBe(2);
    expect(view(g, "m").instruction).toBe("Mine 4 Stone in Greenhollow (2 so far).");
    const other = g.area.open!.districts.find((d) => d.regionId === "stonebarrow")!;
    place(g, other.center.x, other.center.y);
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("You left Greenhollow.");
    place(g, 30, 30);
    run(g, 1, { ui: { type: "retry" } });
    run(g, 1);
    expect(qstate(g, "m").progress).toBe(0);
    got.stone = 11;
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("craft counts crafted signals; a rule can fail the stage with fail_quest", () => {
    const g = game(VALE, [mission("m", [{ text: "x", objective: { type: "craft", ref: "plank", n: 8 } }], { giver: "bramble" })], (s) => {
      s.rules = [rule({ id: "boom", on: "flag_set", ref: "boom", do: [{ do: "fail_quest", ref: "m", text: "The workshop burned down" }] })];
    });
    start(g, "m");
    expect(view(g, "m").instruction).toBe("Make 8 Planks. You need 2 more Oak Logs.");
    g.signal("crafted", "plank", 4);
    run(g, 1);
    expect(view(g, "m").instruction).toBe("Make 8 Planks (4 so far). You need 1 more Oak Log.");
    g.inject({ flags: { boom: true } });
    run(g, 1);
    expect(g.state.open!.failed?.why).toBe("The workshop burned down.");
    run(g, 1, { ui: { type: "retry" } });
    g.signal("crafted", "plank", 0);
    g.signal("crafted", "plank", 4);
    run(g, 1);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("build counts placements of the block near the home only", () => {
    const g = game(VALE, [mission("m", [{ text: "x", objective: { type: "build", ref: "plank_wall", n: 2 } }], { giver: "bramble" })]);
    start(g, "m");
    expect(view(g, "m").instruction).toBe("Place 2 Plank Walls at Fennick's Clearing.");
    expect(view(g, "m").target?.label).toBe("Fennick's Clearing");
    const home = lm(g, "fennicks_clearing");
    place(g, home.x + 60, home.y + 60);
    g.signal("block_placed", "plank_wall", 0);
    place(g, home.x + 2, home.y);
    g.signal("block_placed", "torch", 0);
    g.signal("block_placed", "plank_wall", 0);
    run(g, 1);
    expect(view(g, "m").instruction).toBe("Place 2 Plank Walls at Fennick's Clearing (1 so far).");
    g.signal("block_placed", "plank_wall", 0);
    run(g, 1);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("drive", () => {
  it("on foot, the guide points at a ride the player may take", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }])]);
    driving = null;
    start(g, "m");
    run(g, 31);
    const target = live(g).find((e) => e.id === g.state.guide?.target?.entity);
    expect(target?.kind).toBe("vehicle");
    expect(g.state.guide?.instruction ?? "").toMatch(/^Get (in|on) the /);
    expect(g.state.guide?.reason).toBe("The drive to Palm Gazebo in Palm Heights needs a vehicle.");
    // The stage's own line stays the stage.
    expect(view(g, "m").instruction).toBe("Drive to Palm Gazebo in Palm Heights. Get in a vehicle first.");
  });
  it("needs a vehicle; getting out for too long fails it", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "left_vehicle" }] }])]);
    driving = { id: 999, ref: "scooter", kind: "bike" };
    start(g, "m");
    expect(view(g, "m").instruction).toBe("Drive to Palm Gazebo in Palm Heights.");
    expect(view(g, "m").fails).toEqual(["Stay on the Scooter"]);
    driving = null;
    run(g, 31);
    expect(view(g, "m").instruction).toBe("Drive to Palm Gazebo in Palm Heights. Get in a vehicle first.");
    run(g, Math.ceil(MISSION.leaveGrace * 60) - 29);
    expect(g.state.open!.failed?.why).toBe("You left the Scooter.");
    // Back in the scooter (as retry would put the player), then to the destination.
    driving = { id: 999, ref: "scooter", kind: "bike" };
    run(g, 1, { ui: { type: "retry" } });
    const gz = lm(g, "palm_gazebo");
    place(g, gz.x, gz.y);
    run(g, 3);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("abandon, saves, determinism", () => {
  it("abandon puts the mission back on the map from its first stage", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }, { text: "y", objective: { type: "drive", to: "glass_plaza" }, timer: 1 }])]);
    start(g, "m");
    driving = { id: 999, ref: "scooter", kind: "bike" };
    const gz = lm(g, "palm_gazebo");
    place(g, gz.x, gz.y);
    run(g, 3);
    expect(qstate(g, "m").stage).toBe(1);
    run(g, Math.ceil(missions(g).stages.m!.limit * 60) + 2);
    expect(g.state.mode).toBe("failed");
    const ev = run(g, 1, { ui: { type: "abandon" } });
    expect(mev(ev)[0]?.state).toBe("abandoned");
    expect(g.state.mode).toBe("playing");
    expect(qstate(g, "m")).toMatchObject({ state: "inactive", stage: 0 });
    expect(g.state.open!.markers.some((m) => m.id === "mission:m")).toBe(true);
  });

  it("a game saved mid-stage continues identically, timer included", () => {
    const make = () => {
      const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "race", ref: "race_line", to: "lighthouse_point", n: 4 }, timer: 4 }], { giver: "", at: "race_line", kind: "activity" })]);
      start(g, "m", lm(g, "race_line"));
      return g;
    };
    const a = make();
    run(a, 120, { moveX: 1 });
    const c = make();
    c.load(a.save());
    for (let i = 0; i < 240; i++) {
      const inp = { moveX: i % 90 < 60 ? 1 : -1, moveY: i % 50 < 20 ? 0.6 : 0 };
      run(a, 1, inp);
      run(c, 1, inp);
    }
    expect(stateHash(c)).toBe(stateHash(a));
    expect(view(c, "m").timeLeft).toBe(view(a, "m").timeLeft);
  });
});

describe("begin actions waiting for another area", () => {
  it("the guide points the way to an item a stage will put at a place outside the building the player is in", () => {
    const g = game(CITY, [mission("m", [{ text: "x", objective: { type: "collect", ref: "gull_crate" }, begin: [{ do: "spawn_item", ref: "gull_crate", at: "pier_four" }] }])]);
    const dix = Object.keys(g.world.areas).find((id) => id.includes("dix"))!;
    g.inject({ area: dix });
    run(g, 2);
    g.inject({ quests: { m: 0 } });
    run(g, 2);
    expect(missions(g).stages.m!.pending).toBe(true);
    const gd = g.state.guide!;
    expect(gd.instruction).toMatch(/^Go to Pier Four/);
    expect(gd.target?.area).toBe(g.area.id);
  });
});

describe("returning from an interior", () => {
  it("fires enter_region for the district at the door, never the area's start district", () => {
    const g = game(CITY, [], (s) => {
      s.rules = [rule({ id: "oq", on: "enter_region", ref: "old_quarter", do: [{ do: "add_var", ref: "oq", n: 1 }] })];
    });
    const n0 = g.d.state.vars.oq ?? 0;
    const door = g.area.anchors["door:nightjar_tower"]!;
    g.inject({ area: "nightjar_tower" });
    run(g, 2);
    // Walk out through the tower's exit.
    const ex = g.area.exits[0]!;
    place(g, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2);
    run(g, 60);
    expect(g.area.open).toBeDefined();
    expect(Math.hypot(g.player.x - door.x, g.player.y - door.y)).toBeLessThan(4);
    expect(g.d.state.vars.oq ?? 0).toBe(n0);
  });
});

describe("destroy names what the objects share", () => {
  it("lettered objects read as their common name", () => {
    expect(sharedName(["Lamp Sorter A", "Lamp Sorter B", "Lamp Sorter C"])).toBe("Lamp Sorter");
    expect(sharedName(["Relay Box", "Relay Box"])).toBe("Relay Box");
    expect(sharedName(["Crate", "Barrel"])).toBe("Crate");
    expect(sharedName(["Pump"])).toBe("Pump");
  });
});

export type { Entity };

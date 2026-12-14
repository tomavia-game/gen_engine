/**
 * K1 clarity: the opening lessons, the free-roam list, the offer flow, and the
 * plain-reason notes, on the hand-built open world.
 */
import { describe, expect, it } from "vitest";
import { Button, type SimEvent } from "@gen/spec";
import type { Game } from "../../game";
import { run, stateHash } from "../../testing";
import { playerDie } from "../../modes";
import { openGame, openSpec, place, quest } from "../core/test-helpers";
import { tutorial } from "./data";
import { LESSON_MAX } from "./lessons";
import { registerTodoSource, todoDist } from "./todo";

const CITY = "open_saltmarrow";
const VALE = "open_sundered_vale";

const lessons = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "lesson" }> => e.t === "lesson");
const toasts = (ev: SimEvent[]) => ev.filter((e): e is Extract<SimEvent, { t: "toast" }> => e.t === "toast").map((e) => e.text);
const shown = (g: Game) => g.state.open!.tutorial?.about ?? "";

describe("opening lessons", () => {
  it("teach moving, looking, using something and the map, each finished by doing it", () => {
    const g = openGame(openSpec(CITY));
    let ev = run(g, 90);
    expect(shown(g)).toBe("move");
    expect(g.state.open!.tutorial!.text).toMatch(/\{move\}/);
    expect(lessons(ev)).toEqual([{ t: "lesson", about: "move", state: "show" }]);
    ev = run(g, 60 * 3, { moveX: 1 });
    expect(lessons(ev).find((l) => l.about === "move")?.state).toBe("done");
    // The look lesson finishes on a turn of the camera.
    ev = run(g, 120);
    expect(shown(g)).toBe("look");
    run(g, 1, { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0, look: 1 });
    run(g, 120);
    expect(shown(g)).toBe("interact");
    expect(g.state.open!.tutorial!.text).toMatch(/\{interact\}/);
  });

  it("go on to the map, then driving and the wanted level in a city", () => {
    const g = openGame(openSpec(CITY));
    const t = tutorial(g);
    t.done.push("move", "look", "interact");
    run(g, 120);
    expect(shown(g)).toBe("map");
    run(g, 1, { ui: { type: "menu", menu: "map" } });
    run(g, 2);
    run(g, 1, { ui: { type: "menu", menu: "" } });
    run(g, 120);
    expect(t.done).toContain("map");
    expect(shown(g)).toBe("drive");
    expect(g.state.open!.tutorial!.text).toMatch(/get on/);
    // The wanted lesson waits for its moment.
    g.inject({ vehicle: g.spec.vehicles![0]!.id });
    run(g, 120);
    expect(t.done).toContain("drive");
    expect(shown(g)).toBe("");
    g.inject({ wanted: 2 });
    run(g, 120);
    expect(shown(g)).toBe("wanted");
  });

  it("teach gathering, crafting and building in a survival world", () => {
    const g = openGame(openSpec(VALE));
    const t = tutorial(g);
    t.done.push("move", "look", "interact", "map");
    run(g, 120);
    expect(shown(g)).toBe("gather");
    expect(g.state.open!.tutorial!.text).toMatch(/\{attack\}/);
    g.signal("block_mined", "x", 1);
    run(g, 120);
    expect(shown(g)).toBe("craft");
    expect(g.state.open!.tutorial!.text).toMatch(/\{craft\}/);
  });

  it("never stall: an undone lesson steps aside, and none takes input away", () => {
    const g = openGame(openSpec(CITY));
    const x0 = g.player.x;
    run(g, 60 * (LESSON_MAX * 6 + 20));
    const t = tutorial(g);
    expect(t.done).toEqual(expect.arrayContaining(["move", "look", "interact", "map", "drive"]));
    expect(shown(g)).toBe("");
    // A short step: a building's door is three tiles east of the start, and walking into it enters it.
    run(g, 20, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(x0);
  });

  it("are skipped by Injection.noTutorial, and show once per save", () => {
    const g = openGame(openSpec(CITY));
    g.inject({ noTutorial: true });
    expect(lessons(run(g, 300))).toEqual([]);
    expect(g.state.open!.tutorial).toBeNull();
    const a = openGame(openSpec(CITY));
    run(a, 120);
    run(a, 200, { moveX: 1 });
    const saved = a.save();
    const b = openGame(openSpec(CITY));
    b.load(saved);
    expect(tutorial(b).done).toContain("move");
    for (let i = 0; i < 400; i++) {
      const inp = { moveX: i % 90 < 40 ? 1 : -1, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
      run(a, 1, inp);
      run(b, 1, inp);
    }
    expect(stateHash(b)).toBe(stateHash(a));
  });
});

describe("free-roam list", () => {
  it("lists missions on offer nearest first, with the quest to track, written by the engine", () => {
    const g = openGame(openSpec(CITY));
    g.d.quests.find((q) => q.id === "m1_wheels")!.state = "done";
    run(g, 31);
    const todo = g.state.open!.todo!;
    const missions = todo.filter((t) => t.id.startsWith("mission:"));
    expect(missions.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < todo.length; i++) expect(todo[i]!.dist).toBeGreaterThanOrEqual(todo[i - 1]!.dist);
    const hot = missions.find((t) => t.quest === "m2_hot_cargo")!;
    expect(hot).toMatchObject({ kind: "story", title: g.spec.quests.find((q) => q.id === "m2_hot_cargo")!.title });
    expect(hot.text).toBe("Talk to Rook at Rook's Garage in the Old Quarter.");
  });

  it("names the active mission instead of offering tracking while one runs", () => {
    const g = openGame(openSpec(CITY));
    g.d.quests.find((q) => q.id === "m1_wheels")!.state = "done";
    g.inject({ quests: { m2_hot_cargo: 0 } });
    run(g, 31);
    const rest = g.state.open!.todo!.filter((t) => t.id.startsWith("mission:"));
    for (const t of rest) {
      expect(t.quest).toBeUndefined();
      expect(t.text).toMatch(/After your current mission\.$/);
    }
  });

  it("takes entries from registered sources", () => {
    const g = openGame(openSpec(CITY));
    registerTodoSource((gg, here) => (gg.spec.meta.title === g.spec.meta.title ? [{ id: "test:spot", kind: "job", title: "Taxi", text: "Go to the rank.", area: here.area, x: here.x + 1, y: here.y, dist: todoDist(here, here.area, here.x + 1, here.y) }] : []));
    run(g, 31);
    expect(g.state.open!.todo![0]).toMatchObject({ id: "test:spot", dist: 1 });
  });
});

describe("the drive lesson names the vehicle of the step (issue #149)", () => {
  const steal = quest({
    id: "wheels", title: "Borrowed Wheels", desc: "", main: true,
    stages: [{ text: "Steal the van", objective: { type: "steal", ref: "courier_van", to: "palm_gazebo" }, begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "glass_plaza" }] }],
    mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
  });

  function driveLesson(quests: ReturnType<typeof quest>[], active: string): string {
    const g = openGame(openSpec(CITY, true, (s) => (s.quests = quests)));
    tutorial(g).done.push("move", "look", "interact", "map");
    if (active) g.inject({ quests: { [active]: 0 } });
    run(g, 120);
    expect(shown(g)).toBe("drive");
    return g.state.open!.tutorial!.text;
  }

  it("with a steal stage running, the lesson names the vehicle to steal, not the first one in the game", () => {
    const text = driveLesson([steal], "wheels");
    expect(text).toMatch(/^Walk up to the Courier Van and press \{interact\} to get in\./);
    expect(text).not.toMatch(/a bike/);
  });

  it("with no stage about a vehicle, it says what it said before", () => {
    expect(driveLesson([steal], "")).toMatch(/^Walk up to a bike and press \{interact\} to get on\./);
  });
});

describe("offer flow", () => {
  const rookJob = (extra: Record<string, unknown> = {}) => quest({
    id: "job", title: "Test Job", desc: "", main: true,
    stages: [{ text: "x", objective: { type: "drive", to: "palm_gazebo" } }],
    mission: { kind: "story", giver: "dix_halloran", reward: 1, ...extra },
  });

  function atDix(g: Game): void {
    const dix = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "dix_halloran")!;
    place(g, dix.x + 0.8, dix.y);
    run(g, 20);
  }

  it("plays a giver's dialogue once before the card, then goes straight to the card", () => {
    const g = openGame(openSpec(CITY, true, (s) => (s.quests = [rookJob()])));
    g.inject({ noTutorial: true });
    atDix(g);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("dialogue");
    for (let i = 0; i < 6 && g.state.mode === "dialogue"; i++) run(g, 2, { ui: { type: "dialogue_advance" } });
    expect(g.state.mode).toBe("offer");
    run(g, 1, { ui: { type: "decline" } });
    run(g, 2);
    // Declined, with a dialogue: the next visit offers the job again at once, no repeat.
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("offer");
  });

  it("a shopkeeper giver opens the shop once after a decline, then offers again", () => {
    const g = openGame(openSpec(CITY, true, (s) => (s.quests = [rookJob({ giver: "rook_tamsin" })])));
    g.inject({ noTutorial: true });
    const rook = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "rook_tamsin")!;
    place(g, rook.x + 0.8, rook.y);
    run(g, 20);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("offer");
    run(g, 1, { ui: { type: "decline" } });
    run(g, 2);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("shop");
    run(g, 1, { ui: { type: "close" } });
    run(g, 2);
    run(g, 1, { buttons: Button.Interact });
    expect(g.state.mode).toBe("offer");
  });

  it("a giver with work says so while another mission runs", () => {
    const g = openGame(openSpec(CITY, true, (s) => {
      s.quests = [rookJob({ giver: "rook_tamsin" }), quest({ ...rookJob(), id: "other", title: "Other Job" })];
    }));
    g.inject({ noTutorial: true, quests: { other: 0 } });
    const rook = g.area.spawns.find((s) => s.kind === "npc" && s.ref === "rook_tamsin")!;
    place(g, rook.x + 0.8, rook.y);
    run(g, 20);
    const ev = run(g, 1, { buttons: Button.Interact });
    expect(toasts(ev)).toContain("Rook has work for you once Other Job is done.");
  });
});

describe("plain reasons", () => {
  it("say what happened after a death, where the player woke and what it cost", () => {
    const g = openGame(openSpec(CITY));
    g.inject({ noTutorial: true, items: { chits: 100 } });
    run(g, 5);
    playerDie(g);
    let ev = run(g, 2);
    expect(g.state.mode).toBe("dead");
    // #134: the down card itself says what the knockout cost, under the engine's heading.
    expect(g.state.deathTitle).toBe("Knocked down");
    expect(g.state.deathText).toMatch(/ It cost you \d+ Chits\.$/);
    ev = ev.concat(run(g, 1, { ui: { type: "respawn" } }), run(g, 3));
    const line = toasts(ev).find((t) => /You woke up/.test(t));
    expect(line).toMatch(/^You went down\. You woke up at .+\. You lost \d+ Chits\.$/);
  });

  it("say when the law is after the player and when they are clear", () => {
    const g = openGame(openSpec(CITY));
    g.inject({ noTutorial: true });
    run(g, 2);
    g.inject({ wanted: 1 });
    let ev = run(g, 2);
    expect(toasts(ev).some((t) => /are after you\. Get out of their sight/.test(t))).toBe(true);
    g.inject({ wanted: 0 });
    ev = run(g, 2);
    expect(toasts(ev).some((t) => /^You lost the /.test(t))).toBe(true);
  });

  it("say what comes out at night and what keeps it away", () => {
    const g = openGame(openSpec(VALE));
    g.inject({ noTutorial: true, hour: 17 });
    run(g, 2);
    g.inject({ hour: 23 });
    const ev = run(g, 3);
    const h = ev.find((e): e is Extract<SimEvent, { t: "hint" }> => e.t === "hint" && e.about === "night_danger");
    expect(h?.text).toMatch(/^Night has fallen\. .* Stay near lit torches or your home/);
  });
});

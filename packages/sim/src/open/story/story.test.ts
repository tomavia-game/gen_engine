/**
 * The story system on the hand-built open world, with a copy of the city fixture that
 * has acts, endings, calls, a rival and stealth stages set: calls (timing, queue, gap,
 * waiting behind menus, dismiss, the dead and the unknown, begin calls on a retry), acts
 * (the banner, act_began, the act condition, missions held back, injection), endings
 * (chosen, by condition, none), stealth (sneaking, cones, walls, the meter behind the
 * spotted fail), saving mid-call and mid-tail, replay, and a game without any of it.
 */
import { describe, expect, it } from "vitest";
import { Button, Flag, STORY, type GameSpec, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import { Game } from "../../game";
import { input, run, stateHash } from "../../testing";
import { live, openGame, openSpec, place, plain, quest, rule } from "../core/test-helpers";
import { crime } from "../crime/data";
import { put } from "../crime/test-helpers";
import { failStage } from "../missions/stages";
import { landmarkPoint } from "../missions/places";
import { currentAct } from "./acts";
import { callSeconds } from "./calls";
import { story } from "./data";
import { lookDir, watcherSees } from "./stealth";
import { spawnVehicle } from "../vehicles/api";
import { rideAt } from "../vehicles/testkit";

const CITY = "open_saltmarrow";
const ROAD_Y = 33.5;

/** The city fixture with its acts replaced by test ones and endings: missions 1-2b act 1, 3-4 act 2, 5, 5b and the finale act 3. */
function storySpec(mut?: (s: GameSpec) => void): GameSpec {
  return openSpec(CITY, false, (s) => {
    const acts: Record<string, number> = {
      m1_wheels: 1, m2_hot_cargo: 1, m2b_loft: 1, m3_runner: 2, m3b_bagman: 2, m3c_file: 2, m4_witness: 2, m5_relays: 3, m5b_ledger: 3, m6_finale: 3, a_turf: 2,
    };
    for (const q of s.quests) if (q.mission && acts[q.id]) q.mission.act = acts[q.id];
    s.open!.story = {
      acts: [
        { title: "Debts", intro: "Rook needs money fast." },
        { title: "The Ledger", intro: "The Syndicate knows your name now." },
        { title: "The Tower", intro: "Madame Orrin is the last one standing." },
      ],
      endings: [
        { id: "gull", title: "Queen of the Docks", text: "The Gulls run the harbor with you.", if: [{ test: "flag", ref: "sided_gulls", op: "is", n: 0 }] },
        { id: "free", title: "Free and Clear", text: "You walk away with nothing owed.", if: [] },
      ],
      rival: "captain_marrow",
    };
    mut?.(s);
  });
}

function game(spec: GameSpec, seed = 1): Game {
  const g = openGame(spec, { camps: 0 }, seed);
  crime(g).spawnT = 1e9;
  return g;
}

const bare = (mut?: (s: GameSpec) => void) => openSpec(CITY, true, mut);
const ev = <T extends SimEvent["t"]>(list: SimEvent[], t: T) => list.filter((e): e is Extract<SimEvent, { t: T }> => e.t === t);
const call = (ref: string, text: string) => ({ do: "call", ref, text });

/* --------------------------------------------------------------- calls */

describe("calls", () => {
  it("show the caller's name and the text for base plus per character, without stopping play", () => {
    const g = game(bare((s) => (s.rules = [rule({ id: "r", on: "game_start", do: [call("rook_tamsin", "Kid, the van is at the pier.")] })])));
    const out = run(g, 2);
    expect(ev(out, "call")).toEqual([{ t: "call", from: "rook_tamsin", name: "Rook", text: "Kid, the van is at the pier." }]);
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.call).toMatchObject({ from: "rook_tamsin", name: "Rook", text: "Kid, the van is at the pier." });
    const secs = callSeconds("Kid, the van is at the pier.");
    expect(secs).toBeCloseTo(STORY.callBase + STORY.callPerChar * 28, 5);
    run(g, Math.floor(secs * 60) - 10);
    expect(g.state.open!.call).toBeTruthy();
    run(g, 20);
    expect(g.state.open!.call).toBeUndefined();
  });

  it("queue with a gap between them, and wait while a menu has the screen", () => {
    const g = game(bare((s) => (s.rules = [rule({ id: "r", on: "game_start", do: [call("rook_tamsin", "One."), call("benny_quill", "Two.")] })])));
    run(g, 2);
    expect(g.state.open!.call?.text).toBe("One.");
    g.step(input({ ui: { type: "call_dismiss" } }));
    expect(g.state.open!.call).toBeUndefined();
    // The gap, then the next one; a menu in between holds the queue.
    g.step(input({ ui: { type: "menu", menu: "map" } }));
    expect(g.state.mode).toBe("menu");
    run(g, Math.ceil(STORY.callGap * 60) + 30);
    expect(g.state.open!.call).toBeUndefined();
    g.step(input({ ui: { type: "menu", menu: "" } }));
    expect(g.state.mode).toBe("playing");
    run(g, Math.floor(STORY.callGap * 60) - 6);
    expect(g.state.open!.call).toBeUndefined();
    const out = run(g, 12);
    expect(ev(out, "call").map((c) => c.text)).toEqual(["Two."]);
    expect(g.state.open!.call?.name).toBe("Benny Quill");
  });

  it("from someone unknown or dead are dropped", () => {
    const g = game(bare((s) => (s.rules = [rule({ id: "r", on: "flag_set", ref: "go", do: [call("nobody_here", "Hello."), call("benny_quill", "Benny here.")] })])));
    run(g, 2);
    const benny = live(g).find((e) => e.kind === "npc" && e.ref === "benny_quill");
    if (benny) benny.alive = false;
    else {
      // Benny is not streamed in: his spawn is gone for good.
      for (const aid in g.world.areas) {
        const sp = g.world.areas[aid]!.spawns.find((x) => x.kind === "npc" && x.ref === "benny_quill");
        if (sp) (g.d.areas[aid] ??= { gone: [], objs: {}, tiles: {}, visited: false }).gone.push(sp.uid);
      }
    }
    g.inject({ flags: { go: true } });
    const out = run(g, 30);
    expect(ev(out, "call")).toEqual([]);
    expect(story(g).queue).toEqual([]);
  });

  it("a call in a stage's begin actions is heard once: not again on a retry", () => {
    const spec = bare((s) => {
      s.quests = [quest({
        id: "m", title: "Job", desc: "A job.", main: true, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
        stages: [{ text: "Drive", objective: { type: "drive", to: "palm_gazebo" }, begin: [call("rook_tamsin", "Get going, kid.")] }],
      })];
    });
    const g = game(spec);
    g.inject({ quests: { m: 0 } });
    const first = run(g, 2);
    expect(ev(first, "call").length).toBe(1);
    g.step(input({ ui: { type: "call_dismiss" } }));
    // Fail the stage and retry it.
    failStage(g, "m", "Test.");
    expect(g.state.mode).toBe("failed");
    g.step(input({ ui: { type: "retry" } }));
    const after = run(g, 200);
    expect(g.state.mode).toBe("playing");
    expect(ev(after, "call")).toEqual([]);
  });

  it("survive a save and load mid-call", () => {
    const g = game(bare((s) => (s.rules = [rule({ id: "r", on: "game_start", do: [call("rook_tamsin", "First."), call("rook_tamsin", "Second.")] })])));
    run(g, 60);
    const saved = g.save();
    const h = game(bare((s) => (s.rules = [rule({ id: "r", on: "game_start", do: [call("rook_tamsin", "First."), call("rook_tamsin", "Second.")] })])));
    h.load(saved);
    expect(h.state.open!.call).toEqual(g.state.open!.call);
    const a = run(g, 400).filter((e) => e.t === "call");
    const b = run(h, 400).filter((e) => e.t === "call");
    expect(b).toEqual(a);
    expect(stateHash(h)).toBe(stateHash(g));
  });
});

/* ---------------------------------------------------------------- acts */

describe("acts", () => {
  it("act 1 begins at the start; the act rises when its story missions are done", () => {
    const g = game(storySpec((s) => s.rules.push(rule({ id: "a2", on: "act_began", n: 2, do: [{ do: "set_flag", ref: "act_two" }] }))));
    const out = run(g, 2);
    expect(ev(out, "act")).toEqual([{ t: "act", n: 1, title: "Debts", text: "Rook needs money fast." }]);
    expect(g.state.open!.act).toMatchObject({ n: 1, of: 3, title: "Debts" });
    expect(g.state.open!.act!.banner).toBeGreaterThan(0);
    run(g, STORY.actBanner * 60 + 10);
    expect(g.state.open!.act!.banner).toBe(0);
    g.inject({ quests: { m1_wheels: -1, m2_hot_cargo: -1, m2b_loft: -1 } });
    const next = run(g, 2);
    expect(ev(next, "act").map((a) => a.n)).toEqual([2]);
    expect(g.state.flags.act_two).toBe(true);
    expect(currentAct(g)).toBe(2);
  });

  it("the act condition reads the current act", () => {
    const g = game(storySpec((s) => s.rules.push(rule({ id: "c", on: "timer", n: 1, if: [{ test: "act", op: "ge", n: 2 }], do: [{ do: "set_flag", ref: "late" }] }))));
    run(g, 90);
    expect(g.state.flags.late).toBeFalsy();
    g.inject({ act: 2 });
    run(g, 90);
    expect(g.state.flags.late).toBe(true);
    expect(g.state.open!.act!.n).toBe(2);
  });

  it("a later act's mission is not offered before the earlier act is done, whatever its requirements say", () => {
    const g = game(storySpec((s) => {
      // A hand-written slip: the act 2 mission needs nothing, and Rook would offer it first.
      const m3 = s.quests.find((q) => q.id === "m3_runner")!;
      m3.mission!.requires = [];
      s.quests = [m3, ...s.quests.filter((q) => q !== m3)];
    }));
    run(g, 2);
    // Rook's marker is for an act 1 mission, not the act 2 one.
    const marks = g.state.open!.markers.filter((m) => m.id.startsWith("mission:"));
    expect(marks.some((m) => m.id === "mission:m3_runner")).toBe(false);
    expect(marks.some((m) => m.id === "mission:m1_wheels")).toBe(true);
    // Talking to Rook offers the act 1 mission.
    g.signal("interact", "rook_tamsin", 0);
    run(g, 1);
    expect(g.state.mode).toBe("offer");
    expect(g.state.open!.offer?.quest).toBe("m1_wheels");
    g.step(input({ ui: { type: "decline" } }));
    // Act 1 done: now it may be offered.
    g.inject({ quests: { m1_wheels: -1, m2_hot_cargo: -1, m2b_loft: -1 } });
    run(g, 2);
    expect(g.state.open!.markers.some((m) => m.id === "mission:m3_runner")).toBe(true);
  });

  it("a game without acts shows nothing", () => {
    const g = game(openSpec(CITY, false, plain));
    const out = run(g, 5);
    expect(ev(out, "act")).toEqual([]);
    expect(g.state.open!.act).toBeUndefined();
  });
});

/* ------------------------------------------------------------- endings */

describe("endings", () => {
  const winSpec = (mut?: (s: GameSpec) => void) => storySpec((s) => {
    s.win = { kind: "flag", ref: "won_now", n: 0, text: "You won." };
    mut?.(s);
  });

  it("the first ending whose conditions hold replaces the win text; its id is kept", () => {
    const g = game(winSpec());
    run(g, 2);
    g.inject({ flags: { sided_gulls: true } });
    g.inject({ flags: { won_now: true } });
    const out = run(g, 2);
    expect(g.state.mode).toBe("won");
    expect(ev(out, "end")).toEqual([{ t: "end", result: "won", text: "The Gulls run the harbor with you.", title: "Queen of the Docks" }]);
    expect(ev(out, "banner")[0]).toMatchObject({ text: "Queen of the Docks" });
    expect(g.state.flags["ending:gull"]).toBe(true);
    expect(story(g).ending).toBe("gull");
  });

  it("set_ending chooses one; without a match it falls to the last", () => {
    const g = game(winSpec((s) => s.rules.push(rule({ id: "e", on: "flag_set", ref: "pick", do: [{ do: "set_ending", ref: "free" }] }))));
    run(g, 2);
    g.inject({ flags: { sided_gulls: true, pick: true } });
    run(g, 2);
    g.inject({ flags: { won_now: true } });
    const out = run(g, 2);
    expect(ev(out, "end")[0]!.text).toBe("You walk away with nothing owed.");
    const h = game(winSpec());
    run(h, 2);
    h.inject({ flags: { won_now: true } });
    expect(ev(run(h, 2), "end")[0]!.text).toBe("You walk away with nothing owed.");
  });

  it("a game without endings wins as before", () => {
    const g = game(openSpec(CITY, false, (s) => {
      plain(s);
      s.win = { kind: "flag", ref: "won_now", n: 0, text: "You won." };
    }));
    run(g, 2);
    g.inject({ flags: { won_now: true } });
    const out = run(g, 2);
    expect(ev(out, "end")).toEqual([{ t: "end", result: "won", text: "You won." }]);
    expect(ev(out, "banner")).toEqual([]);
  });
});

/* ------------------------------------------------------------- stealth */

/** A hostile Nightjar thug standing still at (x, y), looking along `dir`. */
function watcher(g: Game, x: number, y: number, dir: number): Entity {
  const e = put(g, "nightjar_thug", x, y);
  e.ai.owProv = true;
  e.ai.owLook = dir;
  return e;
}

/** Freeze a watcher in place (its AI would turn it toward the player). */
function freeze(e: Entity): void {
  e.vx = e.vy = 0;
  e.speedMul = 0;
}

describe("stealth", () => {
  it("sneaking needs the ability, moves at the sneak share and sets the flag", () => {
    const speed = (abilities: string[], buttons: number) => {
      const g = game(bare());
      if (abilities.length) g.inject({ abilities });
      place(g, 120.5, ROAD_Y);
      run(g, 60, { moveX: 1, buttons });
      const x0 = g.player.x;
      run(g, 60, { moveX: 1, buttons });
      return { v: g.player.x - x0, flag: (g.player.flags & Flag.Sneaking) !== 0, g };
    };
    const walk = speed([], 0);
    const noAbility = speed([], Button.Sneak);
    const sneak = speed(["sneak"], Button.Sneak);
    expect(noAbility.v).toBeCloseTo(walk.v, 5);
    expect(noAbility.flag).toBe(false);
    expect(sneak.flag).toBe(true);
    expect(sneak.v).toBeCloseTo(walk.v * STORY.sneakSpeed, 1);
    expect(sneak.g.state.open!.stealth).toMatchObject({ sneaking: true });
  });

  it("a watcher sees ahead in its cone and range, not behind; sneaking shrinks the range", () => {
    const g = game(bare());
    g.inject({ abilities: ["sneak"], godMode: true });
    place(g, 100.5, ROAD_Y);
    const e = watcher(g, 110.5, ROAD_Y, Math.PI);
    freeze(e);
    const look = lookDir(g, e);
    expect(Math.abs(Math.cos(look) + 1)).toBeLessThan(0.2);
    expect(watcherSees(g, e, 104.5, ROAD_Y, false)).toBeGreaterThan(0);
    expect(watcherSees(g, e, 104.5, ROAD_Y, true)).toBe(-1);
    expect(watcherSees(g, e, 108, ROAD_Y, true)).toBeGreaterThan(0);
    // Behind it, out of hearing.
    expect(watcherSees(g, e, 116.5, ROAD_Y, false)).toBe(-1);
    // Out of range ahead.
    expect(watcherSees(g, e, 110.5 - STORY.sight - 1, ROAD_Y, false)).toBe(-1);
  });

  it("walls block a watcher's sight", () => {
    const g = game(bare());
    // A solid tile with open ground three tiles either side on the same row.
    let found: { x: number; y: number } | null = null;
    for (let y = 40; y < 200 && !found; y++) {
      for (let x = 40; x < 200; x++) {
        if (g.grid.at(x, y) === 1 && g.grid.at(x - 3, y) === 0 && g.grid.at(x + 3, y) === 0 && g.grid.at(x + 1, y) === 1) {
          found = { x, y };
          break;
        }
      }
    }
    expect(found).toBeTruthy();
    let wx = found!.x - 1;
    while (g.grid.at(wx, found!.y) === 1) wx--;
    let px = found!.x + 1;
    while (g.grid.at(px, found!.y) === 1) px++;
    if (px - wx > STORY.sight) return; // a building too wide to test the line through
    place(g, px + 0.5, found!.y + 0.5);
    const e = watcher(g, wx + 0.5, found!.y + 0.5, 0);
    freeze(e);
    expect(watcherSees(g, e, px + 0.5, found!.y + 0.5, false)).toBe(-1);
  });

  const spottedSpec = () => bare((s) => {
    s.quests = [quest({
      id: "m", title: "Quiet Job", desc: "Get there without being seen.", main: true, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
      stages: [{ text: "Go", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "spotted", ref: "nightjar" }] }],
    })];
  });

  it("the spotted fail waits for the notice meter; breaking away drains it", () => {
    const g = game(spottedSpec());
    g.inject({ godMode: true });
    place(g, 104.5, ROAD_Y);
    g.inject({ quests: { m: 0 } });
    run(g, 1);
    const e = watcher(g, 110.5, ROAD_Y, Math.PI);
    run(g, 1);
    freeze(e);
    // In sight: the meter fills, but not at once.
    run(g, 20, {});
    freeze(e);
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.stealth!.notice).toBeGreaterThan(0);
    expect(g.state.open!.stealth!.notice).toBeLessThan(1);
    expect(g.state.open!.stealth!.watchers?.some((w) => w.entity === e.id)).toBe(true);
    // Break away out of range: it drains.
    place(g, 80.5, ROAD_Y);
    const out = run(g, Math.ceil(STORY.noticeDrain * 60) + 10);
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.stealth!.notice).toBe(0);
    expect(ev(out, "stealth").map((x) => x.state)).toContain("hidden");
    // Stay in sight: spotted, and the stage fails with the old reason.
    place(g, 105.5, ROAD_Y);
    for (let i = 0; i < 200 && g.state.mode === "playing"; i++) {
      freeze(e);
      e.x = 110.5;
      e.y = ROAD_Y;
      run(g, 1);
    }
    expect(g.state.open!.failed?.why).toBe("The Nightjar Syndicate saw you.");
  });

  it("sneaking past a watcher's back does not fill the meter", () => {
    const g = game(spottedSpec());
    g.inject({ godMode: true, abilities: ["sneak"] });
    place(g, 104.5, ROAD_Y);
    g.inject({ quests: { m: 0 } });
    const e = watcher(g, 110.5, ROAD_Y, 0);
    for (let i = 0; i < 120; i++) {
      freeze(e);
      e.x = 110.5;
      e.y = ROAD_Y;
      e.ai.owLook = 0;
      run(g, 1, { buttons: Button.Sneak });
    }
    expect(g.state.mode).toBe("playing");
    expect(story(g).notice[String(e.id)] ?? 0).toBe(0);
  });
});

/* ---------------------------------------------------------------- tail */

describe("tail", () => {
  const tailSpec = (to = "palm_gazebo") => bare((s) => {
    s.quests = [quest({
      id: "t", title: "Shadow Ines", desc: "Follow Ines to the gazebo.", main: true, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
      stages: [{ text: "Follow Ines", objective: { type: "tail", ref: "ines_larkspur", to } }],
    })];
  });

  function startTail(g: Game): Entity {
    const npc = g.world.areas[g.area.id]!.spawns.find((x) => x.kind === "npc" && x.ref === "ines_larkspur")!;
    expect(npc).toBeTruthy();
    place(g, npc.x + 8, npc.y);
    g.inject({ quests: { t: 0 }, godMode: true });
    run(g, 2);
    return live(g).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
  }

  /** Follow at about `gap` tiles behind, on the target's own trail. */
  function follow(g: Game, ines: Entity, gap: number, ticks: number): void {
    const trail: { x: number; y: number }[] = [];
    for (let i = 0; i < ticks && g.state.mode === "playing" && g.d.quests[0]!.state === "active"; i++) {
      trail.push({ x: ines.x, y: ines.y });
      while (trail.length > 1 && Math.hypot(trail[0]!.x - ines.x, trail[0]!.y - ines.y) > gap) trail.shift();
      place(g, trail[0]!.x + (trail.length === 1 ? gap : 0), trail[0]!.y);
      run(g, 1);
    }
  }

  it("the target walks the roads to the destination; following at a good distance completes it", () => {
    const g = game(tailSpec());
    const ines = startTail(g);
    const view = g.state.quests.find((q) => q.id === "t")!;
    expect(view.instruction).toBe("Follow Ines Larkspur to Palm Gazebo in Palm Heights without being seen.");
    expect(view.target?.entity).toBe(ines.id);
    expect(view.fails).toEqual(["Do not let Ines Larkspur see you", "Do not lose Ines Larkspur"]);
    expect(g.state.open!.stealth).toMatchObject({ tail: 0, target: ines.id });
    const dest = landmarkPoint(g, "palm_gazebo")!;
    follow(g, ines, 10, 60 * 120);
    expect(g.state.open!.failed).toBeFalsy();
    expect(g.d.quests[0]!.state).toBe("done");
    expect(Math.hypot(ines.x - dest.x, ines.y - dest.y)).toBeLessThan(5);
  });

  it("too close for too long: spotted; too far for too long: lost", () => {
    const g = game(tailSpec("pier_four"));
    const ines = startTail(g);
    follow(g, ines, 2, 60 * 4);
    expect(g.state.open!.failed?.why).toBe("Ines Larkspur spotted you.");
    g.step(input({ ui: { type: "retry" } }));
    run(g, 2);
    expect(g.state.mode).toBe("playing");
    const back = live(g).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    expect(Math.hypot(back.x - story(g).tail!.sx, back.y - story(g).tail!.sy)).toBeLessThan(0.5);
    follow(g, back, 10, 60);
    expect(g.d.quests[0]!.state).toBe("active");
    place(g, back.x + 60, back.y);
    run(g, Math.ceil(STORY.tail.lostSeconds * 60) + 30);
    expect(g.state.open!.failed?.why).toBe("You lost Ines Larkspur.");
  });

  it("a trip into an interior and back leaves the target where it was walking", () => {
    const g = game(tailSpec("pier_four"));
    const ines = startTail(g);
    follow(g, ines, 10, 60 * 4);
    expect(g.d.quests[0]!.state).toBe("active");
    const at = { x: ines.x, y: ines.y };
    const me = { x: g.player.x, y: g.player.y };
    const inside = Object.keys(g.world.areas).find((id) => id !== g.area.id && !g.world.areas[id]!.open)!;
    expect(inside).toBeTruthy();
    g.inject({ area: inside });
    run(g, 30);
    expect(g.area.id).toBe(inside);
    g.inject({ area: "open", pos: me });
    run(g, 2);
    const back = live(g).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    expect(Math.hypot(back.x - at.x, back.y - at.y)).toBeLessThan(1);
    expect(back.ai.owPin).toBeTruthy();
    follow(g, back, 10, 60 * 3);
    expect(g.state.open!.failed).toBeFalsy();
    expect(g.d.quests[0]!.state).toBe("active");
    expect(Math.hypot(back.x - at.x, back.y - at.y)).toBeGreaterThan(3);
  });

  it("the target steps round a parked car in its way rather than walk into it for good", () => {
    const g = game(tailSpec("pier_four"));
    const ines = startTail(g);
    // Stay put until the target is 10 tiles off, then walk its trail 10 tiles behind.
    const trail: { x: number; y: number }[] = [];
    const shadow = (ticks: number) => {
      for (let i = 0; i < ticks && g.d.quests[0]!.state === "active" && !g.state.open!.failed; i++) {
        trail.push({ x: ines.x, y: ines.y });
        while (trail.length > 1 && Math.hypot(trail[1]!.x - ines.x, trail[1]!.y - ines.y) >= 10) trail.shift();
        if (Math.hypot(trail[0]!.x - ines.x, trail[0]!.y - ines.y) >= 10) place(g, trail[0]!.x, trail[0]!.y);
        run(g, 1);
      }
    };
    shadow(60 * 4);
    // A van three tiles ahead, just across the line the target walks (as a car the player left on the kerb).
    const k = Math.hypot(ines.vx, ines.vy);
    expect(k).toBeGreaterThan(0);
    const fx = ines.vx / k;
    const fy = ines.vy / k;
    const van = spawnVehicle(g, "courier_van", ines.x + fx * 3 - fy * 1.05, ines.y + fy * 3 + fx * 1.05)!;
    expect(Math.hypot(van.x - ines.x, van.y - ines.y)).toBeLessThan(4.5);
    const from = { x: ines.x, y: ines.y };
    shadow(60 * 8);
    expect(g.state.open!.failed).toBeFalsy();
    expect(Math.hypot(ines.x - from.x, ines.y - from.y)).toBeGreaterThan(12);
  });

  it("boxed in by cars on every side, the walking target slips through along its route and goes on", () => {
    const g = game(tailSpec("pier_four"));
    const ines = startTail(g);
    const trail: { x: number; y: number }[] = [];
    const shadow = (ticks: number) => {
      for (let i = 0; i < ticks && g.d.quests[0]!.state === "active" && !g.state.open!.failed; i++) {
        trail.push({ x: ines.x, y: ines.y });
        while (trail.length > 1 && Math.hypot(trail[1]!.x - ines.x, trail[1]!.y - ines.y) >= 10) trail.shift();
        if (Math.hypot(trail[0]!.x - ines.x, trail[0]!.y - ines.y) >= 10) place(g, trail[0]!.x, trail[0]!.y);
        run(g, 1);
      }
    };
    shadow(60 * 2);
    // Round A acceptance, city seed 4: the player's car and a parked sedan either side of a walking target, and
    // the kerb behind her. Here: cars on all four sides, so no sidestep gets her out.
    for (const [dx, dy] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]] as const) {
      const v = spawnVehicle(g, "sedan", ines.x + dx, ines.y + dy)!;
      v.x = ines.x + dx;
      v.y = ines.y + dy;
    }
    const from = { x: ines.x, y: ines.y };
    shadow(60 * 12);
    expect(g.state.open!.failed).toBeFalsy();
    expect(Math.hypot(ines.x - from.x, ines.y - from.y)).toBeGreaterThan(3);
  });

  it("the target walks round a car parked on a corner of its route and goes on", () => {
    const g = game(tailSpec("pier_four"));
    const ines = startTail(g);
    const trail: { x: number; y: number }[] = [];
    const shadow = (ticks: number) => {
      for (let i = 0; i < ticks && g.d.quests[0]!.state === "active" && !g.state.open!.failed; i++) {
        trail.push({ x: ines.x, y: ines.y });
        while (trail.length > 1 && Math.hypot(trail[1]!.x - ines.x, trail[1]!.y - ines.y) >= 10) trail.shift();
        if (Math.hypot(trail[0]!.x - ines.x, trail[0]!.y - ines.y) >= 10) place(g, trail[0]!.x, trail[0]!.y);
        run(g, 1);
      }
    };
    shadow(60 * 2);
    // A sedan standing on the next corner of the route (from a real run: the target circled it for a minute,
    // aiming at a point under the car and sidestepping back and forth).
    const rec = story(g).tail!;
    const i = rec.path.findIndex((q, k) => k >= rec.pi && k < rec.path.length - 1 && Math.hypot(q.x - ines.x, q.y - ines.y) > 5);
    expect(i).toBeGreaterThanOrEqual(0);
    const corner = rec.path[i]!;
    const prev = i > rec.pi ? rec.path[i - 1]! : { x: ines.x, y: ines.y };
    const k = Math.hypot(corner.x - prev.x, corner.y - prev.y) || 1;
    const ux = (corner.x - prev.x) / k;
    const uy = (corner.y - prev.y) / k;
    // As in that run: half a tile short of the corner and a little to one side, covering the point.
    spawnVehicle(g, "sedan", corner.x - ux * 0.5 - uy * 0.7, corner.y - uy * 0.5 + ux * 0.7);
    shadow(60 * 20);
    expect(g.state.open!.failed).toBeFalsy();
    expect(story(g).tail?.done || story(g).tail!.pi > i).toBeTruthy();
  });

  it("a car tail: the car pulls out along its route, notices a car behind it but not one ahead, and a retry puts the player's car back", () => {
    const g = game(bare((s) => {
      s.quests = [quest({
        id: "t", title: "Shadow Ines", desc: "Follow Ines's van to the pier.", main: true, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
        stages: [{ text: "Follow Ines's van", objective: { type: "tail", ref: "ines_larkspur", to: "pier_four" }, begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "larkspur_house" }] }],
      })];
    }));
    const npc = g.world.areas[g.area.id]!.spawns.find((x) => x.kind === "npc" && x.ref === "ines_larkspur")!;
    const mine = rideAt(g, "hatchback", npc.x + 10, npc.y, 0);
    g.inject({ quests: { t: 0 }, godMode: true });
    run(g, 1);
    const start = { x: mine.x, y: mine.y };
    const van = live(g).find((e) => e.kind === "vehicle" && e.ref === "courier_van")!;
    expect(van).toBeTruthy();
    // Within the start distance it sets off, nose first along its route.
    run(g, 1);
    const c = van.ai.c as { m: string; pts: { x: number; y: number }[] };
    expect(c.m).toBe("route");
    const lead = c.pts.find((q) => Math.hypot(q.x - van.x, q.y - van.y) > 2)!;
    expect(Math.cos(Math.atan2(lead.y - van.y, lead.x - van.x) - van.dir)).toBeGreaterThan(0.5);
    // Close in front of it (meeting it head on): no notice.
    const keep = (k: number, ticks: number) => {
      for (let i = 0; i < ticks && g.state.mode === "playing"; i++) {
        mine.x = van.x + Math.cos(van.dir) * k;
        mine.y = van.y + Math.sin(van.dir) * k;
        mine.vx = van.vx;
        mine.vy = van.vy;
        run(g, 1);
      }
    };
    keep(5, 30);
    expect(story(g).tail!.notice).toBe(0);
    // As close behind it: the notice fills, then it spots the player.
    keep(-5, Math.ceil(STORY.noticeFill * 60) + 30);
    expect(g.state.open!.failed?.why).toBe("Ines Larkspur spotted you.");
    g.step(input({ ui: { type: "retry" } }));
    run(g, 2);
    expect(g.state.mode).toBe("playing");
    expect(Math.hypot(mine.x - start.x, mine.y - start.y)).toBeLessThan(1.5);
    expect(Math.hypot(g.player.x - mine.x, g.player.y - mine.y)).toBeLessThan(0.5);
  });

  it("survives a save and load mid-tail and replays to the same state", () => {
    const g = game(tailSpec());
    const ines = startTail(g);
    follow(g, ines, 10, 60 * 5);
    const saved = g.save();
    const h = game(tailSpec());
    h.load(saved);
    const ih = live(h).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    follow(g, ines, 10, 600);
    follow(h, ih, 10, 600);
    expect(stateHash(h)).toBe(stateHash(g));
    expect(story(h).tail).toEqual(story(g).tail);
  });
});

/* -------------------------------------------------------- determinism */

describe("replay and games without the story", () => {
  it("an input stream replays to the same state with calls, acts and sneaking", () => {
    const frames = (i: number) => ({ moveX: Math.sin(i / 40), moveY: Math.cos(i / 55), aimX: 0, aimY: 0, buttons: i % 300 < 150 ? Button.Sneak : 0 });
    const play = () => {
      const g = game(storySpec((s) => s.rules.push(rule({ id: "r", on: "timer", n: 3, do: [call("rook_tamsin", "Still there, kid?")] }))));
      g.inject({ abilities: ["sneak"] });
      for (let i = 0; i < 1500; i++) {
        g.step({ ...frames(i) });
        g.drainEvents();
      }
      return stateHash(g);
    };
    expect(play()).toBe(play());
  });

  it("a game without open.story, calls or sneak gets no story fields, events or data", () => {
    const g = game(openSpec(CITY, false, plain));
    const out = run(g, 600, { moveX: 1, buttons: Button.Sneak });
    expect(out.some((e) => e.t === "act" || e.t === "call" || e.t === "stealth")).toBe(false);
    const o = g.state.open!;
    expect(o.act).toBeUndefined();
    expect(o.call).toBeUndefined();
    expect(o.stealth).toBeUndefined();
    expect(g.player.flags & Flag.Sneaking).toBe(0);
    // The sneak button without the ability changes nothing.
    const a = game(openSpec(CITY, false, plain));
    const b = game(openSpec(CITY, false, plain));
    run(a, 300, { moveX: 1 });
    run(b, 300, { moveX: 1, buttons: Button.Sneak });
    expect(a.player.x).toBe(b.player.x);
    expect(a.player.y).toBe(b.player.y);
  });
});

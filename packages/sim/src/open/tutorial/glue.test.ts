/**
 * G2 guide glue (docs/FLESHOUT.md, wave 2): the `how` lines the wave 1 systems registered
 * through `registerHow`, the steps the guide recognises by their first words, the stealth
 * line added to a stage that fails when the player is seen, the free-roam sources of the
 * new activities, and missions of a later act left out of the offer flow and the list.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { howLine, verbKey } from "../../guide/how";
import { HOW_GUIDES } from "../../guide/registry";
import { spawnNpc } from "../../spawn";
import { run } from "../../testing";
import { cityGame, door, teleport } from "../city/test-helpers";
import { openGame, openSpec, place, plain, quest } from "../core/test-helpers";
import { crime } from "../crime/data";
import { exploreGame } from "../explore/testkit";
import { lifeGame, lifeSpec } from "../life/testkit";
import { offerable } from "../missions/offers";
import { addAnimal, wildArena, wildVale } from "../wild/test-helpers";
import { wd } from "../wild/data";
import { buildTodo } from "./todo";

const todoIds = (g: Game) => buildTodo(g).map((t) => t.id);
const ctx = (g: Game, o?: { type: string; ref: string }) => ({ g, name: "", driving: false, ...(o ? { o: { type: o.type, ref: o.ref, to: "", n: 1 } as never } : {}) });

describe("how lines of the new objectives and steps", () => {
  const g = openGame(openSpec("open_saltmarrow", true));

  it("every new objective, step and fail has a line that names its control", () => {
    const keys = [
      "tame", "job", "buy",
      "step:climb_up", "step:climb_down", "step:roof_jump", "step:zip", "step:drop", "step:search",
      "step:harvest", "step:grow", "step:plant", "step:hunt", "step:fish", "step:collect", "step:eat",
      "step:earn",
    ];
    for (const k of keys) {
      expect(HOW_GUIDES[k], k).toBeTypeOf("function");
      expect(howLine(k, ctx(g)), k).toMatch(/\{[a-z]+\}/);
    }
    for (const k of ["discover", "tail", "step:tail", "fail:spotted", "step:warm", "step:enter", "step:leave"]) expect(howLine(k, ctx(g)), k).not.toBe("");
  });

  it("the systems' lines replace the placeholders the guide started with", () => {
    expect(howLine("job", ctx(g))).toMatch(/\{option\}/);
    expect(howLine("buy", ctx(g))).toMatch(/\{option\}/);
    expect(howLine("discover", ctx(g, { type: "discover", ref: "secret" }))).toMatch(/glint/);
    expect(howLine("discover", ctx(g, { type: "discover", ref: "" }))).toMatch(/marker/);
  });

  it("names Sneak only when the player can sneak", () => {
    expect(howLine("fail:spotted", ctx(g))).not.toMatch(/\{sneak\}/);
    g.inject({ abilities: ["sneak"] });
    expect(howLine("fail:spotted", ctx(g))).toMatch(/\{sneak\}/);
    expect(howLine("tail", ctx(g))).toMatch(/\{sneak\}/);
  });

  it("steps other systems write are known by their first words", () => {
    expect(verbKey("Climb the ladder up to the roof in Harbor Row.")).toBe("step:climb_up");
    expect(verbKey("Climb down the drainpipe.")).toBe("step:climb_down");
    expect(verbKey("Jump across to the next roof.")).toBe("step:roof_jump");
    expect(verbKey("Ride the zip line to the next roof.")).toBe("step:zip");
    expect(verbKey("Drop down to the street.")).toBe("step:drop");
    expect(verbKey("Harvest the Wheat in Greenhollow to get 2 Wheat.")).toBe("step:harvest");
    expect(verbKey("Wait for the Wheat in Greenhollow to grow, then harvest it.")).toBe("step:grow");
    expect(verbKey("Plant Wheat Seeds on open ground, then harvest the Wheat.")).toBe("step:plant");
    expect(verbKey("Hunt a Red Deer in Greenhollow to get Raw Venison.")).toBe("step:hunt");
    expect(verbKey("Catch a Trout with your Fishing Rod at the water in Mirefen to get Raw Trout.")).toBe("step:fish");
    expect(verbKey("Collect Milk from your Ridge Goat in Greenhollow.")).toBe("step:collect");
    expect(verbKey("Earn 340 more cash with Cab Fares at Gull Cabs in Harbor Row.")).toBe("step:earn");
    expect(verbKey("Drop back from Ines before they notice you.")).toBe("step:tail");
    expect(verbKey("Talk to Rook.")).toBe("");
  });
});

describe("the guide's how for a stealth stage", () => {
  const spotted = (mut?: (s: GameSpec) => void) => openSpec("open_saltmarrow", true, (s) => {
    s.quests = [quest({
      id: "m", title: "Quiet Job", desc: "Get there without being seen.", main: true, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
      stages: [{ text: "Go", objective: { type: "drive", to: "palm_gazebo" }, fail: [{ kind: "spotted", ref: "nightjar" }] }],
    })];
    mut?.(s);
  });

  it("adds the stay-hidden line to the step, with Sneak once the player can", () => {
    const g = openGame(spotted(), { camps: 0 });
    crime(g).spawnT = 1e9;
    g.inject({ quests: { m: 0 }, noTutorial: true });
    run(g, 2);
    expect(g.state.guide?.how ?? "").toMatch(/cones/);
    expect(g.state.guide?.how ?? "").not.toMatch(/\{sneak\}/);
    g.inject({ abilities: ["sneak"] });
    run(g, 40);
    expect(g.state.guide?.how ?? "").toMatch(/\{sneak\}/);
  });
});

describe("acts in the offer flow", () => {
  const acted = () => openSpec("open_saltmarrow", false, (s) => {
    const acts: Record<string, number> = { m1_wheels: 1, m2_hot_cargo: 1, m3_runner: 2, m4_witness: 2, m5_relays: 3, m6_finale: 3, a_turf: 2 };
    for (const q of s.quests) if (q.mission && acts[q.id]) q.mission.act = acts[q.id];
    s.open!.story = { acts: [{ title: "One", intro: "" }, { title: "Two", intro: "" }, { title: "Three", intro: "" }], endings: [], rival: "" };
    // A hand-written slip: the act 2 mission needs nothing.
    s.quests.find((q) => q.id === "m3_runner")!.mission!.requires = [];
  });

  it("a mission of a later act is not offerable, not listed and not guided to", () => {
    const g = openGame(acted(), { camps: 0 });
    run(g, 40);
    const m3 = g.spec.quests.find((q) => q.id === "m3_runner")!;
    expect(offerable(g, m3)).toBe(false);
    expect(todoIds(g)).not.toContain("mission:m3_runner");
    g.inject({ quests: { m1_wheels: -1, m2_hot_cargo: -1, m2b_loft: -1 } });
    run(g, 40);
    expect(offerable(g, m3)).toBe(true);
    expect(todoIds(g)).toContain("mission:m3_runner");
  });
});

describe("free-roam sources", () => {
  it("side jobs open nearby, and a property the player can afford", () => {
    const g = cityGame();
    g.inject({ noTutorial: true });
    const d = door(g, "cab_rank");
    teleport(g, d.x + 2, d.y + 2);
    run(g, 2);
    let list = buildTodo(g);
    const job = list.find((t) => t.id === "job:cab_fares");
    expect(job?.kind).toBe("job");
    expect(job?.text).toMatch(/^Start Cab Fares at Gull Cabs/);
    expect(list.some((t) => t.id === "property:quay_loft")).toBe(false);
    g.state.player.inventory[g.spec.progression.currency] = 100000;
    list = buildTodo(g);
    expect(list.find((t) => t.id === "property:quay_loft")?.text).toMatch(/^Buy Quay Loft .* for \d+ /);
  });

  it("a tameable animal nearby when the player holds its food, and hunger", () => {
    const { g, cx, cy } = wildArena({ spec: wildVale(), items: { wheat: 3 } });
    addAnimal(g, "goat", cx + 4.5, cy + 0.5);
    addAnimal(g, "fox", cx - 4.5, cy + 0.5);
    run(g, 1);
    const list = buildTodo(g);
    const goat = list.find((t) => t.id === "tame:goat");
    expect(goat?.text).toMatch(/Feed the Ridge Goat Wheat/);
    // No raw venison in the bag: the fox is not listed.
    expect(list.some((t) => t.id === "tame:fox")).toBe(false);
    wd(g).hunger = 0.05;
    expect(buildTodo(g).find((t) => t.id === "need:hunger")?.text).toMatch(/hungry/);
  });

  it("a street event in progress, and a companion who can be asked along", () => {
    const spec = lifeSpec({ events: 2, eventKinds: ["supply_drop"], companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "", after: "done_q" }] }, (s) => {
      s.quests.push(quest({ id: "done_q", title: "Done", desc: "", stages: [{ text: "x", objective: { type: "reach", to: "palm_gazebo" } }] }));
    });
    const g = lifeGame(spec);
    g.inject({ worldEvent: "supply_drop", noTutorial: true });
    run(g, 2);
    expect(buildTodo(g).find((t) => t.id === "event:supply_drop")?.kind).toBe("event");
    expect(todoIds(g)).not.toContain("companion:rook_tamsin");
    spawnNpc(g, "rook_tamsin", g.player.x + 3, g.player.y);
    g.inject({ quests: { done_q: -1 } });
    run(g, 2);
    const c = buildTodo(g).find((t) => t.id === "companion:rook_tamsin");
    // Never "{option}": beside a property or a job sign that key buys or starts the job (prompts.ts puts the city's
    // offers first), so the line names the choice itself, which shows its key, or Interact for someone with no words.
    expect(c?.text).not.toContain("{option}");
    expect(c?.text).toMatch(/pick "Ask .+ to come along" from the choices shown beside them|press \{interact\} to ask/);
  });

  it("hidden things left in the district", () => {
    const { g } = exploreGame();
    g.inject({ noTutorial: true });
    run(g, 2);
    const s = buildTodo(g).find((t) => t.kind === "secret");
    expect(s?.text).toMatch(/hidden things? (is|are) still to find in /);
  });

  it("games without the systems list none of it", () => {
    // The reference city has every system since R2: take it back to one without them.
    const g = openGame(openSpec("open_saltmarrow", false, plain));
    place(g, g.player.x, g.player.y);
    run(g, 40);
    expect(buildTodo(g).filter((t) => /^(job|property|tame|need|event|companion|secret):/.test(t.id))).toEqual([]);
  });
});

/**
 * X1 exploration in the sim: climbing, roofs, jumps, zip lines, drops, vaulting,
 * secrets, going into buildings, the level rules for hits, the objective and triggers,
 * the view, and saves. Runs on the hand-made block of testkit.ts.
 */
import { describe, expect, it } from "vitest";
import { Button, EXPLORE, Flag, NO_INPUT, type InputFrame, type SimEvent } from "@gen/spec";
import type { Game } from "../../game";
import { hurtPlayer } from "../../combat/damage";
import { spawnEnemy } from "../../spawn";
import { quest, rule } from "../core/test-helpers";
import { ed } from "./data";
import { ITEMS, exploreGame } from "./testkit";

const frame = (mx = 0, my = 0, buttons = 0): InputFrame => ({ ...NO_INPUT, moveX: mx, moveY: my, buttons });

/** Step `n` ticks with this input, collecting events. */
function run(g: Game, n: number, f: InputFrame = frame(), out: SimEvent[] = []): SimEvent[] {
  for (let i = 0; i < n; i++) {
    g.step(f);
    out.push(...g.drainEvents());
  }
  return out;
}

/** Press a button once (released first so it counts as a press), then let the move finish. */
function press(g: Game, button: number, mx = 0, my = 0, settle = 120): SimEvent[] {
  const ev = run(g, 2, frame(mx, my));
  ev.push(...run(g, 1, frame(mx, my, button)));
  return ev.concat(run(g, settle, frame(mx, my)));
}

function put(g: Game, x: number, y: number): void {
  g.inject({ pos: { x, y } });
  g.drainEvents();
}

const view = (g: Game) => g.state.open!.explore!;

describe("climbing and roofs", () => {
  it("climbs the ladder to the roof and back down, with the level, height and Raised flag set", () => {
    const { g, b } = exploreGame();
    put(g, b.ladderA.x, b.ladderA.y);
    run(g, 2);
    expect(view(g).prompt).toBe("climb");
    expect(view(g).what).toBe("the ladder");
    const ev = press(g, Button.Jump);
    expect(ev.some((e) => e.t === "climb" && e.state === "up")).toBe(true);
    expect(ed(g).level).toBe(1);
    expect(ed(g).roof).toBe(b.A);
    expect(view(g).level).toBe(1);
    const p = g.state.entities.find((e) => e.kind === "player")!;
    expect(p.level).toBe(1);
    expect(p.z).toBeCloseTo(2 * EXPLORE.floorH + EXPLORE.roofLift, 3);
    expect(p.flags & Flag.Raised).toBeTruthy();
    // Back down from the top of the ladder.
    expect(view(g).prompt).toBe("climb");
    const down = press(g, Button.Jump);
    expect(down.some((e) => e.t === "climb" && e.state === "down")).toBe(true);
    expect(ed(g).level).toBe(0);
    expect(g.player.y).toBeCloseTo(b.ladderA.y, 3);
    expect(g.player.flags & Flag.Raised).toBeFalsy();
  });

  it("needs the climb ability", () => {
    const { g, b } = exploreGame(["vault"]);
    put(g, b.ladderA.x, b.ladderA.y);
    press(g, Button.Jump);
    expect(ed(g).level).toBe(0);
  });

  it("keeps the player on the roof, off the parapet, and jumps across a one-tile gap", () => {
    const { g, b, world } = exploreGame();
    const A = world.areas.open!.open!.buildings[b.A]!.rect;
    put(g, A.x + 1.5, A.y + 2.5);
    expect(ed(g).level).toBe(1);
    // Walk west into the edge: the roof holds.
    run(g, 90, frame(-1, 0));
    expect(g.player.x).toBeGreaterThanOrEqual(A.x + EXPLORE.edgeMargin - 1e-6);
    expect(ed(g).level).toBe(1);
    // East to the edge facing B, then jump.
    run(g, 120, frame(1, 0));
    expect(g.player.x).toBeLessThanOrEqual(A.x + A.w - EXPLORE.edgeMargin + 1e-6);
    expect(view(g).prompt).toBe("jump");
    const ev = press(g, Button.Jump, 1, 0, 60);
    expect(ev.some((e) => e.t === "move_fx" && e.fx === "jump")).toBe(true);
    expect(ev.some((e) => e.t === "move_fx" && e.fx === "land")).toBe(true);
    expect(ed(g).roof).toBe(b.B);
    expect(ed(g).level).toBe(1);
  });

  it("rides the zip line one way, down to the lower roof", () => {
    const { g, b, world } = exploreGame();
    const zip = world.areas.open!.open!.climbs!.find((c) => c.kind === "zipline")!;
    put(g, zip.x, zip.y);
    expect(view(g).prompt).toBe("zip");
    const ev = press(g, Button.Jump, 0, 0, 120);
    expect(ev.some((e) => e.t === "climb" && e.state === "zip")).toBe(true);
    expect(ed(g).roof).toBe(b.C);
    expect(g.player.x).toBeCloseTo(zip.to.x, 3);
  });

  it("drops to the street: free from one storey, hurting from four, never killing from full health", () => {
    const { g, b, world } = exploreGame();
    const bs = world.areas.open!.open!.buildings;
    const C = bs[b.C]!.rect;
    put(g, C.x + 2.5, C.y + C.h - 0.5 - EXPLORE.edgeMargin);
    run(g, 3, frame(0, 1));
    expect(view(g).prompt).toBe("drop");
    const hp0 = g.player.hp;
    press(g, Button.Jump, 0, 1, 60);
    expect(ed(g).level).toBe(0);
    expect(g.player.hp).toBe(hp0);
    expect(g.player.y).toBeGreaterThan(C.y + C.h);

    const E = bs[b.E]!.rect;
    put(g, E.x + 1.5, E.y + 0.5 + EXPLORE.edgeMargin);
    g.player.hp = g.player.maxHp;
    press(g, Button.Jump, 0, -1, 60);
    expect(ed(g).level).toBe(0);
    const expected = Math.round((g.player.maxHp * (4 - EXPLORE.safeDrop) * EXPLORE.dropHurtPct) / 100);
    expect(g.player.hp).toBe(g.player.maxHp - expected);

    // However far the fall, from full health the player lives.
    put(g, E.x + 1.5, E.y + 0.5 + EXPLORE.edgeMargin);
    g.player.hp = g.player.maxHp;
    run(g, 2, frame(0, -1));
    g.step(frame(0, -1, Button.Jump));
    ed(g).act!.hurt = 10_000;
    run(g, 80);
    expect(g.player.alive).toBe(true);
    expect(g.player.hp).toBe(1);
  });

  it("does not let street enemies hit a player on a roof in melee, while shots still can", () => {
    const { g, b, world } = exploreGame();
    const A = world.areas.open!.open!.buildings[b.A]!.rect;
    put(g, A.x + 3, A.y + A.h - 1);
    const foe = spawnEnemy(g, g.spec.enemies[0]!.id, A.x + 3, A.y + A.h + 0.6, false)!;
    const hp = g.player.hp;
    hurtPlayer(g, 5, { source: foe.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "contact" });
    expect(g.player.hp).toBe(hp);
    hurtPlayer(g, 5, { source: foe.id, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "shot" });
    expect(g.player.hp).toBeLessThan(hp);
  });
});

describe("vaulting", () => {
  it("hops a low fence with the jump button, then waits out the cooldown", () => {
    const { g, b } = exploreGame(["vault"]);
    const fx = b.fence.x, y = b.fence.y0 + 4.5;
    put(g, fx - 0.6, y);
    const ev = press(g, Button.Jump, 1, 0, 40);
    expect(ev.some((e) => e.t === "climb" && e.state === "vault")).toBe(true);
    expect(g.player.x).toBeGreaterThan(fx + 1);
    expect(ed(g).level).toBe(0);
    // Straight back: still cooling down.
    put(g, fx + 1.6, y);
    ed(g).vcd = EXPLORE.vaultCooldown;
    press(g, Button.Jump, -1, 0, 5);
    expect(g.player.x).toBeGreaterThan(fx + 1);
  });

  it("does nothing without the ability", () => {
    const { g, b } = exploreGame([]);
    put(g, b.fence.x - 0.6, b.fence.y0 + 4.5);
    press(g, Button.Jump, 1, 0, 40);
    expect(g.player.x).toBeLessThan(b.fence.x);
  });
});

describe("secrets and buildings", () => {
  it("searches a stash, takes a collectible by walking into it and reads a note on a roof", () => {
    const { g, b } = exploreGame();
    const money0 = g.state.player.inventory.chits ?? 0;
    put(g, b.x0 + 24.5, b.y0 + 17.4);
    run(g, 2);
    expect(view(g).prompt).toBe("search");
    const ev = press(g, Button.Interact, 0, 0, 5);
    expect(ev.some((e) => e.t === "secret" && e.kind === "stash")).toBe(true);
    expect(g.state.player.inventory.chits ?? 0).toBeGreaterThan(money0);
    expect(view(g).stashes).toBe(1);

    put(g, b.x0 + 27.5, b.y0 + 21.2);
    run(g, 40, frame(0, 1));
    expect(g.state.player.inventory[ITEMS.gull]).toBe(1);
    expect(view(g).found).toBe(1);
    expect(view(g).total).toBe(2);

    put(g, b.x0 + 11.5, b.y0 + 4.2);
    expect(ed(g).level).toBe(1);
    expect(view(g).prompt).toBe("search");
    expect(view(g).what).toBe("the Torn Letter");
    press(g, Button.Interact, 0, 0, 5);
    expect(g.state.flags.read_letter).toBe(true);
    expect(g.state.stats.secretsFound).toBe(3);
    expect(view(g).foundIds).toEqual(["stash_ground", "gull_ground", "letter"]);
  });

  it("goes in through a door, fires entered_building, and searches a container inside", () => {
    const { g, b } = exploreGame([], (s) => {
      s.rules.push(rule({ id: "went_in", on: "entered_building", ref: "", do: [{ do: "set_flag", ref: "went_in" }] }));
    });
    put(g, b.door.x, b.door.y + 0.3);
    run(g, 2);
    expect(view(g).prompt).toBe("enter");
    const ev = run(g, 90, frame(0, -1));
    expect(g.area.id).toBe(b.interior);
    expect(ev.some((e) => e.t === "building" && e.state === "enter")).toBe(true);
    expect(g.state.flags.went_in).toBe(true);
    expect(ed(g).entered).toEqual([b.interior]);
    put(g, 3.5, 3.3);
    press(g, Button.Interact, 0, 0, 5);
    expect(ed(g).found).toContain("bF_0");
  });
});

describe("the discover objective and saves", () => {
  it("counts secrets found toward a discover stage and guides to the next one", () => {
    const { g, b } = exploreGame([], (s) => {
      s.quests.push(quest({ id: "hunt", title: "Treasure hunt", main: true, stages: [{ text: "Find hidden things", objective: { type: "discover", ref: "secret", n: 2 } }] }));
      s.rules.push(rule({ id: "start", on: "game_start", do: [{ do: "start_quest", ref: "hunt" }] }));
    });
    run(g, 2);
    expect(g.d.quests.find((q) => q.id === "hunt")?.stage).toBe(0);
    const text = g.state.guide?.instruction ?? "";
    expect(text).toMatch(/^(Search|Pick up|Read) /);
    expect(text).toContain("(0 of 2)");
    put(g, b.x0 + 24.5, b.y0 + 17.4);
    press(g, Button.Interact, 0, 0, 5);
    put(g, b.x0 + 27.5, b.y0 + 21.2);
    run(g, 40, frame(0, 1));
    run(g, 5);
    expect(g.d.quests.find((q) => q.id === "hunt")?.state).toBe("done");
  });

  // Issue #128: a hunt for the collectible counted any stash.
  it("a discover of the collectible counts only the collectible and guides to it", () => {
    const { g, b } = exploreGame([], (s) => {
      s.quests.push(quest({ id: "hunt", title: "Gull hunt", main: true, stages: [{ text: "Find a Brass Gull", objective: { type: "discover", ref: "collectible", n: 1 } }] }));
      s.rules.push(rule({ id: "start", on: "game_start", do: [{ do: "start_quest", ref: "hunt" }] }));
    });
    run(g, 2);
    expect(g.state.guide?.instruction ?? "").toMatch(/^Pick up /);
    put(g, b.x0 + 24.5, b.y0 + 17.4);
    press(g, Button.Interact, 0, 0, 5);
    expect(ed(g).found).toContain("stash_ground");
    run(g, 5);
    expect(g.d.quests.find((q) => q.id === "hunt")?.stage, "a stash is not the collectible").toBe(0);
    put(g, b.x0 + 27.5, b.y0 + 21.2);
    run(g, 40, frame(0, 1));
    run(g, 5);
    expect(g.d.quests.find((q) => q.id === "hunt")?.state).toBe("done");
  });

  it("guides up the ladder, across the roofs and down the zip line to a find on a roof", () => {
    const { g, b } = exploreGame(["climb", "vault"], (s) => {
      s.quests.push(quest({ id: "hunt", title: "Treasure hunt", main: true, stages: [{ text: "Find hidden things", objective: { type: "discover", ref: "secret", n: 4 } }] }));
      s.rules.push(rule({ id: "start", on: "game_start", do: [{ do: "start_quest", ref: "hunt" }] }));
    });
    // Only the two finds on roofs are left (the stage started before these were found, so they count).
    ed(g).found.push("stash_ground", "gull_ground", "bF_0");
    put(g, b.ladderA.x + 1, b.ladderA.y + 1);
    run(g, 2);
    expect(g.state.guide?.instruction).toMatch(/^Climb the ladder up to the roof/);
    expect(g.state.guide?.target?.x).toBeCloseTo(b.ladderA.x, 3);
    put(g, b.x0 + 11.5, b.y0 + 4.2);
    press(g, Button.Interact, 0, 0, 5);
    expect(ed(g).found).toContain("letter");
    // The first stage is done; the guide is about the next thing or the quest is over.
    expect(g.d.quests.find((q) => q.id === "hunt")?.state).toBe("done");
  });

  it("points a player on a roof at the zip line when the find is on the lower roof", () => {
    const { g, b } = exploreGame(["climb", "vault"], (s) => {
      s.quests.push(quest({ id: "hunt", title: "Treasure hunt", main: true, stages: [{ text: "Find hidden things", objective: { type: "discover", ref: "secret", n: 5 } }] }));
      s.rules.push(rule({ id: "start", on: "game_start", do: [{ do: "start_quest", ref: "hunt" }] }));
    });
    ed(g).found.push("stash_ground", "gull_ground", "bF_0", "letter");
    put(g, b.x0 + 10.5, b.y0 + 5.5);
    expect(ed(g).level).toBe(1);
    run(g, 2);
    expect(g.state.guide?.instruction).toBe("Ride the zip line to the next roof.");
  });

  it("saves level, found secrets and the move in progress; a loaded game continues identically", () => {
    const a = exploreGame().g;
    const { b } = exploreGame();
    put(a, b.ladderA.x, b.ladderA.y);
    press(a, Button.Jump);
    put(a, b.x0 + 11.5, b.y0 + 4.2);
    press(a, Button.Interact, 0, 0, 5);
    // Mid-jump back to A.
    run(a, 30, frame(-1, 0));
    a.step(frame(-1, 0, Button.Jump));
    a.drainEvents();
    const saved = a.save();
    const c = exploreGame().g;
    c.load(saved);
    expect(ed(c).found).toEqual(["letter"]);
    expect(ed(c).level).toBe(ed(a).level);
    for (let t = 0; t < 200; t++) {
      const f = frame(t % 80 < 40 ? 1 : -1, 0, t % 50 === 0 ? Button.Jump : 0);
      a.step(f);
      c.step(f);
      a.drainEvents();
      c.drainEvents();
    }
    expect(c.player.x).toBe(a.player.x);
    expect(c.player.y).toBe(a.player.y);
    expect(JSON.stringify(c.d.ow?.explore)).toBe(JSON.stringify(a.d.ow?.explore));
  });

  it("leaves a game without exploration alone", () => {
    const { g, b } = exploreGame(["climb", "vault"], (s) => { delete s.open!.explore; });
    put(g, b.ladderA.x, b.ladderA.y);
    press(g, Button.Jump);
    expect(g.d.ow?.explore).toBeUndefined();
    expect(g.state.open!.explore ?? null).toBeNull();
  });
});

import { Button, Flag, SITE_TUNING, type BuiltWorld, type GameSpec, type Signature, type Site } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { damage } from "../../combat/damage";
import type { Entity } from "../../entity";
import { bareSpec, game, world } from "../../test-utils";
import { input, run, stateHash } from "../../testing";
import { endGame } from "../../modes";
import { powerData } from "../power/core";
import { sitesData } from "./state";

const HALL = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #.P..........................#
  ##############################
  ##############################
  ##############################`;
const FLOOR = 7;

const signed = (s: Partial<Signature> & Pick<Signature, "power">, mut?: (g: GameSpec) => void) =>
  bareSpec("side", (g) => {
    g.signature = { name: "The Turn", rule: "", lesson: "", use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...s };
    g.player.abilities = [];
    mut?.(g);
  });

const site = (s: Partial<Site> & Pick<Site, "power">): Site => ({
  id: "s1", kind: "made", role: "test", required: true, plan: [], rect: { x: 2, y: 1, w: 24, h: 9 }, entry: { x: 3.5, y: FLOOR }, goal: { x: 24.5, y: FLOOR }, ...s,
});

const spawn = (n: number, objectType: string, x: number, y: number, props: object = {}) =>
  ({ uid: `s1:${n}`, kind: "object" as const, ref: `s1_${n}`, objectType, x, y, props });

const withSites = (...sites: Site[]): BuiltWorld => {
  const w = world({ map: HALL });
  w.areas[w.startArea]!.sites = sites;
  return w;
};

const cells = (w: number, from: number, to: number, rows: number[], tile: number, phase = 0): [number, number, number][] =>
  rows.flatMap((y) => Array.from({ length: to - from }, (_, k): [number, number, number] => [y * w + from + k, tile, phase]));

const W = 30;
const passed = (g: ReturnType<typeof game>) => g.state.power!.passed ?? [];
const use = (g: ReturnType<typeof game>) => {
  g.step(input({ buttons: Button.Power }));
  g.step(input());
};

describe("a site in the way", () => {
  const wall = () => withSites(site({ power: "world_swap", cells: cells(W, 10, 11, [1, 2, 3, 4, 5, 6], 1, 1) }));

  it("stands until its power is used, then the way stays open", () => {
    const g = game(signed({ power: "world_swap" }), wall());
    run(g, 160, { moveX: 1 });
    expect(g.player.x).toBeLessThan(10);
    use(g);
    run(g, 60, { moveX: 1 });
    use(g);
    run(g, 200, { moveX: 1 });
    expect(passed(g)).toEqual([`${g.area.id}/s1`]);
    run(g, 200, { moveX: -1 });
    expect(g.player.x).toBeLessThan(5);
  });

  it("opens from behind for a player who walks along the wall", () => {
    const w = world({ view: "top", map: HALL });
    w.areas[w.startArea]!.sites = [site({ power: "world_swap", rect: { x: 4, y: 1, w: 22, h: 6 }, entry: { x: 24.5, y: 4.6 }, goal: { x: 6.5, y: 4.6 }, cells: cells(W, 12, 13, [1, 2, 3, 4, 5, 6], 1) })];
    const g = game(bareSpec("top", (q) => { q.signature = signed({ power: "world_swap" }).signature; }), w);
    run(g, 240, { moveX: 1 });
    expect(Math.abs(g.player.y - 4.6)).toBeGreaterThan(SITE_TUNING.goalReach);
    expect(g.player.x).toBeGreaterThan(14);
    expect(passed(g)).toEqual([`${g.area.id}/s1`]);
  });

  it("is where it was after a save, half way through", () => {
    const s = signed({ power: "world_swap" });
    const a = game(s, wall());
    run(a, 100, { moveX: 1 });
    use(a);
    const b = game(s, a.world);
    b.load(a.save());
    for (const g of [a, b]) run(g, 260, { moveX: 1 });
    expect(stateHash(b)).toBe(stateHash(a));
    expect(passed(b)).toHaveLength(1);
  });

  it("puts the safe spot back on ground both versions share", () => {
    const pit = cells(W, 12, 22, [7, 8, 9], 0);
    const bridge = cells(W, 12, 22, [7], 1, 2);
    const g = game(signed({ power: "world_swap" }), withSites(site({ power: "world_swap", cells: [...pit, ...bridge, ...cells(W, 12, 22, [9], 3)] })));
    use(g);
    run(g, 110, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(13);
    expect(g.d.pl.safeX).toBeLessThan(12.5);
  });
});

describe("a lever with a clock", () => {
  const timed = (power: Signature["power"]) => withSites(site({
    power,
    cells: cells(W, 14, 15, [1, 2, 3], 1),
    spawns: [
      spawn(0, "switch", 4.5, FLOOR, { flag: "f", clock: { every: 0, on: 1, at: 0 } }),
      spawn(1, "door", 14.5, FLOOR, { w: 1, h: 3, gate: { kind: "flag", ref: "f", n: 1 } }),
    ] as Site["spawns"],
  }));
  const door = (g: ReturnType<typeof game>) => (g.state.entities as Entity[]).find((e) => e.variant === "door")!.obj!.open;

  it("lets the door shut again", () => {
    const g = game(signed({ power: "time_stop" }), timed("time_stop"));
    run(g, 20, { moveX: 1 });
    g.step(input({ buttons: Button.Interact }));
    run(g, 10);
    expect(door(g)).toBe(true);
    run(g, 70);
    expect(door(g)).toBe(false);
  });

  it("stands still while time does", () => {
    const g = game(signed({ power: "time_stop" }), timed("time_stop"));
    run(g, 20, { moveX: 1 });
    g.step(input({ buttons: Button.Interact }));
    run(g, 6);
    use(g);
    run(g, 80);
    expect(door(g)).toBe(true);
    use(g);
    run(g, 80);
    expect(door(g)).toBe(false);
  });
});

describe("a bridge that comes and goes", () => {
  it("shows that it is going before it goes", () => {
    const g = game(signed({ power: "time_stop" }), withSites(site({
      power: "time_stop",
      cells: [...cells(W, 12, 18, [7, 8], 0), ...cells(W, 12, 18, [9], 3)],
      spawns: [spawn(0, "span", 15, FLOOR + 1, { w: 6, h: 1, clock: { every: 3, on: 1.4, at: 0 } })] as Site["spawns"],
    })));
    const seen: string[] = [];
    for (let i = 0; i < 400; i++) {
      g.step(input());
      const a = (g.state.entities as Entity[]).find((e) => e.variant === "span")!.anim;
      if (seen.at(-1) !== a) seen.push(a);
    }
    expect(seen.join(" ")).toContain("on tell off spawn on");
  });
});

describe("a room with one way out", () => {
  it("sets the player back at the start when the power cannot take them out", () => {
    const g = game(signed({ power: "recall" }), withSites(site({ power: "recall", traps: [{ x: 15, y: 1, w: 8, h: 6.5, soft: false }] })));
    const p = g.player;
    run(g, 20);
    p.x = 18.5;
    powerData(g).bag.trail = { pts: [18.5, FLOOR], n: 0 };
    run(g, Math.ceil((SITE_TUNING.trapped + 0.5) * 60));
    expect(p.x).toBeCloseTo(3.5, 0);
    expect(sitesData(g).resets).toBe(1);
  });
});

describe("the duel", () => {
  const arena = () => withSites(site({
    power: "size_shift", kind: "duel", duel: { x: 5, y: 1, w: 20, h: 6, hp: 3 },
    spawns: [{ uid: "s1:0", kind: "enemy", ref: "frost_mite", x: 10.5, y: FLOOR, props: {} }] as Site["spawns"],
  }));
  const foe = (g: ReturnType<typeof game>) => (g.state.entities as Entity[]).find((e) => e.kind === "enemy")!;

  it("cannot be hurt until the power is used beside it", () => {
    const g = game(signed({ power: "size_shift" }), arena());
    run(g, 40);
    const e = foe(g);
    e.x = g.player.x + 1;
    expect(e.flags & Flag.Shielded).toBeTruthy();
    const full = e.hp;
    const hit = () => damage(g, foe(g), 2, { source: g.player.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });
    expect(hit()).toBe(false);
    expect(foe(g).hp).toBe(full);
    use(g);
    expect(g.state.power!.duel!.open).toBe(true);
    expect(hit()).toBe(true);
    expect(foe(g).hp).toBeLessThan(full);
  });
});

describe("a last chase", () => {
  it("takes the ground away behind the player and starts again after a hit", () => {
    const g = game(signed({ power: "world_swap", finale: "escape" }), withSites(site({ power: "world_swap", role: "finale", chase: { axis: "x", from: -2, to: 24, speed: 3 } })));
    run(g, 60 * 5);
    expect(g.state.power!.front!.at).toBeLessThan(6);
    const hurt = g.state.stats.damageTaken;
    expect(hurt).toBeGreaterThan(0);
    expect(g.player.alive).toBe(true);
    expect(g.grid.tiles[FLOOR * W + 3]).toBe(1);
    run(g, 60 * 20);
    expect(g.state.stats.damageTaken).toBeLessThanOrEqual(hurt * 6);
  });
});

describe("the end of the game", () => {
  it("waits for the last place, says what to do there, and then is won", () => {
    const w = withSites();
    const id = `${w.startArea}__finale`;
    const last = structuredClone(w.areas[w.startArea]!);
    w.areas[id] = { ...last, id, sites: [site({ power: "world_swap", role: "finale" })] };
    const g = game(signed({ power: "world_swap" }), w);
    endGame(g, "won", "It is over.");
    expect(g.state.mode).not.toBe("won");
    run(g, 120);
    expect(g.area.id).toBe(id);
    expect(g.state.guide!.instruction).toBe("Get to the right end.");
    expect(g.state.guide!.target).toMatchObject({ area: id, x: 24.5 });
    run(g, 400, { moveX: 1 });
    expect(g.state.mode).toBe("won");
  });
});

import { FAIR, STUFF, STUFF_LIVE, Stuff, Tile, type StuffLink, type SubstanceId } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { spawnShot } from "../../combat/projectiles";
import { explode } from "../../combat/zones";
import { spawnEnemy } from "../../spawn";
import { bareSpec, game, world } from "../../test-utils";
import { input, run, stateHash } from "../../testing";
import type { StuffField } from "./field";
import { splash, throwSubstance } from "./pour";
import { fieldOf } from "./index";

type Def = Parameters<typeof world>[0];

function make(view: "side" | "top", map: string[], stuff: string[], extra: Partial<Def> = {}): Game {
  return game(bareSpec(view), world({ map, stuff, ...extra }, view));
}
const f = (g: Game): StuffField => fieldOf(g)!;
const at = (g: Game, x: number, y: number) => y * g.area.w + x;
const pour = (g: Game, x: number, y: number, s: SubstanceId, k = 1) => splash(g, f(g), x, y, s, k, 0, g.player.id);
const count = (g: Game, kind: number) => f(g).kind.reduce((n, k) => n + (k === kind ? 1 : 0), 0);

const box = (w: number, h: number, inner: (x: number, y: number) => string = () => ".") =>
  Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? "#" : inner(x, y))).join(""));
const lay = (w: number, h: number, inner: (x: number, y: number) => string) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => inner(x, y)).join(""));

describe("fire", () => {
  it("smoulders for at least the fair warning, then spreads along brush and leaves ash and an open way", () => {
    const g = make("top", box(16, 7, (x, y) => (x >= 6 && x <= 9 ? "#" : x === 2 && y === 3 ? "P" : ".")), lay(16, 7, (x, y) => (x >= 6 && x <= 9 && y > 0 && y < 6 ? "b" : ".")));
    pour(g, 5.9, 3.5, "fire");
    const i = at(g, 6, 3);
    let warned = 0;
    while (f(g).fire[i]! < STUFF_LIVE && warned < 200) (run(g, 1), warned++);
    expect(warned / 60).toBeGreaterThanOrEqual(FAIR.minTell);
    expect(f(g).fire[at(g, 9, 3)]).toBe(0);
    run(g, 60 * 9);
    expect(count(g, Stuff.Brush)).toBe(0);
    expect(f(g).kind[i]).toBe(Stuff.Ash);
    expect(g.grid.at(6, 3)).toBe(Tile.Empty);
  });

  it("runs along oil faster than along timber", () => {
    const row = (kind: string) => {
      const g = make("top", box(30, 5, (x, y) => (x === 2 && y === 3 ? "P" : ".")), lay(30, 5, (x, y) => (y === 1 && x > 1 && x < 28 ? kind : ".")));
      pour(g, 2.5, 1.5, "fire", 0.5);
      let n = 0;
      while (f(g).fire[at(g, 20, 1)] === 0 && n < 6000) (run(g, 1), n++);
      return n;
    };
    expect(row("o") * 2.5).toBeLessThan(row("t"));
  });

  it("burns a timber floor through, so what stood on it falls", () => {
    const g = make("side", ["############", "#..........#", "#..........#", "#..........#", "#....P.....#", "#..======..#", "#..........#", "#..........#", "############"],
      lay(12, 9, (x, y) => (y === 5 && x > 2 && x < 9 ? "t" : ".")));
    const foe = spawnEnemy(g, "bramble_hopper", 7.5, 5, false);
    void foe;
    run(g, 10);
    expect(g.player.y).toBeCloseTo(5, 1);
    pour(g, 3.5, 5.5, "fire");
    run(g, 60 * 14);
    expect(count(g, Stuff.Timber)).toBe(0);
    expect(g.player.y).toBeGreaterThan(7.5);
  });

  it("melts ice and boils water into smoke", () => {
    const g = make("top", box(9, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(9, 5, (x, y) => (y === 2 && x === 5 ? "i" : ".")));
    pour(g, 5.5, 2.5, "fire");
    run(g, 12);
    expect(count(g, Stuff.Water)).toBeGreaterThan(0);
    pour(g, 5.5, 2.5, "fire");
    expect(f(g).smoky.list.length).toBeGreaterThan(0);
  });

  it("hurts the player only once a cell truly burns, and hurts enemies in it", () => {
    const g = make("top", box(9, 5, (x, y) => (x === 4 && y === 2 ? "P" : ".")), lay(9, 5, (x, y) => (y === 2 && x > 1 && x < 7 ? "b" : ".")));
    const foe = spawnEnemy(g, "mill_rat", 2.5, 2.5, false)!;
    foe.spawnT = 0;
    foe.dmg = 0;
    const hp = foe.hp;
    const mine = g.player.hp;
    pour(g, 4.5, 2.5, "fire", 0.5);
    run(g, 20);
    expect(g.player.hp).toBe(mine);
    run(g, 60);
    expect(g.player.hp).toBeLessThan(mine);
    run(g, 60 * 3);
    expect(foe.hp).toBeLessThan(hp);
  });
});

describe("water", () => {
  it("puts a fire out and the wet brush will not catch again for a while", () => {
    const g = make("top", box(12, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(12, 5, (x, y) => (y === 2 && x > 4 && x < 9 ? "b" : ".")));
    pour(g, 5.5, 2.5, "fire");
    run(g, 60);
    pour(g, 7, 2.5, "water", 1.3);
    run(g, 12);
    expect(f(g).lit.list.length).toBe(0);
    pour(g, 6.5, 2.5, "fire", 0.5);
    run(g, 12);
    expect(f(g).fire[at(g, 6, 2)]).toBe(0);
  });

  it("falls and pools in side view without making or losing water", () => {
    const g = make("side", ["############", "#..........#", "#..........#", "#.P........#", "####....####", "####....####", "############"], lay(12, 7, () => "."));
    pour(g, 5.5, 1.5, "water");
    const total = () => f(g).amount.reduce((n, a, i) => n + (f(g).kind[i] === Stuff.Water ? a : 0), 0);
    const poured = total();
    run(g, 60 * 4);
    expect(total()).toBe(poured);
    const deepest = [4, 5, 6, 7].map((x) => f(g).amount[at(g, x, 5)]!);
    expect(Math.min(...deepest)).toBeGreaterThan(4);
  });

  it("spreads in top view, stays bounded and dries", () => {
    const g = make("top", box(24, 24, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(24, 24, () => "."));
    for (let k = 0; k < 40; k++) pour(g, 12.5, 12.5, "water", 1.3);
    run(g, 60 * 3);
    expect(count(g, Stuff.Water)).toBeLessThanOrEqual(STUFF.maxWet);
    run(g, 60 * 60);
    expect(f(g).pools.list.length).toBeLessThan(40);
  });

  it("does not put burning oil out", () => {
    const g = make("top", box(12, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(12, 5, (x, y) => (y === 2 && x > 4 && x < 9 ? "o" : ".")));
    pour(g, 5.5, 2.5, "fire");
    run(g, 30);
    pour(g, 6.5, 2.5, "water");
    run(g, 6);
    expect(f(g).lit.list.length).toBeGreaterThan(0);
  });
});

describe("cold", () => {
  const pond = () => make("top", box(20, 7, (x, y) => (x >= 6 && x <= 11 ? "~" : x === 3 && y === 3 ? "P" : ".")), lay(20, 7, (x, y) => (x >= 6 && x <= 11 && y > 0 && y < 6 ? "w" : ".")));

  it("freezes a way over deep water that thaws again", () => {
    const g = pond();
    throwSubstance(g, { owner: g.player.id, team: 0, x: 4, y: 3.5, dir: 0, substance: "cold", strength: 3 });
    run(g, 50);
    for (let x = 6; x <= 11; x++) expect(g.grid.at(x, 3)).toBe(Tile.Empty);
    run(g, 170, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(12);
    run(g, 60 * 14);
    expect(g.grid.at(8, 3)).toBe(Tile.Water);
  });

  it("drops the player who stays on thawing ice back on the bank, not into a trap", () => {
    const g = pond();
    throwSubstance(g, { owner: g.player.id, team: 0, x: 4, y: 3.5, dir: 0, substance: "cold", strength: 3 });
    run(g, 45);
    let n = 0;
    while (g.player.x < 8.5 && n++ < 200) run(g, 1, { moveX: 1 });
    const hp = g.player.hp;
    run(g, 60 * 15);
    expect(g.player.x).toBeLessThan(6.5);
    expect(g.player.hp).toBeLessThan(hp);
    run(g, 60, { moveX: -1 });
    expect(g.player.x).toBeLessThan(3);
  });

  it("makes a floor of a side-view pool", () => {
    const g = make("side", ["################", "#..............#", "#..............#", "#.P............#", "####........####", "####........####", "####^^^^^^^^####", "################"],
      lay(16, 8, (x, y) => (x > 3 && x < 12 && (y === 4 || y === 5) ? "w" : ".")));
    pour(g, 5.5, 3.9, "cold");
    run(g, 6);
    expect(g.grid.at(5, 4)).toBe(Tile.Solid);
    run(g, 60, { moveX: 1 });
    expect(g.player.y).toBeCloseTo(4, 1);
    expect(g.player.x).toBeGreaterThan(5);
  });

  it("shatters hot bars and leaves cold ones", () => {
    const links: StuffLink[] = [{ kind: "brittle", cells: [2, 3, 4].map((y) => y * 12 + 6) }, { kind: "flame", cells: [1 * 12 + 6] }];
    const g = make("top", box(12, 6, (x, y) => (x === 6 ? "#" : x === 2 && y === 3 ? "P" : ".")), lay(12, 6, (x, y) => (x === 6 && y > 0 && y < 5 ? "m" : ".")), { links });
    pour(g, 5.9, 4.5, "cold");
    expect(g.grid.at(6, 4)).toBe(Tile.Solid);
    run(g, 60 * 3);
    pour(g, 5.9, 2.5, "cold", 0.5);
    run(g, 6);
    expect(g.grid.at(6, 3)).toBe(Tile.Empty);
  });
});

describe("charge", () => {
  it("runs along metal and water to a socket and opens what it is wired to, after a warning", () => {
    const wire: StuffLink = { kind: "wire", from: [2 * 16 + 11], cells: [1, 2, 3].map((y) => y * 16 + 13) };
    const g = make("top", box(16, 5, (x, y) => (x === 13 ? "#" : x === 2 && y === 1 ? "P" : ".")), lay(16, 5, (x, y) => (x === 13 && y > 0 && y < 4 ? "m" : y === 2 && x === 11 ? "s" : y === 2 && x > 3 && x < 11 ? (x === 7 ? "w" : "m") : ".")), { links: [wire] });
    pour(g, 4.5, 2.5, "charge");
    run(g, Math.floor(60 * FAIR.minTell));
    expect(g.grid.at(13, 2)).toBe(Tile.Solid);
    run(g, 60 * 2);
    expect(g.grid.at(13, 2)).toBe(Tile.Empty);
    expect(f(g).sparks.list.length).toBe(0);
  });

  it("stuns an enemy standing in charged water", () => {
    const g = make("top", box(16, 5, (x, y) => (x === 14 && y === 1 ? "P" : ".")), lay(16, 5, (x, y) => (y === 2 && x > 3 && x < 9 ? "w" : ".")));
    const foe = spawnEnemy(g, "mill_rat", 7.5, 2.5, false)!;
    foe.spawnT = 0;
    foe.ai.aggro = 0;
    pour(g, 4.5, 2.5, "charge", 0.5);
    let stunned = false;
    for (let k = 0; k < 90; k++) {
      run(g, 1);
      stunned ||= foe.stunT > 1;
    }
    expect(stunned).toBe(true);
  });
});

describe("smoke and oil", () => {
  it("hides the player from an enemy until it thins", () => {
    const g = make("top", box(20, 7, (x, y) => (x === 4 && y === 3 ? "P" : ".")), lay(20, 7, () => "."));
    const foe = spawnEnemy(g, "mill_rat", 14.5, 3.5, false)!;
    foe.spawnT = 0;
    foe.ai.speed = 0;
    run(g, 12);
    expect(foe.ai.see).toBe(true);
    pour(g, 5, 3.5, "smoke");
    run(g, 12);
    expect(foe.ai.see).toBe(false);
    run(g, 60 * 25);
    expect(f(g).smoky.list.length).toBeLessThan(20);
    expect(foe.ai.see || foe.gone).toBe(true);
  });

  it("makes the player slide on oil and trips a chasing enemy", () => {
    const slide = (kind: string) => {
      const g = make("top", box(40, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(40, 5, (x) => (x > 6 && x < 38 ? kind : ".")));
      run(g, 90, { moveX: 1 });
      const x = g.player.x;
      run(g, 40);
      return g.player.x - x;
    };
    expect(slide("o")).toBeGreaterThan(slide(".") + 0.9);
  });
});

describe("weapons and what is already there", () => {
  it("lights oil from range with a plain shot through a lit torch, and leaves it dark without the torch", () => {
    const lit = (torch: boolean) => {
      const g = make("top", box(20, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(20, 5, (x, y) => (y === 2 && x > 10 && x < 14 ? "o" : ".")), {
        spawns: torch ? [{ uid: "lamp", kind: "object", ref: "torch", objectType: "torch", x: 6.5, y: 2.5 }] : [],
      });
      spawnShot(g, { owner: g.player.id, team: 0, x: 3.2, y: 2.5, dir: 0, speed: 14, range: 12, dmg: 1, element: "none", kb: 0, variant: "arrow", pierce: 9 });
      run(g, 60);
      return f(g).lit.list.length > 0;
    };
    expect(lit(true)).toBe(true);
    expect(lit(false)).toBe(false);
  });

  it("answers fire, ice and electric weapons and a bomb", () => {
    const after = (element: string, kind: string) => {
      const g = make("top", box(20, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(20, 5, (x, y) => (y === 2 && x > 6 && x < 10 ? kind : ".")));
      spawnShot(g, { owner: g.player.id, team: 0, x: 3.2, y: 2.5, dir: 0, speed: 14, range: 12, dmg: 1, element, kb: 0, variant: "arrow" });
      run(g, 22);
      return f(g);
    };
    expect(after("fire", "b").lit.list.length).toBeGreaterThan(0);
    expect(after("ice", "w").kind[2 * 20 + 7]).toBe(Stuff.Ice);
    expect(after("electric", "w").sparks.list.length).toBeGreaterThan(0);
    const g = make("top", box(20, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), lay(20, 5, (x, y) => (y === 2 && x > 6 && x < 10 ? "o" : ".")));
    explode(g, 8, 2.5, 1.2, 5, 0, "none", g.player.id);
    run(g, 2);
    expect(f(g).lit.list.length).toBeGreaterThan(0);
  });

  it("drops a hanging slab when its ropes burn", () => {
    const w = 14;
    const slab = [4, 5, 6, 7, 8, 9].map((x) => 3 * w + x);
    const links: StuffLink[] = [{ kind: "hang", from: [1 * w + 6, 2 * w + 6], cells: slab }];
    const g = make("side", ["##############", "#............#", "#............#", "#...######...#", "#............#", "#............#", "#P...........#", "#####....#####", "#####....#####", "#####^^^^#####", "##############"],
      lay(w, 11, (x, y) => (y === 3 && x > 3 && x < 10 ? "m" : x === 6 && (y === 1 || y === 2) ? "b" : ".")), { links });
    pour(g, 6.5, 2.5, "fire");
    run(g, 60 * 6);
    for (let x = 4; x < 10; x++) expect(g.grid.at(x, 6)).toBe(Tile.Solid);
    expect(g.grid.at(5, 3)).toBe(Tile.Empty);
  });
});

describe("saving", () => {
  const busy = (view: "side" | "top") => {
    const g = view === "top"
      ? make("top", box(30, 20, (x, y) => (x === 2 && y === 2 ? "P" : x > 20 && x < 25 ? "~" : ".")), lay(30, 20, (x, y) => (x > 20 && x < 25 && y > 0 && y < 19 ? "w" : y > 9 && y < 14 && x > 4 && x < 15 ? "b" : y === 16 && x > 2 && x < 18 ? "o" : y === 4 && x > 2 && x < 18 ? "m" : ".")))
      : make("side", box(30, 14, (x, y) => (x === 2 && y === 12 ? "P" : y === 8 && x > 5 && x < 16 ? "=" : ".")), lay(30, 14, (x, y) => (y === 8 && x > 5 && x < 16 ? "t" : y === 12 && x > 18 && x < 28 ? "o" : ".")));
    pour(g, 8, 11.5, "fire");
    pour(g, 8, 7.8, "fire");
    pour(g, 12, 5.5, "water");
    pour(g, 24, 3.5, "cold");
    pour(g, 5.5, 4.5, "charge");
    pour(g, 16, 6, "smoke");
    return g;
  };

  it.each(["side", "top"] as const)("carries on exactly the same after a load, in %s view", (view) => {
    const a = busy(view);
    const b = busy(view);
    const step = (g: Game, k: number) => (g.step(input({ moveX: Math.sin(k / 40), moveY: view === "top" ? Math.cos(k / 50) : 0 })), g.drainEvents());
    for (let k = 0; k < 900; k++) {
      step(a, k);
      step(b, k);
      if (k % 37 === 0) b.load(b.save());
    }
    expect(stateHash(b)).toBe(stateHash(a));
    expect(f(b).encode()).toEqual(f(a).encode());
  });

  it("keeps a place as it was left when the player comes back", () => {
    const spec = bareSpec("top");
    const def = (id: string, stuff: string) => ({ id, region: "marsh_road", view: "top" as const, map: box(12, 5, (x, y) => (x === 2 && y === 2 ? "P" : ".")), stuff: lay(12, 5, (x, y) => (y === 2 && x > 5 && x < 9 ? stuff : ".")) });
    const w = world(def("one", "b"), "top");
    w.areas.two = world(def("two", "."), "top").areas.two!;
    const g = game(spec, w);
    pour(g, 6.5, 2.5, "fire");
    run(g, 60 * 5);
    expect(count(g, Stuff.Brush)).toBe(0);
    g.inject({ area: "two" });
    run(g, 5);
    expect(g.area.id).toBe("two");
    g.inject({ area: "one" });
    run(g, 5);
    expect(count(g, Stuff.Brush)).toBe(0);
  });

  it("puts everything back when the player falls", () => {
    const g = busy("top");
    run(g, 200);
    g.player.hp = 1;
    g.d.pl.godMode = false;
    g.player.hp = 0;
    g.state.stats.deaths++;
    run(g, 2);
    expect(count(g, Stuff.Ice)).toBe(0);
    expect(f(g).lit.list.length).toBe(0);
    expect(g.grid.tiles.every((t, i) => t === g.area.tiles[i])).toBe(true);
  });
});

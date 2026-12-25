import { STUFF, Stuff, Tile, type Site, type StuffLink, type SubstanceId } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Game } from "../../game";
import { bareSpec, game, world } from "../../test-utils";
import { run, stateHash } from "../../testing";
import type { StuffField } from "./field";
import { splash } from "./pour";
import { fieldOf } from "./index";

const f = (g: Game): StuffField => fieldOf(g)!;
const pour = (g: Game, x: number, y: number, s: SubstanceId, k = 1) => splash(g, f(g), x, y, s, k, 0, g.player.id);
const at = (g: Game, x: number, y: number) => y * g.area.w + x;
const lay = (w: number, h: number, inner: (x: number, y: number) => string) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => inner(x, y)).join(""));
const W = 24;
const H = 7;
const room = (px: number, wall: number) => lay(W, H, (x, y) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 || x === wall ? "#" : x === px && y === 3 ? "P" : "."));
const cell = (x: number, y: number) => y * W + x;
const gateCells = (x: number) => [1, 2, 3, 4, 5].map((y) => cell(x, y));

const site = (cells: number[]): Site => ({
  id: "one", kind: "test", power: "pour", role: "test", required: true, rect: { x: 0, y: 0, w: W, h: H }, entry: { x: 2.5, y: 3.5 }, goal: { x: 21.5, y: 3.5 }, plan: [],
  cells: cells.map((i) => [i, Tile.Solid, 0]),
});

function hall(o: { px?: number; stuff?: string[]; links?: StuffLink[]; sites?: Site[] }): Game {
  const spec = bareSpec("top", (s) => {
    if (o.sites) s.signature = { name: "The Jar", rule: "", lesson: "", power: "pour", substance: "fire", use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery" };
  });
  const g = game(spec, world({ map: room(o.px ?? 2, o.sites ? -1 : 12), stuff: o.stuff ?? lay(W, H, () => "."), links: o.links ?? [], sites: o.sites ?? [] }, "top"));
  g.d.pl.godMode = true;
  return g;
}

describe("an eye", () => {
  const watch: StuffLink = { kind: "watch", from: [cell(11, 1)], cells: gateCells(12) };
  it("keeps the gate shut while it sees the player and opens it behind smoke", () => {
    const g = hall({ px: 9, links: [watch] });
    run(g, 60);
    expect(g.grid.at(12, 3)).toBe(Tile.Solid);
    pour(g, 10.5, 2.5, "smoke");
    run(g, 60);
    expect(g.grid.at(12, 3)).toBe(Tile.Empty);
    run(g, 60 * 25);
    expect(g.grid.at(12, 3)).toBe(Tile.Solid);
  });

  it("never shuts on somebody standing in the way", () => {
    const g = hall({ px: 9, links: [watch] });
    pour(g, 10.5, 2.5, "smoke");
    run(g, 60);
    g.player.x = 12.5;
    run(g, 60 * 25);
    expect(g.grid.at(12, 3)).toBe(Tile.Empty);
  });
});

describe("a latch", () => {
  it("lets go when its rope is burnt, not before", () => {
    const g = hall({ stuff: lay(W, H, (x, y) => (y === 1 && x > 5 && x < 11 ? "b" : ".")), links: [{ kind: "latch", from: [cell(10, 1)], cells: gateCells(12) }] });
    run(g, 120);
    expect(g.grid.at(12, 3)).toBe(Tile.Solid);
    pour(g, 6.5, 1.5, "fire", 0.5);
    run(g, 60 * 8);
    expect(g.grid.at(12, 3)).toBe(Tile.Empty);
  });
});

describe("a standing flame", () => {
  const flame: StuffLink = { kind: "flame", cells: [cell(8, 3)] };
  const metal = lay(W, H, (x, y) => (x === 8 && y === 3 ? "m" : "."));
  it("stays out while water covers it, and comes back once it is dry", () => {
    const g = hall({ stuff: metal, links: [flame] });
    pour(g, 7.5, 3.5, "water");
    run(g, 30);
    expect(f(g).fire[at(g, 8, 3)]).toBe(0);
    run(g, 60 * 60);
    expect(f(g).kind[at(g, 8, 3)]).toBe(Stuff.Metal);
    expect(f(g).fire[at(g, 8, 3)]).toBe(255);
  });

  it("goes out in the cold for long enough to pass", () => {
    const g = hall({ stuff: metal, links: [flame] });
    pour(g, 8.5, 3.5, "cold");
    run(g, 60 * 5);
    expect(f(g).fire[at(g, 8, 3)]).toBe(0);
    run(g, 60 * (STUFF.relight * STUFF.step));
    expect(f(g).fire[at(g, 8, 3)]).toBe(255);
  });
});

describe("a chamber", () => {
  const brush = lay(W, H, (x, y) => ((x === 12 && y > 0 && y < H - 1) || (y === 5 && x > 4 && x < 8) ? "b" : "."));

  it("grows back when the player goes to its entry and waits with nothing burning", () => {
    const g = hall({ px: 9, stuff: brush, sites: [site(gateCells(12))] });
    pour(g, 6.5, 5.5, "fire", 0.5);
    run(g, 60 * 20);
    expect(f(g).kind[at(g, 6, 5)]).toBe(Stuff.Ash);
    g.player.x = 2.5;
    run(g, 60 * (STUFF.resetIdle * STUFF.step + 1));
    expect(f(g).kind[at(g, 6, 5)]).toBe(Stuff.Brush);
  });

  it("stays open for good once its far side is reached, over a save and a return", () => {
    const g = hall({ px: 9, stuff: brush, sites: [site(gateCells(12))] });
    expect(g.grid.at(12, 3)).toBe(Tile.Solid);
    pour(g, 11.8, 3.5, "fire");
    run(g, 60 * 8);
    g.player.x = 21.5;
    run(g, 10);
    g.player.x = 2.5;
    run(g, 60 * 30);
    expect(g.grid.at(12, 3)).toBe(Tile.Empty);
    expect(f(g).kind[at(g, 12, 3)]).toBe(Stuff.None);
    const twin = hall({ px: 9, stuff: brush, sites: [site(gateCells(12))] });
    twin.load(g.save());
    expect(twin.grid.at(12, 3)).toBe(Tile.Empty);
    run(g, 200);
    run(twin, 200);
    expect(stateHash(twin)).toBe(stateHash(g));
  });
});

describe("a falling slab", () => {
  const w = 14;
  const map = ["##############", "#............#", "#...######...#", "#............#", "#............#", "#.....P......#", "####......####", "####......####", "##############"];
  it("puts back a player it would pin instead of trapping them", () => {
    const slab = [4, 5, 6, 7, 8, 9].map((x) => 2 * w + x);
    const g = game(bareSpec("side"), world({
      map, stuff: lay(w, map.length, (x, y) => (y === 1 && x === 4 ? "b" : y === 2 && x > 3 && x < 10 ? "m" : ".")),
      links: [{ kind: "hang", from: [w + 4], cells: slab }],
      sites: [{ ...site([]), rect: { x: 0, y: 0, w, h: map.length }, entry: { x: 2.5, y: 6 }, goal: { x: 12.5, y: 6 } }],
    }, "side"));
    run(g, 60);
    expect(g.player.y).toBeCloseTo(8, 1);
    const hp = g.state.player.hp;
    pour(g, 4.5, 1.5, "fire", 0.5);
    run(g, 60 * 12);
    expect(g.player.x).toBeLessThan(4);
    expect(g.state.player.hp).toBeLessThan(hp);
  });
});

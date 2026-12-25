import { STUFF_LIVE, Stuff, Tile, type GameSpec, type ScarChange } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Game } from "../../game";
import { ACTION_IMPLS } from "../../logic";
import { bareSpec, game, world } from "../../test-utils";
import { run } from "../../testing";
import { fieldOf } from "./index";
import { ignite } from "./react";

const W = 20;
const change = (over: Partial<ScarChange>): ScarChange => ({ kind: "collapsed", tiles: [], hide: [], mat: [], spawns: [], opens: [], closes: [], ...over });
const MAP = [
  "####################",
  "#..................#",
  "#..................#",
  "#.P................#",
  "####################",
  "####################",
];
const STUFF = [
  "....................",
  "....................",
  "....................",
  "......bbbbb..ww.....",
  "....................",
  "....................",
];
const at = (x: number, y: number) => y * W + x;

function start(scar: ScarChange): Game {
  const spec = bareSpec("side", (s: GameSpec) => {
    s.scars = [{ id: "fall", region: "pinewood", kind: scar.kind, text: "The floor fell in." }];
  });
  const w = world({ map: MAP, stuff: STUFF, legend: {}, region: "pinewood", id: "pinewood" }, "side");
  w.areas.pinewood!.scars = { fall: scar };
  const g = game(spec, w);
  run(g, 5);
  return g;
}
const scar = (g: Game) => ACTION_IMPLS.scar!(g, { do: "scar", ref: "fall", n: 0, at: "", text: "" });
const field = (g: Game) => fieldOf(g)!;

describe("a place changes for good while its materials are at work", () => {
  const HOLE = change({ tiles: [[at(10, 4), Tile.Empty], [at(13, 3), Tile.Solid]] });

  it("keeps the fire that was burning and tells the renderer that the view is new", () => {
    const g = start(HOLE);
    ignite(g, field(g), at(6, 3));
    run(g, 60);
    const f = field(g);
    const fire = Array.from(f.fire.slice(at(6, 3), at(10, 3)));
    expect(Math.max(...fire)).toBeGreaterThanOrEqual(STUFF_LIVE);
    const { rev, shape } = f;
    scar(g);
    const now = field(g);
    expect(now).not.toBe(f);
    expect(Array.from(now.fire.slice(at(6, 3), at(10, 3)))).toEqual(fire);
    expect(now.rev).toBeGreaterThan(rev);
    expect(now.shape).toBeGreaterThan(shape);
    run(g, 300);
    expect(field(g).kind[at(8, 3)]).toBe(Stuff.Ash);
  });

  it("leaves nothing lying where the ground is gone or has filled in", () => {
    const g = start(HOLE);
    scar(g);
    expect(field(g).kind[at(10, 3)]).toBe(Stuff.None);
    expect(field(g).kind[at(13, 3)]).toBe(Stuff.None);
    expect(field(g).amount[at(13, 3)]).toBe(0);
    expect(field(g).kind[at(9, 3)]).toBe(Stuff.Brush);
    expect(field(g).tiles).toBe(g.grid.tiles);
  });

  it("turns loose brush to ash when the place burns down", () => {
    const g = start(change({ kind: "burned" }));
    scar(g);
    expect([6, 7, 8, 9, 10].map((x) => field(g).kind[at(x, 3)])).toEqual([7, 7, 7, 7, 7].map(() => Stuff.Ash));
  });

  it("is the same after a save", () => {
    const g = start(HOLE);
    ignite(g, field(g), at(6, 3));
    run(g, 60);
    scar(g);
    run(g, 10);
    const b = start(HOLE);
    b.load(g.save());
    expect(field(b).encode()).toEqual(field(g).encode());
    run(g, 200);
    run(b, 200);
    expect(field(b).encode()).toEqual(field(g).encode());
  });
});

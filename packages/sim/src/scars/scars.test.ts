import { describe, expect, it } from "vitest";
import { Tile, type GameSpec, type ScarChange, type SimEvent } from "@gen/spec";
import type { Game } from "../game";
import { ACTION_IMPLS } from "../logic";
import { bareSpec, game, spawnOf, world } from "../test-utils";
import { run } from "../testing";
import { isScarred } from "./index";

const MAP = `
  ####################
  #........#.........#
  #..P.....#....F....#
  #........#.........#
  #....o...#.....e...#
  #........#.........#
  ####################`;

const legend = {
  F: spawnOf("npc", "baker_fen"), o: spawnOf("object", "crate", { objectType: "breakable" }),
  e: spawnOf("enemy", "marsh_slime"),
};

const W = 20;
const change = (over: Partial<ScarChange>): ScarChange => ({ kind: "burned", tiles: [], hide: [], mat: [], spawns: [], opens: [], closes: [], ...over });

const BURNED = change({ tiles: [[2 * W + 9, Tile.Empty], [2 * W + 3, Tile.Solid]], lighting: "dusk", weather: "fog", opens: [{ what: "way", x: 9.5, y: 2.5 }] });
const FALLEN = change({ kind: "collapsed", tiles: [[3 * W + 9, Tile.Empty], [2 * W + 14, Tile.Solid]] });

function made(mut?: (s: GameSpec) => void, scars: Record<string, ScarChange> = { fire: BURNED, fall: FALLEN }) {
  const spec = bareSpec("top", (s) => {
    s.regions = s.regions.map((r) => ({ ...r, connections: r.connections.map((c) => ({ to: c.to })) }));
    s.scars = [
      { id: "fire", region: "marsh_road", kind: "burned", text: "The mill burned down." },
      { id: "fall", region: "marsh_road", kind: "collapsed", text: "The wall fell in." },
    ];
    mut?.(s);
  });
  const w = world({ map: MAP, legend, region: "marsh_road", id: "marsh_road" }, "top");
  w.areas.marsh_road!.scars = scars;
  return { spec, w };
}

const start = (mut?: (s: GameSpec) => void, scars?: Record<string, ScarChange>): Game => {
  const { spec, w } = made(mut, scars);
  return game(spec, w);
};
const scar = (g: Game, id: string) => ACTION_IMPLS.scar!(g, { do: "scar", ref: id, n: 0, at: "", text: "" });
const seen = (ev: SimEvent[]) => ev.filter((e) => e.t === "scar");
const walkable = (g: Game, x: number, y: number) => !g.grid.blocked(Math.floor(x), Math.floor(y), g.player.mask);

describe("places change for good", () => {
  it("changes the ground at once, says so once, and never leaves the player inside a wall", () => {
    const g = start();
    expect(g.grid.at(9, 2)).toBe(Tile.Solid);
    scar(g, "fire");
    scar(g, "fire");
    const ev = run(g, 2);
    expect(seen(ev)).toEqual([{ t: "scar", id: "fire", region: "marsh_road", kind: "burned", text: "The mill burned down." }]);
    expect([g.grid.at(9, 2), g.grid.at(3, 2)]).toEqual([Tile.Empty, Tile.Solid]);
    expect(walkable(g, g.player.x, g.player.y)).toBe(true);
    expect(g.player.x).toBeLessThan(9);
    expect([g.state.lighting, g.state.weather]).toEqual(["dusk", "fog"]);
    expect(g.state.scars).toEqual([{ id: "fire", region: "marsh_road", kind: "burned" }]);
    expect(walkable(g, g.d.checkpoint.x, g.d.checkpoint.y)).toBe(true);
  });

  it("moves people and enemies out of new walls", () => {
    const g = start();
    scar(g, "fall");
    run(g, 2);
    const fen = g.state.entities.find((e) => e.kind === "npc")!;
    expect(walkable(g, fen.x, fen.y)).toBe(true);
    expect(fen.x).toBeGreaterThan(10);
  });

  it("two changes add up, in either order, and survive a save", () => {
    const g = start();
    scar(g, "fall");
    scar(g, "fire");
    run(g, 2);
    const again = start();
    again.load(g.save());
    expect(Array.from(again.grid.tiles)).toEqual(Array.from(g.grid.tiles));
    expect(again.state.scars).toEqual(g.state.scars);
    expect(isScarred(again, "fire") && isScarred(again, "fall")).toBe(true);
    const before = start();
    const clean = before.save();
    scar(before, "fire");
    before.load(clean);
    expect(before.grid.at(9, 2)).toBe(Tile.Solid);
    expect(isScarred(before, "fire")).toBe(false);
  });

  it("does not change the world that other games share", () => {
    const { spec, w } = made();
    const copy = structuredClone(w);
    const g = game(spec, w);
    scar(g, "fire");
    run(g, 2);
    expect(w).toEqual(copy);
    expect(game(spec, w).grid.at(9, 2)).toBe(Tile.Solid);
  });

  it("takes away what the change hides and puts in what it brings", () => {
    const g = start(undefined, { fire: change({ hide: ["s0", "s1", "s2"], spawns: [{ uid: "s:fire:0", kind: "enemy", ref: "marsh_slime", x: 6.5, y: 5.5 }] }) });
    const others = () => g.state.entities.filter((e) => e.kind !== "player").map((e) => [e.kind, e.ref]);
    const hidden = g.area.spawns.map((s) => s.uid);
    g.world.areas.marsh_road!.scars!.fire!.hide = hidden;
    scar(g, "fire");
    run(g, 2);
    expect(others()).toEqual([["enemy", "marsh_slime"]]);
  });

  it("rules can cause a change, wait for it and read it", () => {
    const g = start((s) => {
      const act = (d: string, ref: string) => ({ do: d as never, ref, n: 0, at: "", text: "" });
      s.rules = [
        { id: "a", on: "flag_set", ref: "lit", n: 0, if: [{ test: "scarred", ref: "fire", op: "not", n: 0 }], do: [act("scar", "fire")], once: true },
        { id: "b", on: "scarred", ref: "fire", n: 0, if: [{ test: "scarred", ref: "fire", op: "is", n: 0 }], do: [act("set_flag", "after")], once: true },
        { id: "c", on: "scarred", ref: "fall", n: 0, if: [], do: [act("set_flag", "wrong")], once: true },
      ];
    });
    ACTION_IMPLS.set_flag!(g, { do: "set_flag", ref: "lit", n: 0, at: "", text: "" });
    run(g, 3);
    expect([g.state.flags.after, g.state.flags.wrong]).toEqual([true, undefined]);
  });
});

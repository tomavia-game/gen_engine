import { Button, FAIR, Stuff, STUFF_LIVE, Tile, type Signature, type SubstanceId } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { bareSpec, game, world } from "../../test-utils";
import { input, run, stateHash } from "../../testing";
import { fieldOf } from "../stuff";

const start = (view: "side" | "top", substance: SubstanceId, map: string[], stuff: string[], o: Partial<Signature> = {}, legend = {}): Game => {
  const s = bareSpec(view, (g) => {
    g.signature = { name: "Lamp oil", rule: "", lesson: "", power: "pour", substance, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...o };
    g.player.abilities = [];
  });
  const g = game(s, world({ map, stuff, legend }, view));
  run(g, 20);
  return g;
};
const field = (g: Game) => fieldOf(g)!;
const press = (g: Game, more = {}) => {
  g.step(input({ buttons: Button.Power, ...more }));
  g.step(input());
};
const globs = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "projectile" && e.variant.startsWith("glob_"));

const HALL = ["################", "#..............#", "#..............#", "#..............#", "#.P............#", "################"];
const blank = Array.from({ length: 6 }, () => "................");

describe("pour", () => {
  it("throws one glob a press, and the keys are enough to light a rope overhead", () => {
    const stuff = [...blank];
    stuff[1] = "......b.........";
    const g = start("side", "fire", HALL, stuff);
    press(g, { moveY: -1, moveX: 0.31 });
    expect(globs(g)).toHaveLength(1);
    run(g, 60);
    expect(field(g).fire[1 * 16 + 6]).toBeGreaterThan(0);
    expect(g.state.power!.substance).toBe("fire");
  });

  it("pours a stream while held", () => {
    const g = start("side", "water", HALL, blank, { use: "hold" });
    run(g, 60, { buttons: Button.Power });
    run(g, 60);
    expect(field(g).kind.filter((k) => k === Stuff.Water).length).toBeGreaterThan(4);
  });

  it("freezes a pool ahead from the top view", () => {
    const g = start("top", "cold", ["################", "#.....~~~~.....#", "#.....~~~~.....#", "#.P...~~~~.....#", "#.....~~~~.....#", "################"], Array.from({ length: 6 }, (_, y) => (y > 0 && y < 5 ? "......wwww......" : blank[0]!)));
    run(g, 10, { moveX: 1 });
    press(g);
    run(g, 60);
    expect(g.grid.at(6, 3)).toBe(Tile.Empty);
    run(g, 100, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(9);
  });

  it("gives some enemies the same throw, with a warning first", () => {
    const g = start("side", "fire", HALL.map((r) => r.replace("P......", "P.....e.e").slice(0, 15) + "#"), blank,
      { twists: [{ region: "", twist: "foes_have_it" }] }, { e: { spawn: { kind: "enemy", ref: "frost_mite" } } });
    g.spec.signature!.twists[0]!.region = g.area.regionId;
    let told = -1;
    let threw = -1;
    for (let i = 0; i < 900 && threw < 0; i++) {
      g.step(input());
      if ((g.state.entities as Entity[]).some((e) => e.ai.pouring)) told = told < 0 ? i : told;
      if (globs(g).length) threw = i;
    }
    expect(told).toBeGreaterThan(0);
    expect((threw - told) / 60).toBeGreaterThanOrEqual(FAIR.minTell);
  });

  it("goes on exactly the same after a save", () => {
    const stuff = Array.from({ length: 6 }, (_, y) => (y === 4 ? ".....bbbbttt...." : blank[0]!));
    const a = start("side", "fire", HALL, stuff, { use: "hold" });
    run(a, 25, { buttons: Button.Power });
    const b = game(a.spec, a.world);
    b.load(a.save());
    for (const g of [a, b]) {
      run(g, 40, { buttons: Button.Power, moveX: 1 });
      run(g, 200);
    }
    expect(stateHash(b)).toBe(stateHash(a));
    expect([...field(a).fire].some((v) => v >= STUFF_LIVE)).toBe(true);
  });
});

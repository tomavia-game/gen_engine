import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Button, GEN_PUZZLE_OUTSIDE, NO_INPUT, SIM_VERSION, Tile, parseSpec, type BuiltWorld, type GameSpec, type Sim, type Spawn } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { missingPuzzles, placementIssues } from "../placement";
import { carelessPushes } from "./careless";
import { LiveGrid } from "./grid";
import { pushSearch } from "./push";

const stored = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(new URL(`../../../../docs/study/${file}.json`, import.meta.url), "utf8")) as { spec: unknown }).spec);
const next = (spec: GameSpec): GameSpec => ({ ...structuredClone(spec), meta: { ...spec.meta, gen: GEN_PUZZLE_OUTSIDE, sim: SIM_VERSION } });
const GAMES: [string, string[]][] = [
  ["2026-12-23/bundles/ramen-run", ["clover_farm"]],
  ["2026-12-23/bundles/museum-night", ["sculpture_garden", "glass_roof"]],
  ["2026-12-17/bundles/hotel-heron", ["dining_room"]],
];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function hold(sim: Sim, input: Partial<typeof NO_INPUT>, ticks: number): void {
  for (let i = 0; i < ticks; i++) sim.step({ ...NO_INPUT, ...input });
}

function pen(world: BuiltWorld, id: string) {
  const spawns = world.areas[id]!.spawns;
  const door = spawns.find((s) => s.objectType === "door" && s.props?.gate?.ref.startsWith(`${id}_pen_`))!;
  const flag = door.props!.gate!.ref;
  const near = (type: string): Spawn => spawns.filter((s) => s.objectType === type).sort((a, b) => Math.hypot(a.x - door.x, a.y - door.y) - Math.hypot(b.x - door.x, b.y - door.y))[0]!;
  return { door, flag, block: near("push_block"), plate: near("pressure_plate"), chest: near("chest"), lever: near("switch") };
}

function start(spec: GameSpec, world: BuiltWorld, area: string): Sim {
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  sim.inject({ area, godMode: true, clearEnemies: true });
  return sim;
}

const hero = (sim: Sim) => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
const isOpen = (sim: Sim, door: Spawn) => !sim.solidAt(door.x - 0.5, door.y) && !sim.solidAt(door.x + 0.5, door.y);

function pushOn(sim: Sim, world: BuiltWorld, id: string, plate: Spawn): void {
  const area = world.areas[id]!;
  const to = Math.floor(plate.y) * area.w + Math.floor(plate.x);
  const block = () => sim.state.entities.filter((e) => e.variant === "push_block").sort((a, b) => Math.hypot(a.x - plate.x, a.y - plate.y) - Math.hypot(b.x - plate.x, b.y - plate.y))[0]!;
  for (let n = 0; n < 12; n++) {
    const bx = Math.floor(block().x), by = Math.floor(block().y), grid = new LiveGrid(area, sim);
    if (by * area.w + bx === to) return;
    const { found, prev } = pushSearch(area.w, bx, by, (x, y) => (x === bx && y === by) || grid.at(x, y) === Tile.Empty, new Set([to]));
    let step = found;
    while (prev.get(step)!.from !== by * area.w + bx) step = prev.get(step)!.from;
    const [dx, dy] = DIRS[prev.get(step)!.dir]!;
    sim.inject({ pos: { x: bx - dx + 0.5, y: by - dy + 0.5 } });
    for (let i = 0; i < 60 && Math.floor(block().x) === bx && Math.floor(block().y) === by; i++) hold(sim, { moveX: dx, moveY: dy }, 1);
    hold(sim, {}, 15);
  }
}

describe("the fenced puzzle outside a dungeon, played (#326)", () => {
  for (const [file, areas] of GAMES)
    it(`${file}: the block opens the gate and the chest inside gives its item`, () => {
      const spec = next(stored(file)), world = buildWorld(spec);
      for (const id of areas) {
        const p = pen(world, id), sim = start(spec, world, id);
        hold(sim, {}, 5);
        expect(isOpen(sim, p.door), id).toBe(false);
        pushOn(sim, world, id, p.plate);
        expect(isOpen(sim, p.door), id).toBe(true);
        sim.inject({ pos: { x: p.door.x, y: p.door.y + 1.2 } });
        hold(sim, { moveY: -1 }, 60);
        expect(hero(sim).y, id).toBeLessThan(p.door.y - 0.6);
        sim.drainEvents();
        sim.inject({ pos: { x: p.chest.x, y: p.chest.y + 0.6 } });
        hold(sim, {}, 2);
        hold(sim, { buttons: Button.Interact }, 1);
        hold(sim, {}, 60);
        expect(sim.drainEvents().filter((e) => e.t === "pickup").map((e) => (e as { item: string }).item), id).toContain(p.chest.props!.item);
      }
    });

  it("lets a player out whom a creature on the plate let in: the lever inside opens the gate", () => {
    const spec = next(stored(GAMES[0]![0])), world = buildWorld(spec);
    const p = pen(world, "clover_farm"), sim = start(spec, world, "clover_farm");
    sim.inject({ pos: { x: p.lever.x, y: p.lever.y + 0.6 } });
    hold(sim, {}, 5);
    expect(isOpen(sim, p.door)).toBe(false);
    hold(sim, { buttons: Button.Interact }, 1);
    hold(sim, {}, 10);
    expect(isOpen(sim, p.door)).toBe(true);
  });

  it("survives careless pushes on many seeds", () => {
    const spec = next(stored(GAMES[0]![0]));
    for (const seed of [spec.meta.seed, 1, 2, 3]) expect(carelessPushes(spec, buildWorld(spec, seed), seed).issues, `seed ${seed}`).toEqual([]);
  });
});

describe("world.puzzle_missing (#326)", () => {
  it("names the places of the stored games whose puzzle is only a sign", () => {
    for (const [file, areas] of GAMES) {
      const spec = stored(file);
      expect(missingPuzzles(spec, buildWorld(spec)).map((m) => m.area), file).toEqual(areas);
      const found = placementIssues(spec, buildWorld(spec)).filter((i) => i.code === "world.puzzle_missing");
      expect(found.map((i) => i.severity), file).toEqual(areas.map(() => "warn"));
    }
  });

  it("is quiet at the new version, and speaks again when no fence could be built", () => {
    for (const [file] of GAMES) expect(missingPuzzles(next(stored(file)), buildWorld(next(stored(file)))), file).toEqual([]);
    const poor = next(stored(GAMES[0]![0]));
    poor.items = poor.items.filter((i) => !["upgrade", "heal", "consumable", "currency"].includes(i.kind));
    expect(missingPuzzles(poor, buildWorld(poor)).map((m) => m.area)).toEqual(["clover_farm"]);
  });
});

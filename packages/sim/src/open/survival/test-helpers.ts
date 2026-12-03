/** Shared helpers for survival's tests (not part of the public API). */
import { Button, Tile, type BuiltWorld, type GameSpec, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { run } from "../../testing";
import { openSpec, place, plain } from "../core/test-helpers";
import { openTestWorld } from "../core/testworld";
import { withBlocks, type LayerOptions } from "./testlayer";

export const VALE = "open_sundered_vale";

/** The survival fixture without its quests, rules and intro (missions are S5's) and without the fleshing-out systems (wild/ adds its own copy). */
export function valeSpec(mut?: (s: GameSpec) => void): GameSpec {
  return openSpec(VALE, true, (s) => {
    plain(s);
    mut?.(s);
  });
}

export function valeWorld(spec: GameSpec, seed = 1, layer: LayerOptions = {}): BuiltWorld {
  return withBlocks(spec, openTestWorld(spec, seed, { camps: 0 }), seed, layer);
}

export function valeGame(spec = valeSpec(), seed = 1, layer: LayerOptions = {}): Game {
  return new Game({ spec, world: valeWorld(spec, seed, layer), seed, autostart: true });
}

/**
 * A game whose player stands in the middle of a cleared 17 x 17 square of open ground off
 * the roads near home, with the given blocks around: [block id, dx, dy] from the centre
 * cell. Returns the game and the centre cell.
 */
export function arenaGame(blocks: [string, number, number][], items: Record<string, number> = {}, spec = valeSpec()): { g: Game; cx: number; cy: number } {
  const world = valeWorld(spec);
  const area = world.areas.open!;
  const home = area.anchors[spec.open!.home]!;
  const cx = Math.floor(home.x) + 14;
  const cy = Math.floor(home.y) + 14;
  const W = area.w;
  for (let y = cy - 8; y <= cy + 8; y++)
    for (let x = cx - 8; x <= cx + 8; x++) {
      area.tiles[y * W + x] = Tile.Empty;
      area.open!.block[y * W + x] = 0;
    }
  for (const [id, dx, dy] of blocks) {
    const idx = world.blocks!.indexOf(id);
    if (idx < 0) throw new Error(`arenaGame: no block ${id}`);
    const c = (cy + dy) * W + cx + dx;
    area.open!.block[c] = idx;
    if (spec.blocks!.find((b) => b.id === id)!.solid) area.tiles[c] = Tile.Solid;
  }
  const g = new Game({ spec, world, seed: 1, autostart: true });
  place(g, cx + 0.5, cy + 0.5);
  for (const k of Object.keys(items)) g.state.player.inventory[k] = items[k]!;
  run(g, 2);
  return { g, cx, cy };
}

/** Face a cell and swing once (the primary weapon), then wait until the next swing is ready. */
export function swing(g: Game, x: number, y: number): SimEvent[] {
  const p = g.player;
  p.dir = Math.atan2(y + 0.5 - p.y, x + 0.5 - p.x);
  const ev = run(g, 1, { buttons: Button.Attack });
  return ev.concat(run(g, 24));
}

/** Swing at a cell until its block is gone (or `max` swings). Returns the swings used, or -1. */
export function mineOut(g: Game, x: number, y: number, max = 40): number {
  for (let i = 1; i <= max; i++) {
    const ev = swing(g, x, y);
    if (ev.some((e) => e.t === "block" && e.state === "mined")) return i;
  }
  return -1;
}

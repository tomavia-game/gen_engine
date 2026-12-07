/**
 * Careless pushes (#2): the planned pushes of the bot (push.ts) never corner a
 * block, but a person does. For every push block of a top-view area that has a
 * pressure plate, a fresh sim puts the player beside the block and shoves it in
 * seeded random directions, then walks away; afterwards the block must still be
 * able to reach a plate (the sim sends a block that cannot back to its start).
 *
 * The player is invulnerable and the area's enemies are cleared, so only the
 * puzzle is tested. Deterministic: the directions come from BotRng.
 */
import { NO_INPUT, Tile, type BuiltWorld, type GameSpec, type Issue, type Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import { LiveGrid } from "./grid";
import { pushSearch } from "./push";
import { BotRng } from "./skill";
import { issue, placePath } from "./shared";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export interface CarelessOptions {
  /** Random pushes tried per block. */
  pushes: number;
  /** Ticks the push direction is held (longer than the sim's push hold, so each attempt pushes once or twice). */
  holdTicks: number;
}

export const CARELESS: CarelessOptions = { pushes: 14, holdTicks: 40 };

export interface CarelessResult {
  issues: Issue[];
  /** Blocks fuzzed, pushes that moved a block, and times the sim sent a stuck block back to its start. */
  blocks: number;
  moved: number;
  resets: number;
}

const kindOf = (spec: GameSpec, s: { kind: string; ref: string; objectType?: string }) =>
  s.kind !== "object" ? "" : s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type ?? s.ref;

/** Cells a block may move into and the player may stand in, as the sim allows (top view). */
function freeFn(grid: LiveGrid, bx: number, by: number) {
  return (x: number, y: number) => {
    if (x === bx && y === by) return true;
    const t = grid.at(x, y);
    return t === Tile.Empty || t === Tile.Hazard;
  };
}

/** Can the live block at (bx, by) still be pushed onto a plate? */
export function blockCanReachPlate(sim: Sim, world: BuiltWorld, areaId: string, bx: number, by: number): boolean {
  const area = world.areas[areaId]!;
  const plates = new Set<number>();
  for (const e of sim.state.entities) if (e.variant === "pressure_plate") plates.add(Math.floor(e.y) * area.w + Math.floor(e.x));
  if (!plates.size) return true;
  return pushSearch(area.w, bx, by, freeFn(new LiveGrid(area, sim), bx, by), plates).found >= 0;
}

export function carelessPushes(spec: GameSpec, world: BuiltWorld, seed: number, o: CarelessOptions = CARELESS): CarelessResult {
  const out: CarelessResult = { issues: [], blocks: 0, moved: 0, resets: 0 };
  if (spec.meta.view !== "top" || spec.open) return out;
  for (const area of Object.values(world.areas)) {
    if (area.view !== "top" || !area.spawns.some((s) => kindOf(spec, s) === "pressure_plate")) continue;
    area.spawns.forEach((sp, si) => {
      if (kindOf(spec, sp) !== "push_block" || sp.dormant) return;
      out.blocks++;
      const sim = createSim({ spec, world, seed, autostart: true });
      const sx = Math.floor(sp.x);
      const sy = Math.floor(sp.y);
      sim.inject({ area: area.id, godMode: true, clearEnemies: true });
      sim.drainEvents();
      const block = sim.state.entities.find((e) => e.variant === "push_block" && Math.floor(e.x) === sx && Math.floor(e.y) === sy);
      if (!block) return;
      const rng = new BotRng((seed * 7919) ^ (si * 104729) ^ area.w);
      const live = () => sim.state.entities.find((e) => e.id === block.id);
      for (let k = 0; k < o.pushes; k++) {
        const b = live();
        if (!b) return;
        const bx = Math.floor(b.x);
        const by = Math.floor(b.y);
        const grid = new LiveGrid(area, sim);
        const [dx, dy] = DIRS[Math.floor(rng.next() * 4)]!;
        const t = grid.at(bx - dx, by - dy);
        if (t !== Tile.Empty && t !== Tile.Hazard) continue;
        sim.inject({ pos: { x: bx - dx + 0.5, y: by - dy + 0.5 } });
        for (let i = 0; i < o.holdTicks; i++) sim.step({ ...NO_INPUT, moveX: dx, moveY: dy });
        for (let i = 0; i < 15; i++) sim.step(NO_INPUT);
        out.resets += resetsIn(sim);
        const a = live();
        if (a && (Math.floor(a.x) !== bx || Math.floor(a.y) !== by)) out.moved++;
      }
      // Walk away, as a player who gave up on the block would.
      const b = live();
      if (!b) return;
      const away = farCell(new LiveGrid(area, sim), b.x, b.y, sx + 0.5, sy + 0.5);
      if (away) {
        sim.inject({ pos: away });
        for (let i = 0; i < 30; i++) sim.step(NO_INPUT);
        out.resets += resetsIn(sim);
      }
      const e = live()!;
      const bx = Math.floor(e.x);
      const by = Math.floor(e.y);
      if (blockCanReachPlate(sim, world, area.id, bx, by)) return;
      const place = placePath(spec, world, area.id, bx + 0.5, by + 0.5);
      out.issues.push(issue("playtest.push_stuck", place.path,
        `In ${place.where}, ${o.pushes} careless pushes left the block that started at x ${sx}, y ${sy} where no push can bring it onto a pressure plate, and it did not go back to its start: the puzzle could never be solved.`,
        `Put the block and its plate in the open middle of the room, away from walls and corners, or give the room a second block.`));
    });
  }
  return out;
}

/** Stuck-block returns among the events since the last drain (the sim announces each with a toast). */
function resetsIn(sim: Sim): number {
  return sim.drainEvents().filter((e) => e.t === "toast" && /slid back/.test(e.text)).length;
}

/** A standable cell at least three tiles from both the block and its start cell (nearest first). */
function farCell(grid: LiveGrid, bx: number, by: number, sx: number, sy: number): { x: number; y: number } | null {
  for (let r = 3; r < 14; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = Math.floor(bx) + dx;
        const y = Math.floor(by) + dy;
        if (grid.at(x, y) !== Tile.Empty) continue;
        if (Math.hypot(x + 0.5 - bx, y + 0.5 - by) < 3 || Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 3) continue;
        return { x: x + 0.5, y: y + 0.5 };
      }
  return null;
}

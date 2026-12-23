/**
 * Top view push-block puzzles: every block must be able to reach a pressure
 * plate of its area from where the generator puts it.
 *
 * A push moves a block one cell when the cell ahead is free and the player
 * can stand in the cell behind (the sim's rule, see sim objects `push_block`).
 * A block placed where no sequence of pushes reaches a plate (beside a wall
 * with the plate across the room, in a nook) is a puzzle that can never be
 * solved, so `settlePushBlocks` moves it to the nearest free floor cell from
 * which one can. Deterministic: no randomness, cells are tried in a fixed order.
 *
 * The sim also returns a stuck block to its start cell (it can always be
 * shoved into a corner in play), so the start cell this pass chooses is the
 * one the player gets back.
 */
import { Tile, type Area, type GameSpec, type Spawn } from "@gen/spec";

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** How far (in cells) a block may be moved to make its puzzle solvable. */
const MOVE_RADIUS = 10;

export function objectType(spec: GameSpec, s: Spawn): string {
  if (s.kind !== "object") return "";
  return s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type ?? s.ref;
}

/** Cells a block can occupy: open floor (or a hazard tile) with no object other than a plate on it. */
function freeCells(area: Area, spec: GameSpec, skip: Spawn): Uint8Array {
  const free = new Uint8Array(area.w * area.h);
  for (let i = 0; i < free.length; i++) {
    const t = area.tiles[i]!;
    free[i] = t === Tile.Empty || t === Tile.Hazard ? 1 : 0;
  }
  for (const s of area.spawns) {
    if (s === skip || s.kind !== "object") continue;
    const type = objectType(spec, s);
    if (type === "pressure_plate") continue;
    const w = s.props?.w ?? 1;
    const h = s.props?.h ?? 1;
    const x0 = Math.floor(s.x - (w > 1 ? w / 2 : 0));
    const y0 = Math.floor(s.y - (h > 1 ? h / 2 : 0));
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < area.w && y < area.h) free[y * area.w + x] = 0;
  }
  return free;
}

/** Can a block at (bx, by) be pushed onto one of `plates` (cell indices)? */
export function blockReachesPlate(area: Area, free: Uint8Array, bx: number, by: number, plates: Set<number>): boolean {
  const w = area.w;
  const start = by * w + bx;
  if (plates.has(start)) return true;
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < area.h && (free[y * w + x] === 1 || (x === bx && y === by));
  const seen = new Set<number>([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    const cx = c % w;
    const cy = (c - cx) / w;
    for (const [dx, dy] of DIRS) {
      const n = (cy + dy) * w + cx + dx;
      if (seen.has(n) || !ok(cx + dx, cy + dy) || !ok(cx - dx, cy - dy)) continue;
      if (plates.has(n)) return true;
      seen.add(n);
      queue.push(n);
    }
  }
  return false;
}

/** Plate cells of a top-view area. */
export function plateCells(area: Area, spec: GameSpec): Set<number> {
  const out = new Set<number>();
  for (const s of area.spawns) if (objectType(spec, s) === "pressure_plate") out.add(Math.floor(s.y) * area.w + Math.floor(s.x));
  return out;
}

/**
 * Move every push block of a top-view area that cannot reach a plate to the
 * nearest cell (same room when it has one) from which it can. Returns the
 * uids of the blocks moved. Areas without plates are left alone.
 */
export function settlePushBlocks(area: Area, spec: GameSpec): string[] {
  if (area.view !== "top") return [];
  const plates = plateCells(area, spec);
  if (!plates.size) return [];
  const moved: string[] = [];
  for (const s of area.spawns) {
    if (objectType(spec, s) !== "push_block" || s.dormant) continue;
    const free = freeCells(area, spec, s);
    const bx = Math.floor(s.x);
    const by = Math.floor(s.y);
    if (blockReachesPlate(area, free, bx, by, plates)) continue;
    const room = area.rooms.find((r) => bx >= r.rect.x && bx < r.rect.x + r.rect.w && by >= r.rect.y && by < r.rect.y + r.rect.h);
    const taken = (x: number, y: number) => area.spawns.some((o) => o !== s && Math.floor(o.x) === x && Math.floor(o.y) === y);
    const anchor = (x: number, y: number) => Object.values(area.anchors).some((a) => Math.floor(a.x) === x && Math.floor(a.y) === y);
    let done = false;
    for (let r = 1; r <= MOVE_RADIUS && !done; r++) {
      for (let dy = -r; dy <= r && !done; dy++) {
        for (let dx = -r; dx <= r && !done; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = bx + dx;
          const y = by + dy;
          if (x < 1 || y < 1 || x >= area.w - 1 || y >= area.h - 1 || free[y * area.w + x] !== 1) continue;
          if (plates.has(y * area.w + x) || taken(x, y) || anchor(x, y)) continue;
          if (room && !(x >= room.rect.x && x < room.rect.x + room.rect.w && y >= room.rect.y && y < room.rect.y + room.rect.h)) continue;
          if (!blockReachesPlate(area, free, x, y, plates)) continue;
          s.x = x + 0.5;
          s.y = y + 0.5;
          moved.push(s.uid);
          done = true;
        }
      }
    }
  }
  return moved;
}

/** Uids of the push blocks of a top-view area that no sequence of pushes brings onto a plate. */
export function unsolvedPushBlocks(area: Area, spec: GameSpec): string[] {
  if (area.view !== "top") return [];
  const plates = plateCells(area, spec);
  if (!plates.size) return [];
  return area.spawns
    .filter((s) => objectType(spec, s) === "push_block" && !s.dormant && !blockReachesPlate(area, freeCells(area, spec, s), Math.floor(s.x), Math.floor(s.y), plates))
    .map((s) => s.uid);
}

export function platesReached(area: Area, spec: GameSpec): Set<string> {
  const blocks = area.spawns.filter((s) => objectType(spec, s) === "push_block" && !s.dormant);
  const cells = blocks.map((s) => ({ s, free: freeCells(area, spec, s) }));
  return new Set(area.spawns
    .filter((p) => objectType(spec, p) === "pressure_plate" && cells.some(({ s, free }) => blockReachesPlate(area, free, Math.floor(s.x), Math.floor(s.y), new Set([Math.floor(p.y) * area.w + Math.floor(p.x)]))))
    .map((p) => p.uid));
}

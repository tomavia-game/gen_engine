/**
 * Mining. No new button: every melee swing of the player is watched from the world hook,
 * and if the swing covers a block within BLOCKS.reach it lands one hit on the nearest one
 * (a swing is marked so it counts once, also across a save). Hits needed come from
 * `blockHits` with the best tool of the block's kind held; too low a tier refuses with a
 * plain reason. A mined block clears its tile, gives its drops (the pickup event starts at
 * the block, so the HUD can fly them to the player), fires block_mined and is an edit.
 *
 * Outside build mode swings only mine what the world put there; what the player built is
 * taken down with Secondary in build mode, so a fight never knocks down your own walls.
 */
import { BLOCKS, Tile, type Block } from "@gen/spec";
import type { Game } from "../../game";
import { giveItem } from "../../logic/items";
import { angDiff } from "../../math";
import { definite, indefinite } from "../../guide/words";
import { BLOCK_KIND_IMPLS } from "../impls";
import { sv } from "./data";
import { blockAtCell, blockIdxAt, cellX, cellY, isPlaced, setCell } from "./layer";
import { addRaw } from "./objects";
import { mineCheck, toolFor, verbFor } from "./tools";

/** Marker pushed into Swing.hits once survival has looked at a swing (entity ids are positive). */
const SEEN = -1;

/** World hook: a new player swing lands a hit on the block it covers. */
export function tickMining(g: Game): void {
  const sw = g.d.pl.swing;
  if (!sw || sw.hits.includes(SEEN) || !g.area.open) return;
  sw.hits.push(SEEN);
  const cell = swingTarget(g, sw.dir, sw.shape, sw.w);
  if (cell >= 0) hitCell(g, cell);
}

/**
 * Bare hands (combat/weapons.ts, HandHook): does an Attack press with a weapon that does not swing go to a
 * block? Yes when a block the world put there stands in front within reach, and the pointer (when there is
 * one) is not aimed past it at something farther off: next to a tree, a shot at a wolf across the clearing
 * is still a shot.
 */
export function handAtBlock(g: Game, dir: number): boolean {
  if (!g.area.open || !g.spec.blocks?.length) return false;
  const p = g.player;
  const c = g.input.cursor;
  if (c && g.input.look === undefined && Math.hypot(c.x - p.x, c.y - p.y) > BLOCKS.reach + 0.75) return false;
  return swingTarget(g, dir, "cone", HAND_HALF) >= 0;
}
/** Half-angle of the cone in front that counts as "at the block" for bare hands, radians. */
const HAND_HALF = 0.5;

/** The block cell a swing in direction `dir` covers, nearest first; -1 for none. */
export function swingTarget(g: Game, dir: number, shape: "cone" | "line" | "circle", half: number, placedToo = false): number {
  const p = g.player;
  const a = g.area;
  const R = BLOCKS.reach;
  const r = Math.ceil(R) + 1;
  const px = Math.floor(p.x);
  const py = Math.floor(p.y);
  const cur = sv(g).hit?.cell ?? -1;
  const cursor = g.input.cursor;
  const cursorCell = cursor ? Math.floor(cursor.y) * a.w + Math.floor(cursor.x) : -1;
  let best = -1;
  let bs = Infinity;
  for (let y = py - r; y <= py + r; y++) {
    if (y < 0 || y >= a.h) continue;
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || x >= a.w) continue;
      const cell = y * a.w + x;
      if (!blockIdxAt(g, cell) || (!placedToo && isPlaced(g, cell))) continue;
      const dx = x + 0.5 - p.x;
      const dy = y + 0.5 - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > R) continue;
      if (!covers(shape, dir, half, dx, dy, d)) continue;
      // The block most in front wins, then the nearest; the one being mined and the one under the pointer are preferred.
      const off = shape === "circle" || d < 0.75 ? 0 : Math.abs(angDiff(Math.atan2(dy, dx), dir));
      const score = d + 1.5 * off - (cell === cur ? 0.6 : 0) - (cell === cursorCell ? 0.8 : 0);
      if (score < bs) {
        bs = score;
        best = cell;
      }
    }
  }
  return best;
}

function covers(shape: string, dir: number, half: number, dx: number, dy: number, d: number): boolean {
  if (d < 0.75) return true;
  if (shape === "circle") return true;
  if (shape === "line") {
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    const along = dx * c + dy * s;
    return along >= -0.5 && Math.abs(-dx * s + dy * c) <= half + 0.6;
  }
  return Math.abs(angDiff(Math.atan2(dy, dx), dir)) <= half + Math.atan2(0.6, d);
}

/** Say a refusal, but not the same words again within BLOCKS.refuseEvery seconds. */
export function refuse(g: Game, about: string, text: string): void {
  const d = sv(g);
  if (d.said.text === text && g.d.playTime - d.said.at < BLOCKS.refuseEvery) return;
  d.said = { text, at: g.d.playTime };
  g.emit({ t: "hint", about, text });
}

/**
 * One hit on the block at a cell. Returns "mined", "hit" or "refused". Bots and tests may
 * call it directly; play reaches it through swings and build mode.
 */
export function hitCell(g: Game, cell: number): "mined" | "hit" | "refused" | "none" {
  const b = blockAtCell(g, cell);
  if (!b) return "none";
  const x = cellX(g, cell);
  const y = cellY(g, cell);
  const chk = mineCheck(g, b);
  if (chk.hits === Infinity) {
    refuse(g, "tool", chk.why);
    g.emit({ t: "block", state: "hit", block: b.id, x, y, progress: 0 });
    return "refused";
  }
  const d = sv(g);
  const now = g.d.playTime;
  if (!d.hit || d.hit.cell !== cell || now - d.hit.at > BLOCKS.forget) d.hit = { cell, n: 0, need: chk.hits, at: now };
  // A better tool picked up mid-way keeps the share already done.
  if (d.hit.need !== chk.hits) {
    d.hit.n = Math.floor((d.hit.n / d.hit.need) * chk.hits);
    d.hit.need = chk.hits;
  }
  d.hit.n++;
  d.hit.at = now;
  if (d.hit.n >= d.hit.need) {
    mineCell(g, cell);
    return "mined";
  }
  g.emit({ t: "block", state: "hit", block: b.id, x, y, progress: Math.round((d.hit.n / d.hit.need) * 100) / 100 });
  slowerHint(g, b, chk.tool);
  return "hit";
}

/** Once per tool kind: hitting with the wrong tool says which tool would be faster. */
function slowerHint(g: Game, b: Block, tool: string): void {
  if (tool || b.tool === "hand") return;
  const t = toolFor(g, b);
  if (t) g.hint(`faster:${b.tool}`, `${capital(indefinite(t.name))} would ${verbFor(b)} ${indefinite(b.name)} much faster.`);
}

const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/**
 * Remove the block at a cell as mined: clear the tile, give its drops, count them, fire
 * block_mined. Storage contents come back to the inventory.
 */
export function mineCell(g: Game, cell: number): void {
  const b = blockAtCell(g, cell);
  if (!b) return;
  const d = sv(g);
  const placed = isPlaced(g, cell);
  const x = cellX(g, cell);
  const y = cellY(g, cell);
  const tile = b.solid ? Tile.Empty : g.grid.tiles[cell]!;
  setCell(g, cell, tile, 0);
  d.hit = null;
  const at = { x: x + 0.5, y: y + 0.5 };
  // A block kind may decide its own drops (V1 crops: the seed back until grown).
  const own = (BLOCK_KIND_IMPLS[b.kind] as { drops?(g: Game, cell: number, b: Block): { item: string; n: number }[] } | undefined)?.drops?.(g, cell, b);
  const drops = own ?? (b.drops.length ? b.drops : b.item ? [{ item: b.item, n: 1 }] : []);
  for (const dr of drops) {
    giveItem(g, dr.item, dr.n, at);
    if (!placed) d.got[dr.item] = (d.got[dr.item] ?? 0) + dr.n;
  }
  const box = d.boxes[cell];
  if (box) {
    delete d.boxes[cell];
    if (d.box === cell) d.box = -1;
    for (const id of Object.keys(box)) addRaw(g, id, box[id]!, at);
  }
  d.mined[b.id] = (d.mined[b.id] ?? 0) + 1;
  g.emit({ t: "block", state: "mined", block: b.id, x, y, progress: 1 });
  if (b.solid && (b.kind === "tree" || b.kind === "rock" || b.kind === "ore" || b.kind === "seal")) g.shake(b.kind === "seal" ? 0.3 : 0.12);
  if (b.kind === "seal") g.emit({ t: "toast", text: `${capital(definite(b.name))} breaks open.` });
  g.signal("block_mined", b.id, 1);
}

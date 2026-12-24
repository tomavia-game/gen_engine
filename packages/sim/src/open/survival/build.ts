import { BLOCKS, Button, Tile, type BuildView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { takeItem } from "../../logic/items";
import { blocks as tileBlocks, MASK } from "../../world/grid";
import { plural } from "../../guide/words";
import { blockTable, scache, sv } from "./data";
import { blockIdxAt, blockDef, cellX, cellY, occupied, setCell } from "./layer";
import { hitCell, refuse } from "./mining";
import { spawnPlacedObject } from "./objects";
import { itemName } from "./crafting";

const LOG_MAX = 1024;

export interface PlaceCheck {
  ok: boolean;
  why: string;
  block: number;
}

export function buildTarget(g: Game): { x: number; y: number } {
  const c = g.input.cursor;
  if (c) return { x: Math.floor(c.x), y: Math.floor(c.y) };
  const p = g.player;
  const dx = Math.round(Math.cos(p.dir));
  const dy = Math.round(Math.sin(p.dir));
  return { x: Math.floor(p.x) + dx, y: Math.floor(p.y) + dy };
}

export function placeCheck(g: Game, item: string, x: number, y: number): PlaceCheck {
  const a = g.area;
  const t = blockTable(g);
  const idx = t.placeOf.get(item) ?? 0;
  const def = blockDef(g, idx);
  if (!def) return { ok: false, why: "That cannot be placed.", block: 0 };
  if (!a.open) return { ok: false, why: "You can only build outdoors.", block: idx };
  if (!((g.d.state.player.inventory[item] ?? 0) > 0)) return { ok: false, why: `You have no ${plural(itemName(g, item))} left.`, block: idx };
  if (x < 1 || y < 1 || x >= a.w - 1 || y >= a.h - 1) return { ok: false, why: "Too far.", block: idx };
  const p = g.player;
  const dx = x + 0.5 - p.x;
  const dy = y + 0.5 - p.y;
  if (dx * dx + dy * dy > (BLOCKS.reach + 0.3) ** 2) return { ok: false, why: "Too far.", block: idx };
  const cell = y * a.w + x;
  const tile = g.grid.tiles[cell]!;
  if (blockIdxAt(g, cell)) return { ok: false, why: "Something is in the way.", block: idx };
  if (tile === Tile.Water) return { ok: false, why: "You cannot build on water.", block: idx };
  if (tile !== Tile.Empty) return { ok: false, why: "Something is in the way.", block: idx };
  if (scache(g).keepClear?.[cell]) return { ok: false, why: "You cannot build on a road or in front of a door.", block: idx };
  if (def.solid) {
    if (overlapsPlayer(g, x, y)) return { ok: false, why: "You are standing in the way.", block: idx };
    if (occupied(g, cell, p)) return { ok: false, why: "Something is in the way.", block: idx };
    if (wouldTrap(g, cell)) return { ok: false, why: "You would be shut in if you built there.", block: idx };
  } else if (def.object && occupiedByObject(g, cell)) return { ok: false, why: "Something is in the way.", block: idx };
  return { ok: true, why: "", block: idx };
}

function overlapsPlayer(g: Game, x: number, y: number): boolean {
  const p = g.player;
  return p.x + p.w / 2 > x + 0.02 && p.x - p.w / 2 < x + 0.98 && p.y + p.h / 2 > y + 0.02 && p.y - p.h / 2 < y + 0.98;
}

function occupiedByObject(g: Game, cell: number): boolean {
  const x = cellX(g, cell) + 0.5;
  const y = cellY(g, cell) + 0.5;
  return (g.d.state.entities as Entity[]).some(
    (e) => !e.gone && (e.kind === "object" || e.kind === "npc") && Math.abs(e.x - x) < 0.9 && Math.abs(e.y - y) < 0.9,
  );
}

function wouldTrap(g: Game, cell: number): boolean {
  const p = g.player;
  const px = Math.floor(p.x);
  const py = Math.floor(p.y);
  const w = g.area.w;
  const n = [
    [px + 1, py],
    [px - 1, py],
    [px, py + 1],
    [px, py - 1],
  ];
  for (const [x, y] of n) {
    if (y! * w + x! === cell) continue;
    if (!tileBlocks(g.grid.at(x!, y!), MASK.player)) return false;
  }
  return true;
}

export function placeBlock(g: Game, item: string, x: number, y: number): PlaceCheck {
  const chk = placeCheck(g, item, x, y);
  if (!chk.ok) return chk;
  const def = blockDef(g, chk.block)!;
  const cell = y * g.area.w + x;
  takeItem(g, item, 1);
  setCell(g, cell, def.solid ? Tile.Solid : g.grid.tiles[cell]!, chk.block);
  const d = sv(g);
  d.placed[def.id] = (d.placed[def.id] ?? 0) + 1;
  d.seq++;
  d.log.push(d.seq, chk.block, cell);
  if (d.log.length > LOG_MAX * 3) d.log.splice(0, d.log.length - LOG_MAX * 3);
  if (def.object) spawnPlacedObject(g, cell);
  g.emit({ t: "block", state: "placed", block: def.id, x, y, progress: 1 });
  if (def.kind === "station") g.hint("station", `You can now craft at your ${def.name}. Stand beside it and press {craft}.`);
  if (def.object === "bed") g.hint("bed", "You can sleep here at night with {interact}. Sleeping also saves the game.");
  g.signal("block_placed", def.id, 1);
  return chk;
}

export function setBuild(g: Game, item: string): void {
  const d = sv(g);
  if (!item) {
    d.build = null;
    return;
  }
  if (!blockTable(g).placeOf.has(item)) {
    refuse(g, "build", "That cannot be placed.");
    return;
  }
  d.build = { item, last: -1, cd: 0, mineCd: 0 };
  const s = g.d.state;
  if (s.mode === "menu") {
    s.mode = "playing";
    if (s.open) s.open.menu = null;
  }
  g.hint("build_mode", "Press {attack} to place a block and {secondary} to remove one. Press {build} to stop building.");
}

function heldBlockItems(g: Game): string[] {
  const t = blockTable(g);
  const inv = g.d.state.player.inventory;
  return g.spec.items.filter((i) => t.placeOf.has(i.id) && (inv[i.id] ?? 0) > 0).map((i) => i.id);
}

export function tickBuild(g: Game): void {
  const d = sv(g);
  const b = d.build;
  if (!b) return;
  const slots = g.d.slots;
  slots[0]!.buf = 0;
  slots[1]!.buf = 0;
  b.cd -= g.dt;
  b.mineCd -= g.dt;
  if (g.pressed(Button.Next) || g.pressed(Button.Prev)) {
    const held = heldBlockItems(g);
    if (held.length) {
      const i = held.indexOf(b.item);
      const step = g.pressed(Button.Next) ? 1 : -1;
      b.item = held[(i + step + held.length) % held.length]!;
    }
  }
  const at = buildTarget(g);
  const cell = at.y * g.area.w + at.x;
  if (g.held(Button.Attack) && (g.pressed(Button.Attack) || (b.cd <= 0 && cell !== b.last))) {
    const r = placeBlock(g, b.item, at.x, at.y);
    if (r.ok) {
      b.cd = BLOCKS.placeCooldown;
      b.last = cell;
    } else if (g.pressed(Button.Attack)) refuse(g, "build", r.why);
  }
  if (g.held(Button.Secondary) && b.mineCd <= 0) {
    b.mineCd = BLOCKS.mineEvery;
    const p = g.player;
    const far = (at.x + 0.5 - p.x) ** 2 + (at.y + 0.5 - p.y) ** 2 > (BLOCKS.reach + 0.3) ** 2;
    if (g.area.open && blockIdxAt(g, cell)) {
      if (far) refuse(g, "build", "Too far.");
      else hitCell(g, cell);
    }
  }
}

export function buildView(g: Game, prev: BuildView | null): BuildView | null {
  const b = sv(g).build;
  if (!b) return null;
  const at = buildTarget(g);
  const chk = placeCheck(g, b.item, at.x, at.y);
  const v = prev ?? { item: "", block: "", x: 0, y: 0, ok: false, why: "" };
  v.item = b.item;
  v.block = blockDef(g, chk.block)?.id ?? "";
  v.x = at.x;
  v.y = at.y;
  v.ok = chk.ok;
  v.why = chk.why;
  return v;
}

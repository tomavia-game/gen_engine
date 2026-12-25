import { NEEDS, Tile, type Block, type Item } from "@gen/spec";
import type { Game } from "../../game";
import { giveItem, takeItem } from "../../logic/items";
import { core, dayLength } from "../core";
import { blockTable, hasSurvival, scache, sv } from "../survival/data";
import { blockDef, blockIdxAt, cellOf, cellX, cellY, occupied, setCell } from "../survival/layer";
import { wd } from "./data";

const t5 = (arr: readonly number[], tier: number) => arr[Math.max(0, Math.min(arr.length - 1, Math.round(tier) - 1))]!;

export function clockSeconds(g: Game): number {
  const c = core(g);
  return ((c.day - 1) * 24 + c.hour) * (dayLength(g) / 24);
}

export function growSeconds(b: Block): number {
  return t5(NEEDS.grow, b.grow ?? 3);
}

export function seedOf(g: Game, block: string): Item | undefined {
  return g.spec.items.find((i) => i.kind === "seed" && i.ref === block);
}

export function cropOf(g: Game, seed: Item): Block | undefined {
  const b = g.spec.blocks?.find((x) => x.id === seed.ref);
  return b?.kind === "crop" ? b : undefined;
}

export function cropAt(g: Game, cell: number): Block | undefined {
  const b = blockDef(g, blockIdxAt(g, cell));
  return b?.kind === "crop" ? b : undefined;
}

export function cropStage(g: Game, cell: number): number {
  const b = cropAt(g, cell);
  const at = wd(g).crops[cell];
  if (!b || at === undefined) return 0;
  const n = NEEDS.growStages;
  const share = (clockSeconds(g) - at) / growSeconds(b);
  return Math.max(1, Math.min(n, 1 + Math.floor(share * (n - 1))));
}

export const isGrown = (g: Game, cell: number) => cropStage(g, cell) >= NEEDS.growStages;

export function plantCheck(g: Game, seed: Item, cell: number): string {
  const a = g.area;
  if (!a.open || cell < 0) return "You can only plant outdoors.";
  if (!cropOf(g, seed)) return "That does not grow.";
  const here = blockDef(g, blockIdxAt(g, cell));
  if (here && here.kind !== "soil") return "Something is growing or standing there.";
  if (g.grid.tiles[cell] !== Tile.Empty && !(here?.kind === "soil")) return g.grid.tiles[cell] === Tile.Water ? "Seeds do not grow in water." : "You cannot plant there.";
  if (hasSurvival(g) && scache(g).keepClear?.[cell]) return "Keep roads and doors clear.";
  return "";
}

export function plantCell(g: Game, seed: Item): number {
  const p = g.player;
  const cands = [
    cellOf(g, p.x + Math.cos(p.dir) * 1.1, p.y + Math.sin(p.dir) * 1.1),
    cellOf(g, p.x + Math.cos(p.dir) * 0.6, p.y + Math.sin(p.dir) * 0.6),
  ];
  for (const c of cands) if (c >= 0 && !plantCheck(g, seed, c) && !occupied(g, c, p)) return c;
  return -1;
}

export function plant(g: Game, seedId: string, cell: number): string {
  const seed = g.spec.items.find((i) => i.id === seedId);
  if (!seed || seed.kind !== "seed") return "That is not a seed.";
  if (!(g.d.state.player.inventory[seed.id]! > 0)) return `You have no ${seed.name}.`;
  const why = plantCheck(g, seed, cell);
  if (why) return why;
  const crop = cropOf(g, seed)!;
  const idx = blockTable(g).byId.get(crop.id) ?? 0;
  if (!idx) return "That does not grow.";
  takeItem(g, seed.id, 1);
  const d = wd(g);
  setCell(g, cell, Tile.Empty, idx);
  d.crops[cell] = clockSeconds(g);
  d.grown = d.grown.filter((c) => c !== cell);
  g.emit({ t: "block", state: "placed", block: crop.id, x: cellX(g, cell), y: cellY(g, cell), progress: 1 / NEEDS.growStages });
  g.hint("crop", `${crop.name} grows on its own, even while you are away. Harvest it with {interact} once it is grown.`);
  return "";
}

export function cropDrops(g: Game, cell: number, b: Block): { item: string; n: number }[] {
  const d = wd(g);
  const at = d.crops[cell];
  const n = NEEDS.growStages;
  const grown = at !== undefined && Math.floor(((clockSeconds(g) - at) / growSeconds(b)) * (n - 1)) + 1 >= n;
  delete d.crops[cell];
  d.grown = d.grown.filter((c) => c !== cell);
  if (grown) {
    d.harvested[b.id] = (d.harvested[b.id] ?? 0) + 1;
    return b.drops;
  }
  const seed = seedOf(g, b.id);
  return seed ? [{ item: seed.id, n: 1 }] : [];
}

export function harvest(g: Game, cell: number): "grown" | "early" | "none" {
  const b = cropAt(g, cell);
  if (!b) return "none";
  const grown = isGrown(g, cell);
  const drops = cropDrops(g, cell, b);
  setCell(g, cell, Tile.Empty, 0);
  const at = { x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5 };
  for (const dr of drops) {
    giveItem(g, dr.item, dr.n, at);
    if (grown && hasSurvival(g)) {
      const s = sv(g);
      s.got[dr.item] = (s.got[dr.item] ?? 0) + dr.n;
    }
  }
  g.emit({ t: "block", state: "mined", block: b.id, x: at.x - 0.5, y: at.y - 0.5, progress: 1 });
  return grown ? "grown" : "early";
}

export function tickCrops(g: Game): void {
  if (!g.area.open || g.d.state.tick % 30 !== 0) return;
  const d = wd(g);
  for (const key of Object.keys(d.crops)) {
    const cell = Number(key);
    const b = cropAt(g, cell);
    if (!b) {
      delete d.crops[key];
      d.grown = d.grown.filter((c) => c !== cell);
      continue;
    }
    if (!d.grown.includes(cell) && isGrown(g, cell)) {
      d.grown.push(cell);
      g.emit({ t: "grown", block: b.id, x: cellX(g, cell), y: cellY(g, cell) });
    }
  }
}

export function cropsView(g: Game, out: number[], r = 48): number[] {
  out.length = 0;
  if (!g.area.open) return out;
  const p = g.player;
  for (const key of Object.keys(wd(g).crops)) {
    const cell = Number(key);
    const x = cellX(g, cell);
    const y = cellY(g, cell);
    if ((x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 > r * r) continue;
    const st = cropStage(g, cell);
    if (st) out.push(x, y, st, NEEDS.growStages);
  }
  return out;
}

export function cropCells(g: Game, block = ""): number[] {
  const out: number[] = [];
  for (const key of Object.keys(wd(g).crops)) {
    const cell = Number(key);
    const b = cropAt(g, cell);
    if (b && (!block || b.id === block)) out.push(cell);
  }
  return out;
}

/**
 * Placed blocks that are also objects (a block with `object`: bed, storage, torch...).
 * Each gets an object entity on its tile, with uid "blk:<cell>", streamed in and out by
 * distance like world spawns (in within OPEN.activeRadius, out beyond OPEN.despawnRadius)
 * and removed when its block is mined. Beds use the open core's bed implementation.
 * Storage boxes keep their contents in SurvivalData.boxes by cell.
 */
import { OPEN } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import { takeItem } from "../../logic/items";
import { spawnObject, type ObjectImpl } from "../../objects";
import { room } from "../core";
import { scache, sv, type SurvivalCache } from "./data";
import { blockAtCell, cellX, cellY } from "./layer";

const UID = "blk:";

/** Create the object of the placed block at a cell now (if the entity cap allows). */
export function spawnPlacedObject(g: Game, cell: number): Entity | null {
  const k = scache(g);
  const cur = k.objects.get(cell);
  if (cur && !cur.gone) return cur;
  const b = blockAtCell(g, cell);
  if (!b?.object || room(g) <= 0) return null;
  const e = spawnObject(g, { uid: `${UID}${cell}`, kind: "object", ref: b.id, objectType: b.object, x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5 });
  if (e && b.light) e.light = Math.max(e.light, 4);
  k.objects.set(cell, e);
  return e;
}

/** After a load: find the live entities of placed objects (they were saved with the state). */
export function indexObjects(g: Game, k: SurvivalCache): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || !e.uid?.startsWith(UID)) continue;
    const cell = +e.uid.slice(UID.length);
    if (k.objects.has(cell)) k.objects.set(cell, e);
    else g.remove(e);
  }
}

/** Every OPEN.streamEvery ticks: placed objects near the player in, far ones out. */
export function streamObjects(g: Game): void {
  const d = sv(g);
  if (--d.objT > 0) return;
  d.objT = OPEN.streamEvery;
  const k = scache(g);
  if (!k.objects.size || !g.area.open) return;
  const p = g.player;
  const IN = OPEN.activeRadius * OPEN.activeRadius;
  const OUT = OPEN.despawnRadius * OPEN.despawnRadius;
  // In edit order (saved), not map order, so a loaded game streams exactly as the original.
  const edits = d.edits;
  for (let i = 0; i < edits.length; i += 3) {
    const cell = edits[i]!;
    if (!k.objects.has(cell)) continue;
    const e = k.objects.get(cell);
    const dd = (cellX(g, cell) + 0.5 - p.x) ** 2 + (cellY(g, cell) + 0.5 - p.y) ** 2;
    if (e && !e.gone) {
      if (dd > OUT) {
        g.remove(e);
        k.objects.set(cell, null);
      }
    } else if (dd <= IN) spawnPlacedObject(g, cell);
  }
}

/** The cell of a placed object's entity, or -1. */
export function objectCell(e: Entity): number {
  return e.uid?.startsWith(UID) ? +e.uid.slice(UID.length) : -1;
}

/* ---------------------------------------------------------------- storage */

export const STORAGE_OBJECT: ObjectImpl = {
  init(_g, e) {
    setAnim(e, "idle");
  },
  canUse: (_g, e) => objectCell(e) >= 0,
  use(g, e) {
    const cell = objectCell(e);
    if (cell < 0) return;
    const d = sv(g);
    d.box = cell;
    d.boxes[cell] ??= {};
    const s = g.d.state;
    s.mode = "menu";
    if (s.open) s.open.menu = "inventory";
    g.emit({ t: "object", id: e.id, ref: e.ref, type: e.variant, state: "open", x: e.x, y: e.y });
  },
};

/** The storage UI command: move n of an item into the open box (n > 0) or out of it (n < 0). */
export function storageMove(g: Game, item: string, n: number): boolean {
  const d = sv(g);
  if (d.box < 0 || g.d.state.mode !== "menu") return false;
  const box = (d.boxes[d.box] ??= {});
  if (n > 0) {
    const moved = takeItem(g, item, Math.floor(n));
    if (moved > 0) box[item] = (box[item] ?? 0) + moved;
  } else if (n < 0) {
    const out = Math.min(box[item] ?? 0, Math.floor(-n));
    if (out <= 0) return true;
    box[item]! -= out;
    if (!box[item]) delete box[item];
    addRaw(g, item, out);
  }
  return true;
}

/**
 * Put items back into the inventory as they were taken out (no pickup effects, no currency
 * multiplier): storage contents coming out of a box.
 */
export function addRaw(g: Game, item: string, n: number, at?: { x: number; y: number }): void {
  if (n <= 0) return;
  const inv = g.d.state.player.inventory;
  inv[item] = (inv[item] ?? 0) + n;
  const p = at ?? g.player;
  g.emit({ t: "pickup", item, n, x: p.x, y: p.y });
}

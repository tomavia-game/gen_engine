/**
 * Getting out of vehicles: where a body can stand beside one, and the crew (driver
 * and passengers) leaving it. A crew is a list of "ped:<id>" and "enemy:<id>"
 * entries, not live entities, so a full car costs one entity until it is unloaded.
 */
import { Flag } from "@gen/spec";
import type { Entity } from "../../entity";
import { setFlag, Team } from "../../entity";
import type { Game } from "../../game";
import { spawnEnemy } from "../../spawn";
import { blocks, MASK } from "../../world/grid";
import { scaleToDistrict } from "../core";
import { statsOf } from "./entity";
import { panicPed, spawnPed } from "./peds";

/** Can a body of this size and mask stand with its centre at (x, y)? */
export function standOk(g: Game, x: number, y: number, w: number, h: number, mask: number): boolean {
  const a = g.area;
  if (x - w / 2 < 0 || y - h / 2 < 0 || x + w / 2 >= a.w || y + h / 2 >= a.h) return false;
  for (let ty = Math.floor(y - h / 2); ty <= Math.floor(y + h / 2 - 1e-4); ty++)
    for (let tx = Math.floor(x - w / 2); tx <= Math.floor(x + w / 2 - 1e-4); tx++) if (blocks(g.grid.at(tx, ty), mask)) return false;
  return true;
}

/**
 * The nearest free spot beside a vehicle for a body of size w x h: left side, right
 * side, behind, ahead, the corners, then a widening search so nobody is ever trapped
 * (a boat in open water lands its rider on the nearest shore). Null only when there is
 * no standable tile within `maxR` tiles.
 */
export function exitSpot(g: Game, v: Entity, w: number, h: number, mask: number, maxR = 16, avoid: { x: number; y: number }[] = []): { x: number; y: number } | null {
  const st = statsOf(g, v);
  const hx = Math.cos(v.dir);
  const hy = Math.sin(v.dir);
  // Outside both the drawn body and the square collider.
  const side = Math.max(st.wid, v.w) / 2 + Math.max(w, h) / 2 + 0.15;
  const end = Math.max(st.len, v.w) / 2 + Math.max(w, h) / 2 + 0.15;
  // Right of the heading is (-hy, hx) with y down; the left door first.
  const cands = [
    [hy * side, -hx * side], [-hy * side, hx * side], [-hx * end, -hy * end], [hx * end, hy * end],
    [hy * side - hx * end * 0.7, -hx * side - hy * end * 0.7], [-hy * side - hx * end * 0.7, hx * side - hy * end * 0.7],
  ];
  const clearOfVehicle = (x: number, y: number) => Math.abs(x - v.x) >= (v.w + w) / 2 - 0.05 || Math.abs(y - v.y) >= (v.h + h) / 2 - 0.05;
  const free = (x: number, y: number) => clearOfVehicle(x, y) && standOk(g, x, y, w, h, mask) && !avoid.some((a) => (a.x - x) ** 2 + (a.y - y) ** 2 < 0.5);
  for (const [dx, dy] of cands) {
    const x = v.x + dx!;
    const y = v.y + dy!;
    if (free(x, y)) return { x, y };
  }
  // Rings of tile centres around the vehicle, nearest first.
  const cx = Math.floor(v.x);
  const cy = Math.floor(v.y);
  for (let r = 1; r <= maxR; r++) {
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        const px = x + 0.5;
        const py = y + 0.5;
        if (!free(px, py)) continue;
        const d = (px - v.x) ** 2 + (py - v.y) ** 2;
        if (d < bd) (bd = d), (best = { x: px, y: py });
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Everyone inside gets out beside the vehicle: pedestrians run from the player,
 * enemies come out fighting (district-scaled). The vehicle is left without a driver.
 */
export function unloadCrew(g: Game, v: Entity): Entity[] {
  const out: Entity[] = [];
  const crew = (v.ai.crew as string[] | undefined) ?? [];
  const taken: { x: number; y: number }[] = [{ x: g.player.x, y: g.player.y }];
  for (const c of crew) {
    const [kind, ref] = c.split(":") as [string, string];
    const at = exitSpot(g, v, 0.8, 0.6, MASK.walker, 6, taken);
    if (!at) continue;
    taken.push(at);
    let e: Entity | null = null;
    if (kind === "enemy") {
      e = spawnEnemy(g, ref, at.x, at.y, true);
      if (e) {
        scaleToDistrict(g, e);
        e.ai.fromVehicle = v.id;
      }
    } else if (kind === "ped") {
      e = spawnPed(g, ref, at.x, at.y);
      if (e) panicPed(g, e, g.player.x, g.player.y);
    }
    if (e) out.push(e);
  }
  v.ai.crew = [];
  if (v.ai.drv === "ai") v.ai.drv = "";
  v.ai.c = { m: "park" };
  setFlag(v, Flag.Driving, v.ai.drv === "player");
  if (v.team === Team.Hostile) {
    v.team = Team.Neutral;
    v.flags &= ~Flag.Hostile;
  }
  return out;
}

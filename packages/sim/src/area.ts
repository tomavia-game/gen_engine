/**
 * Area loading: builds the grid, spatial hash and room lookup, instantiates
 * spawns (skipping ones the area memory says are gone) and places the player.
 */
import type { Spawn } from "@gen/spec";
import type { Entity } from "./entity";
import type { Game } from "./game";
import { Grid } from "./world/grid";
import { Spatial } from "./world/spatial";
import { spawnBoss } from "./boss/machine";
import { spawnEnemy, spawnNpc, spawnPickup, spawnPlayer } from "./spawn";
import { restoreObject, spawnObject } from "./objects";
import { openLoad } from "./open/systems";

export function memory(g: Game, areaId: string) {
  return (g.d.areas[areaId] ??= { gone: [], objs: {}, tiles: {}, visited: false });
}

export function loadArea(g: Game, areaId: string, anchor: string, pos: { x: number; y: number } | null, initial = false, fromSave = false): void {
  const area = g.world.areas[areaId];
  if (!area) throw new Error(`sim: area "${areaId}" missing from world`);
  g.area = area;
  const mem = memory(g, areaId);
  if (!fromSave) mem.woke = [];
  g.grid = new Grid(area, mem.tiles);
  g.spatial = new Spatial(area.w, area.h);
  g.roomGrid = new Int16Array(area.w * area.h).fill(-1);
  area.rooms.forEach((r, i) => {
    const x0 = Math.max(0, Math.floor(r.rect.x));
    const y0 = Math.max(0, Math.floor(r.rect.y));
    const x1 = Math.min(area.w, Math.ceil(r.rect.x + r.rect.w));
    const y1 = Math.min(area.h, Math.ceil(r.rect.y + r.rect.h));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.roomGrid[y * area.w + x] = i;
  });
  const list = g.d.state.entities as Entity[];
  if (fromSave) {
    g.platforms = list.filter((e) => e.obj?.platform);
    for (const e of list) if (e.kind === "object") restoreObject(g, e);
    openLoad(g, true);
    return;
  }
  // Clear the previous area's entities (the player persists).
  let j = 0;
  for (const e of list) {
    if (e.kind === "player" || e.ai.persist) list[j++] = e;
    else g.byId.delete(e.id);
  }
  list.length = j;
  g.platforms = [];
  g.d.sealed = [];
  g.d.bossId = 0;
  g.d.state.boss = null;
  const s = g.d.state;
  s.areaId = areaId;
  s.lighting = area.lighting;
  s.weather = area.weather;
  if (!initial) g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });

  const at = pos ?? area.anchors[anchor] ?? area.anchors.start ?? Object.values(area.anchors)[0] ?? { x: area.w / 2, y: area.h / 2 };
  if (!g.player) g.player = spawnPlayer(g, at.x, at.y);
  const p = g.player;
  p.x = at.x;
  p.y = at.y;
  p.vx = p.vy = 0;
  p.room = g.roomOf(p.x, g.side ? p.y - 0.01 : p.y);
  g.d.pl.safeX = p.x;
  g.d.pl.safeY = p.y;

  // An open area streams its spawns by distance (S1 core, through openLoad); others spawn everything now.
  if (!area.open) {
    for (const sp of area.spawns) {
      // A boss held back until the waves are done (worldgen top/arena.ts, #68) is there on a later visit.
      if ((sp.dormant && !(sp.kind === "boss" && mem.objs.waves?.done)) || mem.gone.includes(sp.uid)) continue;
      spawnFrom(g, sp, false);
    }
  }
  mem.visited = true;
  openLoad(g, false);
}

/** Instantiate one world spawn. `woken` marks dormant spawns brought in by ambush, waves or rules. */
export function spawnFrom(g: Game, sp: Spawn, woken: boolean): Entity | null {
  let e: Entity | null = null;
  switch (sp.kind) {
    case "enemy":
      e = spawnEnemy(g, sp.ref, sp.x, sp.y, true);
      break;
    case "boss":
      e = spawnBoss(g, sp.ref, sp.x, sp.y);
      break;
    case "npc":
      e = spawnNpc(g, sp.ref, sp.x, sp.y);
      break;
    case "pickup":
      e = spawnPickup(g, sp.ref, sp.x, sp.y, 1);
      break;
    case "object":
      e = spawnObject(g, sp);
      break;
  }
  if (e) {
    e.uid = sp.uid;
    if (sp.room) e.room = sp.room;
    if (woken) e.ai.woken = true;
  }
  return e;
}

export function roomAt(g: Game, x: number, y: number): string {
  const a = g.area;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= a.w || cy >= a.h) return "";
  const i = g.roomGrid[cy * a.w + cx]!;
  return i >= 0 ? a.rooms[i]!.id : "";
}

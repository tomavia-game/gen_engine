/** Where a mission run starts: the plan's injection and a spot beside the giver (playtest.ts, escape.ts). */
import { Tile, type Area, type BuiltWorld, type GameSpec, type Injection } from "@gen/spec";
import type { MissionStart } from "../../open/plan";

/** A free walkable tile next to a point (not the point's own cell), for placing the bot beside a giver. */
export function besidePoint(area: Area, x: number, y: number): { x: number; y: number } {
  const free = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < area.w && cy < area.h && area.tiles[cy * area.w + cx] === Tile.Empty;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  for (let r = 1; r <= 4; r++) {
    // Prefer straight neighbours (south first: doors face the street), then diagonals.
    for (const [dx, dy] of [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r]] as const) {
      if (free(x0 + dx, y0 + dy)) return { x: x0 + dx + 0.5, y: y0 + dy + 0.5 };
    }
  }
  return { x, y };
}

/** Where a mission's start is placed: beside its giver, or on its place. */
export function startPlacement(spec: GameSpec, world: BuiltWorld, start: MissionStart): { area: string; pos: { x: number; y: number } } | null {
  for (const [id, a] of Object.entries(world.areas)) {
    if (start.giver) {
      const s = a.spawns.find((sp) => sp.kind === "npc" && sp.ref === start.giver);
      if (s) return { area: id, pos: besidePoint(a, s.x, s.y) };
    }
  }
  if (start.at) {
    for (const [id, a] of Object.entries(world.areas)) {
      const p = a.anchors[start.at] ?? a.anchors[`door:${start.at}`];
      if (p) return { area: id, pos: besidePoint(a, p.x, p.y + 2) };
    }
  }
  void spec;
  return null;
}

/** The plan's injection for a mission start (a copy: the run adds where to stand). */
export function startInjection(_spec: GameSpec, start: MissionStart): Injection {
  return { ...start.injection, items: { ...(start.injection.items ?? {}) } };
}

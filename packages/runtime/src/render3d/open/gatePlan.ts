/**
 * Where the locked crossings of an open area are and whether each is open, as
 * plain data: the 3D renderer draws them (gates.ts) and the HUD's map and
 * minimap mark the locked ones. No three.js.
 */
import { Tile, type Area, type Block, type EntityView } from "@gen/spec";

export interface GatePlan {
  kind: "bridge" | "door" | "seal";
  /** Footprint in tiles (a seal's is its cluster's bounding box). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Bridges: the leaves hinge across this axis ("x": the road runs along x). */
  axis: "x" | "y";
  /** Seal walls: the tiles of the wall, to tell when it is broken. */
  cells: number[];
  /** What opens a gate door (W1's `props.gate`). */
  gate?: { kind: string; ref: string; n: number };
}

/** The gates of an open area: gate doors (bridges over water, locked doors) and seal walls. */
export function planGates(area: Area, blockDef: (b: number) => Block | undefined): GatePlan[] {
  const out: GatePlan[] = [];
  const W = area.w;
  for (const s of area.spawns) {
    if (!s.props?.gate || (s.objectType ?? s.ref) !== "door") continue;
    const w = s.props.w ?? 1, h = s.props.h ?? 1;
    const x = s.x - w / 2, y = s.y - h / 2;
    // A gate door three rows deep over a channel is a lifting bridge (W1): the road runs along its short side.
    let water = 0, n = 0;
    for (let ty = Math.floor(y) - 1; ty <= Math.floor(y + h); ty++)
      for (let tx = Math.floor(x) - 1; tx <= Math.floor(x + w); tx++) {
        if (tx < 0 || ty < 0 || tx >= W || ty >= area.h) continue;
        n++;
        if (area.tiles[ty * W + tx] === Tile.Water) water++;
      }
    const bridge = w * h >= 6 && water > 0;
    out.push({ kind: bridge ? "bridge" : "door", x, y, w, h, axis: w <= h ? "x" : "y", cells: [], gate: s.props.gate });
  }
  // Seal walls: connected tiles of seal blocks.
  const seen = new Uint8Array(W * area.h);
  for (let i = 0; i < W * area.h; i++) {
    if (seen[i] || blockDef(area.open!.block[i] ?? 0)?.kind !== "seal") continue;
    const cells: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      cells.push(c);
      const cx = c % W, cy = Math.floor(c / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= area.h) continue;
        const j = ny * W + nx;
        if (!seen[j] && blockDef(area.open!.block[j] ?? 0)?.kind === "seal") {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    let x0 = W, y0 = area.h, x1 = 0, y1 = 0;
    for (const c of cells) {
      x0 = Math.min(x0, c % W);
      y0 = Math.min(y0, Math.floor(c / W));
      x1 = Math.max(x1, (c % W) + 1);
      y1 = Math.max(y1, Math.floor(c / W) + 1);
    }
    out.push({ kind: "seal", x: x0, y: y0, w: x1 - x0, h: y1 - y0, axis: "x", cells });
  }
  return out;
}

/**
 * Whether a gate door is open, from the door entity standing in its footprint, or failing that
 * (streamed out) from the flag that opens it; null when neither says.
 */
export function doorOpen(g: GatePlan, entities: readonly EntityView[], flags?: Record<string, boolean>): boolean | null {
  for (const e of entities) {
    if (e.kind !== "object" || e.variant !== "door") continue;
    if (e.x < g.x - 0.25 || e.x > g.x + g.w + 0.25 || e.y < g.y - 0.25 || e.y > g.y + g.h + 0.25) continue;
    return e.anim === "open";
  }
  if (g.gate?.kind === "flag" && flags) return !!flags[g.gate.ref];
  return null;
}

const cache = new WeakMap<Area, GatePlan[]>();

/** planGates, once per area. */
export function gatesOf(area: Area, blockDef: (b: number) => Block | undefined): GatePlan[] {
  let g = cache.get(area);
  if (!g) cache.set(area, (g = planGates(area, blockDef)));
  return g;
}

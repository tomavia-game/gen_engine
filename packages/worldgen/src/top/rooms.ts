/**
 * Room shapes and interiors for top-view rooms. Doors always sit at the
 * middle of an edge and a two-cell cross through the centre stays clear, so a
 * room is always crossable whatever its shape or furniture; floor pockets that
 * obstacles cut off are filled back in.
 */
import { Tile } from "@gen/spec";
import type { Rect, TopKit } from "./kit";

export type Shape = "rect" | "cut" | "round" | "cross" | "ell";
export type Interior = "none" | "pillars" | "low" | "pits" | "water" | "rubble" | "spikes";

export function carveRoom(kit: TopKit, r: Rect, shape: Shape): void {
  const cx = r.x + (r.w - 1) / 2, cy = r.y + (r.h - 1) / 2;
  const qx = Math.floor(r.w / 2) - 2, qy = Math.floor(r.h / 2) - 2;
  const corner = kit.rng.int(0, 3);
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
      let inside = true;
      if (shape === "cut") inside = dx / (r.w / 2) + dy / (r.h / 2) <= 1.55;
      else if (shape === "round") inside = (dx / (r.w / 2 + 0.3)) ** 2 + (dy / (r.h / 2 + 0.3)) ** 2 <= 1.05;
      else if (shape === "cross") inside = dx <= r.w / 4 + 0.5 || dy <= r.h / 4 + 0.5;
      else if (shape === "ell") {
        const right = x > cx, down = y > cy;
        const q = (right ? 1 : 0) + (down ? 2 : 0);
        inside = !(q === corner && dx > 1.5 && dy > 1.5 && dx <= qx + 2 && dy <= qy + 2 && (right ? x >= r.x + r.w - 1 - qx : x <= r.x + qx) && (down ? y >= r.y + r.h - 1 - qy : y <= r.y + qy));
      }
      if (inside) kit.carve(x, y);
    }
}

/** Obstacles in the four quadrants, never on the centre cross. */
export function furnishRoom(kit: TopKit, r: Rect, style: Interior): void {
  if (style === "none") return;
  const b = kit.b;
  const rng = kit.rng;
  const cx = Math.floor(r.x + r.w / 2), cy = Math.floor(r.y + r.h / 2);
  const clear = (x: number, y: number) => Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1 || Math.abs(x + 0.5 - (r.x + r.w / 2)) < 1.5 || kit.keep.has(y * kit.w + x);
  const setIf = (x: number, y: number, t: number) => {
    if (x <= r.x || y <= r.y || x >= r.x + r.w - 1 || y >= r.y + r.h - 1) return;
    if (clear(x, y) || !kit.isFloor(x, y)) return;
    b.set(x, y, t);
  };
  const quads = [
    { x0: r.x + 1, y0: r.y + 1, x1: cx - 2, y1: cy - 2 },
    { x0: cx + 2, y0: r.y + 1, x1: r.x + r.w - 2, y1: cy - 2 },
    { x0: r.x + 1, y0: cy + 2, x1: cx - 2, y1: r.y + r.h - 2 },
    { x0: cx + 2, y0: cy + 2, x1: r.x + r.w - 2, y1: r.y + r.h - 2 },
  ];
  const sym = rng.chance(0.6);
  const proto = { ax: rng.range(0.25, 0.75), ay: rng.range(0.25, 0.75) };
  quads.forEach((q, i) => {
    if (q.x1 - q.x0 < 1 || q.y1 - q.y0 < 1) return;
    // Mirror placement across quadrants for symmetric rooms.
    const fx = sym ? (i % 2 ? 1 - proto.ax : proto.ax) : rng.range(0.2, 0.8);
    const fy = sym ? (i < 2 ? proto.ay : 1 - proto.ay) : rng.range(0.2, 0.8);
    const px = Math.round(q.x0 + (q.x1 - q.x0) * fx), py = Math.round(q.y0 + (q.y1 - q.y0) * fy);
    switch (style) {
      case "pillars":
        setIf(px, py, Tile.Solid); setIf(px + 1, py, Tile.Solid); setIf(px, py + 1, Tile.Solid); setIf(px + 1, py + 1, Tile.Solid);
        break;
      case "low": {
        const horiz = rng.chance(0.5);
        for (let k = -1; k <= 1; k++) setIf(px + (horiz ? k : 0), py + (horiz ? 0 : k), Tile.Low);
        break;
      }
      case "pits":
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) setIf(px + dx, py + dy, Tile.Pit);
        break;
      case "water":
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dy) < 2 || rng.chance(0.4)) setIf(px + dx, py + dy, Tile.Water);
        break;
      case "rubble":
        setIf(px, py, Tile.Solid);
        if (rng.chance(0.5)) setIf(px + rng.sign(), py, Tile.Low);
        break;
      case "spikes":
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) setIf(px + dx, py + dy, Tile.Hazard);
        break;
    }
  });
}

/** Fill floor cells that cannot be reached from (sx, sy) inside a rect, so nothing spawns in a sealed pocket. */
export function fillPockets(kit: TopKit, r: Rect, sx: number, sy: number): void {
  const b = kit.b;
  const seen = new Set<number>();
  const q = [[sx, sy]];
  const inR = (x: number, y: number) => x >= r.x - 1 && y >= r.y - 1 && x <= r.x + r.w && y <= r.y + r.h;
  const pass = (x: number, y: number) => { const t = b.get(x, y); return t === Tile.Empty || t === Tile.Hazard || t === Tile.Breakable; };
  while (q.length) {
    const [x, y] = q.pop()!;
    const k = y! * kit.w + x!;
    if (seen.has(k) || !inR(x!, y!) || !pass(x!, y!)) continue;
    seen.add(k);
    q.push([x! + 1, y!], [x! - 1, y!], [x!, y! + 1], [x!, y! - 1]);
  }
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) if (b.get(x, y) === Tile.Empty && !seen.has(y * kit.w + x)) b.set(x, y, Tile.Solid);
}

export function centre(r: Rect): { x: number; y: number } {
  return { x: Math.floor(r.x + r.w / 2), y: Math.floor(r.y + r.h / 2) };
}

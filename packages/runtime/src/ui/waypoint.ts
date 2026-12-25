export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface WaypointInput {
  target: Point & { visible: boolean };
  origin: Point | null;
  width: number;
  height: number;
  insets: Insets;
  margin?: number;
}

export type WaypointPlacement =
  | { mode: "on"; x: number; y: number }
  | { mode: "edge"; x: number; y: number; angle: number };

export function placeWaypoint(i: WaypointInput): WaypointPlacement {
  const { target: t, width: w, height: h, insets } = i;
  const m = i.margin ?? 8;
  if (t.visible && t.x >= m && t.x <= w - m && t.y >= m && t.y <= h - m) return { mode: "on", x: t.x, y: t.y };

  const x0 = Math.min(insets.left, w / 2), x1 = Math.max(w - insets.right, w / 2);
  const y0 = Math.min(insets.top, h / 2), y1 = Math.max(h - insets.bottom, h / 2);
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const o = i.origin ?? { x: w / 2, y: h / 2 };
  const ox = clamp(o.x, x0, x1);
  const oy = clamp(o.y, y0, y1);
  let dx = t.x - ox;
  let dy = t.y - oy;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    dx = 0;
    dy = -1;
  }
  let s = Infinity;
  if (dx > 0) s = Math.min(s, (x1 - ox) / dx);
  if (dx < 0) s = Math.min(s, (x0 - ox) / dx);
  if (dy > 0) s = Math.min(s, (y1 - oy) / dy);
  if (dy < 0) s = Math.min(s, (y0 - oy) / dy);
  if (!Number.isFinite(s) || s < 0) s = 0;
  return { mode: "edge", x: clamp(ox + dx * s, x0, x1), y: clamp(oy + dy * s, y0, y1), angle: Math.atan2(dy, dx) };
}

export function formatDistance(tiles: number): string {
  const d = Math.max(0, tiles);
  const n = d < 10 ? Math.max(1, Math.round(d)) : d < 50 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10;
  return `${n} m`;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Extent {
  left: number;
  right: number;
  up: number;
  down: number;
}

const DODGE_TRIES = 96;

export const labelText = (label: string): string => label.charAt(0).toUpperCase() + label.slice(1);

export function hitOf(q: Point, ext: Extent, avoid: readonly Rect[], pad = 0): Rect | undefined {
  return avoid.find((r) =>
    q.x + ext.right > r.left - pad && q.x - ext.left < r.right + pad && q.y + ext.down > r.top - pad && q.y - ext.up < r.bottom + pad);
}

export function dodge(p: Point, ext: Extent, avoid: readonly Rect[], bounds: Rect, pad = 6): Point {
  const hits = (q: Point) => hitOf(q, ext, avoid, pad);
  const inBounds = (o: Point) => o.x >= bounds.left && o.x <= bounds.right && o.y >= bounds.top && o.y <= bounds.bottom;
  if (!hits(p)) return p;
  const far = (o: Point) => Math.hypot(o.x - p.x, o.y - p.y);
  const seen = new Set<string>();
  const open: Point[] = [p];
  for (let tries = 0; tries < DODGE_TRIES && open.length; tries++) {
    open.sort((a, b) => far(a) - far(b));
    const cur = open.shift()!;
    const hit = hits(cur);
    if (!hit) return cur;
    for (const o of [
      { x: cur.x, y: hit.bottom + pad + ext.up },
      { x: cur.x, y: hit.top - pad - ext.down },
      { x: hit.left - pad - ext.right, y: cur.y },
      { x: hit.right + pad + ext.left, y: cur.y },
    ]) {
      const key = `${Math.round(o.x)},${Math.round(o.y)}`;
      if (!inBounds(o) || seen.has(key)) continue;
      seen.add(key);
      open.push(o);
    }
  }
  return p;
}

export const PIN_CLEAR = 0.15;

export function pinAnchorY(ty: number, th: number, view: "side" | "top", drawnTop: number | null | undefined): number {
  const fallback = ty - (view === "side" ? th : th * 0.5);
  if (drawnTop == null || !Number.isFinite(drawnTop)) return fallback;
  return Math.min(fallback, drawnTop - PIN_CLEAR);
}

export function nearFade(tiles: number, near = 1.5, far = 3.5): number {
  if (tiles <= near) return 0;
  if (tiles >= far) return 1;
  return (tiles - near) / (far - near);
}

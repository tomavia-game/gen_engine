import { Tile, tileAt, type Area } from "@gen/spec";
import * as THREE from "three";

export interface Spot {
  x: number;
  y: number;
}
export type ToScreen = (x: number, y: number, h: number) => { x: number; y: number; px: number } | null;

export interface Readable {
  path: number;
  dimmest: number;
  edge: number;
  hero: number;
  cells: number;
}

export function screen2d(cam: { left: number; top: number; ppt: number }): ToScreen {
  return (x, y) => ({ x: (x - cam.left) * cam.ppt, y: (y - cam.top) * cam.ppt, px: cam.ppt });
}

export function screen3d(cam: THREE.Camera, w: number, h: number): ToScreen {
  const v = new THREE.Vector3(), at = (x: number, y: number, z: number) => {
    v.set(x, z, y).project(cam);
    return v.z > 1 ? null : { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };
  return (x, y, z) => {
    const a = at(x, y, z), b = at(x + 0.5, y, z);
    return a && b ? { ...a, px: Math.abs(b.x - a.x) * 2 } : null;
  };
}

const solid = (a: Area, x: number, y: number) => tileAt(a, x, y) === Tile.Solid;

export function measure(img: ImageData, scale: number, area: Area, hero: Spot, to: ToScreen, raised: number): Readable {
  const luma = (sx: number, sy: number, half: number): number | null => {
    const x0 = Math.floor((sx - half) * scale), y0 = Math.floor((sy - half) * scale), n = Math.max(2, Math.floor(half * 2 * scale));
    if (x0 < 0 || y0 < 0 || x0 + n >= img.width || y0 + n >= img.height) return null;
    let s = 0;
    for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) {
      const i = (y * img.width + x) * 4;
      s += (0.299 * img.data[i]! + 0.587 * img.data[i + 1]! + 0.114 * img.data[i + 2]!) / 255;
    }
    return s / (n * n);
  };
  const side = area.view === "side", hx = Math.floor(hero.x), hy = Math.floor(hero.y), walk: number[] = [], wall: number[] = [];
  for (let y = hy - 5; y <= hy + 5; y++) for (let x = hx - 6; x <= hx + 6; x++) {
    if (x < 1 || y < 1 || x >= area.w - 1 || y >= area.h - 1) continue;
    const far = Math.hypot(x + 0.5 - hero.x, y + 0.5 - hero.y);
    if (far > 6.5 || far < 1) continue;
    const blocked = solid(area, x, y), up = solid(area, x, y - 1), p = to(x + 0.5, y + 0.5, blocked ? raised : 0);
    if (!p) continue;
    if (side) {
      if (blocked && !up) {
        const top = to(x + 0.5, y + 0.16, 0)!, air = to(x + 0.5, y - 0.35, 0)!, a = luma(top.x, top.y, p.px * 0.12), b = luma(air.x, air.y, p.px * 0.12);
        if (a !== null && b !== null) walk.push(a), wall.push(b);
      }
      continue;
    }
    if (blocked && ![-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => !solid(area, x + dx, y + dy)))) continue;
    if (!blocked && raised && solid(area, x, y + 1)) continue;
    const v = luma(p.x, p.y, p.px * 0.32);
    if (v !== null) (blocked ? wall : walk).push(v);
  }
  walk.sort((a, b) => a - b);
  wall.sort((a, b) => a - b);
  const mid = (l: number[], q = 0.5) => (l.length ? l[Math.min(l.length - 1, Math.floor(l.length * q))]! : 0);
  const body = to(hero.x, hero.y, side ? 0 : raised ? 0.8 : 0)!, cy = body.y - (raised ? 0 : side ? 0 : body.px * 0.7), box = (hw: number, hh: number, skip: number, f: (l: number) => void) => {
    for (let y = Math.floor((cy - hh) * scale); y < (cy + hh) * scale; y += 2) for (let x = Math.floor((body.x - hw) * scale); x < (body.x + hw) * scale; x += 2) {
      if (x < 0 || y < 0 || x >= img.width || y >= img.height || Math.abs(x / scale - body.x) < skip) continue;
      const i = (y * img.width + x) * 4;
      f((0.299 * img.data[i]! + 0.587 * img.data[i + 1]! + 0.114 * img.data[i + 2]!) / 255);
    }
  };
  const around: number[] = [];
  box(body.px * 1.1, body.px * 0.7, body.px * 0.6, (l) => around.push(l));
  around.sort((p, q) => p - q);
  const back = mid(around);
  let differ = 0, all = 0;
  box(body.px * 0.34, body.px * 0.75, 0, (l) => (all++, Math.abs(l - back) > 0.14 && differ++));
  const own = all ? differ / all : 0;
  const round = (n: number) => +n.toFixed(3);
  return { path: round(mid(walk)), dimmest: round(mid(walk, 0.1)), edge: round(wall.length ? Math.abs(mid(walk) - mid(wall)) : 1), hero: round(own), cells: walk.length };
}

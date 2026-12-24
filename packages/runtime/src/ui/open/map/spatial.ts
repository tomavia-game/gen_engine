import { NAV_ATTR, type NavHandler } from "../../nav";
import type { NavAction } from "../../../input/bindings";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const STEP: Partial<Record<NavAction, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const CONE = 2.4;
const DRIFT = 1.8;

export function stepOf(n: NavAction): readonly [number, number] | null {
  return STEP[n] ?? null;
}

export function nearestToward<T extends Box>(boxes: readonly T[], from: Box, dir: readonly [number, number]): T | null {
  const fx = from.x + from.w / 2, fy = from.y + from.h / 2;
  let best: T | null = null;
  let score = Infinity;
  for (const b of boxes) {
    const dx = b.x + b.w / 2 - fx, dy = b.y + b.h / 2 - fy;
    const along = dx * dir[0] + dy * dir[1];
    const across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
    if (along < 4 || across > along * CONE) continue;
    const s = along + across * DRIFT;
    if (s < score) {
      score = s;
      best = b;
    }
  }
  return best;
}

export function spatialNav(root: () => HTMLElement | null, o: { moved(): void; edge(dir: readonly [number, number]): void }): NavHandler {
  return (n) => {
    const dir = stepOf(n);
    const el = root();
    if (!dir || !el) return false;
    const items = Array.from(el.querySelectorAll<HTMLElement>(`[${NAV_ATTR}]`)).filter((x) => x.getAttribute("aria-disabled") !== "true");
    const cur = document.activeElement as HTMLElement | null;
    const here = cur && el.contains(cur) ? cur.getBoundingClientRect() : el.getBoundingClientRect();
    const boxes = items.filter((x) => x !== cur).map((x) => {
      const r = x.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, el: x };
    });
    const from = cur && el.contains(cur) ? { x: here.left, y: here.top, w: here.width, h: here.height } : { x: here.left + here.width / 2, y: here.top + here.height / 2, w: 0, h: 0 };
    const next = nearestToward(boxes, from, dir);
    if (next) {
      next.el.focus({ preventScroll: true });
      o.moved();
    } else o.edge(dir);
    return true;
  };
}

export function columnNav(root: () => HTMLElement | null, moved: () => void): NavHandler {
  return (n) => {
    const dir = stepOf(n);
    const el = root();
    if (!dir || !el) return false;
    const cols = new Map<string, HTMLElement[]>();
    for (const host of Array.from(el.querySelectorAll<HTMLElement>("[data-gm-col]"))) {
      const key = host.dataset.gmCol!;
      const items = Array.from(host.querySelectorAll<HTMLElement>(`[${NAV_ATTR}]`)).filter((x) => x.getAttribute("aria-disabled") !== "true");
      if (items.length) cols.set(key, [...(cols.get(key) ?? []), ...items]);
    }
    const keys = [...cols.keys()].sort();
    if (!keys.length) return true;
    const cur = document.activeElement as HTMLElement | null;
    const at = keys.findIndex((k) => cols.get(k)!.includes(cur!));
    const here = at < 0 ? cols.get(keys[0]!)! : cols.get(keys[at]!)!;
    let next: HTMLElement | undefined;
    if (at < 0) next = here[0];
    else if (dir[1]) next = here[(here.indexOf(cur!) + dir[1] + here.length) % here.length];
    else {
      const to = cols.get(keys[at + dir[0]] ?? "");
      const y = cur!.getBoundingClientRect();
      const mid = y.top + y.height / 2;
      next = to?.reduce((best, x) => {
        const r = x.getBoundingClientRect(), b = best.getBoundingClientRect();
        return Math.abs(r.top + r.height / 2 - mid) < Math.abs(b.top + b.height / 2 - mid) ? x : best;
      });
    }
    if (next && next !== cur) {
      next.focus({ preventScroll: true });
      next.scrollIntoView?.({ block: "nearest" });
      moved();
    }
    return true;
  };
}

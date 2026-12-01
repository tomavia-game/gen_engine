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

export type Purpose = "combat" | "boss" | "treasure" | "calm" | "hazard" | "plain";

/**
 * Interiors with a purpose. All patterns keep the centre cross (and so every
 * mid-edge door) clear and are mirror-symmetric where a fight happens, so
 * there are lanes to kite through and cover on both sides.
 */
export function furnishPurpose(kit: TopKit, r: Rect, purpose: Purpose): void {
  const b = kit.b;
  const rng = kit.rng;
  const cx = Math.floor(r.x + r.w / 2), cy = Math.floor(r.y + r.h / 2);
  const inner = (x: number, y: number) => x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1;
  const onCross = (x: number, y: number) => Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1;
  const put = (x: number, y: number, t: number) => {
    if (!inner(x, y) || onCross(x, y) || kit.keep.has(y * kit.w + x) || !kit.isFloor(x, y)) return;
    b.set(x, y, t);
  };
  /** Place in all four mirrored quadrants. */
  const mirror = (dx: number, dy: number, t: number) => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(cx + sx * dx - (sx < 0 ? 1 : 0), cy + sy * dy - (sy < 0 ? 1 : 0), t); };
  const hw = Math.floor(r.w / 2) - 1, hh = Math.floor(r.h / 2) - 1;
  if (purpose === "combat") {
    // Big halls layer two patterns; small rooms take one.
    const first = rng.int(0, 3);
    const layers = r.w * r.h >= 150 ? [first, (first + rng.int(1, 3)) % 4] : [first];
    for (const pattern of layers) {
    if (pattern === 0) {
      // Four 2x2 pillars at the thirds: cover with lanes all round.
      const px = Math.max(2, Math.floor(hw * 0.55)), py = Math.max(2, Math.floor(hh * 0.55));
      for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) mirror(px + a!, py + c!, Tile.Solid);
    } else if (pattern === 1) {
      // Low walls flanking the centre: shoot over, walk round.
      for (let k = 0; k < Math.min(4, hh - 1); k++) mirror(Math.max(2, Math.floor(hw * 0.6)), 2 + k, Tile.Low);
      for (let k = 0; k < Math.min(3, hw - 2); k++) mirror(3 + k, Math.max(2, hh - 1), Tile.Low);
    } else if (pattern === 2) {
      // A colonnade down each long side.
      for (let k = 2; k <= hw - 1; k += 2) mirror(k, Math.max(2, hh - 1), Tile.Solid);
    } else {
      // Pits in the corners and a pillar pair: watch your footing.
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) mirror(hw - 1 - a, hh - 1 - c, Tile.Pit);
      mirror(Math.max(2, Math.floor(hw / 2)), 2, Tile.Solid);
    }
    }
  } else if (purpose === "boss") {
    // A ring of 2x2 pillars around an open floor, braziers in the corners, a dais at the back.
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / n;
      const x = Math.round(cx + Math.cos(a) * hw * 0.7), y = Math.round(cy + Math.sin(a) * hh * 0.68);
      put(x, y, Tile.Solid);
      if (r.w >= 20) { put(x + 1, y, Tile.Solid); put(x, y + 1, Tile.Solid); put(x + 1, y + 1, Tile.Solid); }
    }
    b.deco("structure", cx + 0.5, r.y + 1.4, "back", { scale: 1.3 });
    for (const [x, y] of [[r.x + 1.5, r.y + 1.5], [r.x + r.w - 1.5, r.y + 1.5], [r.x + 1.5, r.y + r.h - 1.5], [r.x + r.w - 1.5, r.y + r.h - 1.5]])
      b.deco("light", x!, y!, "mid", { light: { r: 5, color: "#ff9a4a" }, scale: 1.1 });
  } else if (purpose === "treasure") {
    // Two pillars frame the reward at the back of the room; lights either side.
    put(cx - 3, r.y + 2, Tile.Solid);
    put(cx + 2, r.y + 2, Tile.Solid);
    b.deco("light", cx - 2.5, r.y + 1.6, "mid", { light: { r: 3.5, color: "#ffe08a" } });
    b.deco("light", cx + 3.5, r.y + 1.6, "mid", { light: { r: 3.5, color: "#ffe08a" } });
    b.deco("structure", cx + 0.5, r.y + 1.2, "back", { scale: 0.8 });
  } else if (purpose === "hazard") {
    for (let y = r.y + 2; y < r.y + r.h - 2; y += 2) for (let x = r.x + 2; x < r.x + r.w - 2; x++) if ((x + y) % 4 !== 0) put(x, y, Tile.Hazard);
  } else if (purpose === "calm") {
    b.deco("furniture", r.x + 2, r.y + 1.6, "mid");
    b.deco("furniture", r.x + r.w - 2, r.y + 1.6, "mid", { flip: true });
    b.deco("light", cx + 0.5, r.y + 1.2, "back", { light: { r: 5, color: "#ffc874" } });
  } else {
    furnishRoom(kit, r, rng.pick(["pillars", "low", "rubble", "water", "none"] as Interior[]));
  }
}

/** Shallow alcoves cut into the long walls, away from the mid-edge doors. */
export function alcoves(kit: TopKit, r: Rect): void {
  const rng = kit.rng;
  for (const side of [-1, 1]) {
    if (!rng.chance(0.6)) continue;
    const y = side < 0 ? r.y - 1 : r.y + r.h;
    for (const fx of [0.22, 0.78]) {
      const x = Math.floor(r.x + r.w * fx);
      if (!kit.isFloor(x, side < 0 ? r.y : r.y + r.h - 1) || !kit.isFloor(x + 1, side < 0 ? r.y : r.y + r.h - 1)) continue;
      if (kit.b.get(x, y + side) !== Tile.Solid || kit.b.get(x + 1, y + side) !== Tile.Solid) continue;
      kit.carve(x, y);
      kit.carve(x + 1, y);
      kit.b.deco(rng.chance(0.5) ? "container" : "light", x + 1, y + 0.5, "mid", rng.chance(0.5) ? {} : { light: { r: 3, color: "#ffb35c" } });
    }
  }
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

import { SCARS, Tile } from "@gen/spec";
import { chest } from "./top";
import { at, attempt, free, put, type Sketch } from "./sketch";

type Cell = [number, number];
const holds = (t: number) => t === Tile.Solid || t === Tile.OneWay;

const air = (s: Sketch, x: number, y: number) => at(s, x, y) === Tile.Empty && free(s, x, y);
const rock = (s: Sketch, x: number, y: number) => at(s, x, y) === Tile.Solid && free(s, x, y) && x >= 2 && y >= 2 && x < s.area.w - 2 && y < s.area.h - 2;
const still = (s: Sketch, x: number, y: number) => at(s, x, y) === Tile.Solid && y < s.area.h - 1;

function grounds(s: Sketch, ok: (x: number, y: number) => boolean): Cell[] {
  const { w, h } = s.area;
  const out: Cell[] = [];
  for (let y = 4; y < h - 2; y++) for (let x = 3; x < w - 3; x++) if (holds(at(s, x, y)) && air(s, x, y - 1) && air(s, x, y - 2) && ok(x, y)) out.push([x, y]);
  return s.rng.shuffle(out);
}

function tryAll(s: Sketch, list: Cell[], proofs: number, propose: (c: Cell) => boolean): boolean {
  let left = proofs;
  for (const c of list) {
    if (left <= 0) return false;
    let asked = false;
    if (attempt(s, () => (asked = propose(c)))) return true;
    if (asked) left--;
  }
  return false;
}

export function nook(s: Sketch, item: string): boolean {
  const D = SCARS.nookDepth;
  const fits = (x: number, y: number, dir: number) => {
    for (let k = 1; k <= D; k++) for (const r of [1, 2, 3]) if (!rock(s, x + dir * k, y - r)) return false;
    for (let k = 1; k <= D + 1; k++) if (!still(s, x + dir * k, y) || at(s, x + dir * k, y - 4) !== Tile.Solid) return false;
    return [1, 2, 3].every((r) => at(s, x + dir * (D + 1), y - r) === Tile.Solid) && air(s, x, y - 3);
  };
  const side = (x: number, y: number) => ([1, -1] as const).find((d) => fits(x, y, d)) ?? 0;
  return tryAll(s, grounds(s, (x, y) => side(x, y) !== 0), SCARS.sideProofs, ([x, y]) => {
    const d = side(x, y);
    if (!d) return false;
    for (let k = 1; k <= D; k++) for (const r of [1, 2, 3]) put(s, x + d * k, y - r, Tile.Empty);
    hide(s, x + d * (D - 1), y, [x, y], item);
    return true;
  });
}

function hide(s: Sketch, x: number, y: number, host: Cell, item: string): void {
  s.opens.push({ what: "secret", x: x + 0.5, y });
  const uid = `s:${s.id}:${s.spawns.length}`;
  chest(s, x + 0.5, y, item);
  s.hosts.set(uid, { x: host[0] + 0.5, y: host[1] });
}

export function cellar(s: Sketch, item: string): boolean {
  const W = SCARS.cellarWidth, D = SCARS.cellarDepth;
  const fits = (x: number, y: number, dir: number) => {
    for (const k of [-1, 0, 1]) if (at(s, x + k, y) !== Tile.Solid || !air(s, x + k, y - 1)) return false;
    for (let r = 0; r < D + 2; r++) for (let k = -1; k <= W; k++) if (r > 0 && !rock(s, x + dir * k, y + r)) return false;
    return free(s, x, y);
  };
  const side = (x: number, y: number) => ([1, -1] as const).find((d) => fits(x, y, d)) ?? 0;
  return tryAll(s, grounds(s, (x, y) => side(x, y) !== 0), SCARS.sideProofs, ([x, y]) => {
    const d = side(x, y);
    if (!d) return false;
    for (let r = 0; r <= D; r++) put(s, x, y + r, Tile.Ladder);
    for (let k = 1; k < W; k++) for (const r of [0, 1, 2]) put(s, x + d * k, y + D - r, Tile.Empty);
    hide(s, x + d * (W - 1), y + D + 1, [x, y], item);
    return true;
  });
}

export function vine(s: Sketch): boolean {
  const drop = (x: number, y: number, d: number) => {
    let r = y;
    while (r - y <= SCARS.vineMax && air(s, x + d, r)) r++;
    return at(s, x + d, r) === Tile.Solid && r - y >= SCARS.vineMin && r - y <= SCARS.vineMax && air(s, x + d, y - 1) && air(s, x + d, y - 2) ? r : 0;
  };
  const side = (x: number, y: number) => ([1, -1] as const).find((d) => drop(x, y, d)) ?? 0;
  return tryAll(s, grounds(s, (x, y) => side(x, y) !== 0), SCARS.sideProofs, ([x, y]) => {
    const d = side(x, y);
    const end = d && drop(x, y, d);
    if (!end) return false;
    for (let r = y; r < end; r++) put(s, x + d, r, Tile.Ladder);
    s.opens.push({ what: "way", x: x + d + 0.5, y });
    return true;
  });
}

export function bridge(s: Sketch): boolean {
  const span = (x: number, y: number) => {
    if (!air(s, x + 1, y)) return 0;
    let k = 1;
    while (k <= SCARS.bridgeMax && air(s, x + k, y) && air(s, x + k, y - 1) && air(s, x + k, y - 2)) k++;
    return k > 2 && k <= SCARS.bridgeMax && holds(at(s, x + k, y)) && air(s, x + k, y - 1) ? k : 0;
  };
  return tryAll(s, grounds(s, (x, y) => span(x, y) > 0), SCARS.sideProofs, ([x, y]) => {
    const n = span(x, y);
    if (!n) return false;
    for (let k = 1; k < n; k++) put(s, x + k, y, Tile.OneWay);
    s.opens.push({ what: "way", x: x + n / 2, y });
    return true;
  });
}

export function heaps(s: Sketch, n: number, tile: number): void {
  const flat = (x: number, y: number) => [-3, -2, -1, 0, 1, 2, 3, 4].every((k) => at(s, x + k, y) === Tile.Solid && [1, 2, 3, 4, 5].every((r) => at(s, x + k, y - r) === Tile.Empty)) && [0, 1].every((k) => [1, 2].every((r) => free(s, x + k, y - r)));
  for (let i = 0; i < n; i++) {
    if (!tryAll(s, grounds(s, flat), 2, ([x, y]) => {
      if (!flat(x, y)) return false;
      put(s, x, y - 1, tile);
      put(s, x + 1, y - 1, tile);
      return true;
    })) return;
  }
}

export function puddles(s: Sketch, n: number): void {
  const flat = (x: number, y: number, w: number) => {
    for (let k = -2; k < w + 2; k++) if (at(s, x + k, y) !== Tile.Solid || at(s, x + k, y + 1) !== Tile.Solid || !air(s, x + k, y - 1) || !air(s, x + k, y - 2) || !air(s, x + k, y - 3)) return false;
    for (let k = 0; k < w; k++) if (!free(s, x + k, y)) return false;
    return true;
  };
  for (let i = 0; i < n; i++) {
    const w = s.rng.int(2, 3);
    if (!tryAll(s, grounds(s, (x, y) => flat(x, y, w)), 2, ([x, y]) => {
      if (!flat(x, y, w)) return false;
      for (let k = 0; k < w; k++) put(s, x + k, y, Tile.Water);
      return true;
    })) return;
  }
}

export function crumble(s: Sketch, n: number): void {
  const run = (x: number, y: number) => {
    if (at(s, x, y) !== Tile.OneWay || at(s, x - 1, y) === Tile.OneWay) return 0;
    let k = 0;
    while (at(s, x + k, y) === Tile.OneWay) {
      if (!free(s, x + k, y)) return 0;
      k++;
    }
    return k;
  };
  for (let i = 0; i < n; i++) {
    if (!tryAll(s, grounds(s, (x, y) => run(x, y) > 0), 2, ([x, y]) => {
      const k = run(x, y);
      if (!k) return false;
      for (let q = 0; q < k; q++) put(s, x + q, y, Tile.Empty);
      s.closes.push({ what: "way", x: x + k / 2, y });
      return true;
    })) return;
  }
}

export function loft(s: Sketch, item: string): boolean {
  const roomy = (x: number, y: number, rise: number) => [0, 1, 2].every((k) => at(s, x + k, y) === Tile.Solid && Array.from({ length: rise + 3 }, (_, r) => r + 1).every((r) => air(s, x + k, y - r)));
  return [3, 2].some((rise) => tryAll(s, grounds(s, (x, y) => roomy(x, y, rise)), SCARS.sideProofs, ([x, y]) => {
    if (!roomy(x, y, rise)) return false;
    for (const k of [0, 1, 2]) put(s, x + k, y - rise, Tile.OneWay);
    hide(s, x + 1, y - rise, [x, y], item);
    return true;
  }));
}

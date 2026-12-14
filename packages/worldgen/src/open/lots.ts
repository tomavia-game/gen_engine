/**
 * Lots and buildings: every urban block (a BSP leaf) is either built up along
 * its street frontage, or kept open as a plaza or a park. Buildings are Solid
 * footprints recorded as `Building`s with floors by style and density; each
 * gets a door on its street side. Low density turns more blocks into parks.
 * Harbours get piers out into the water and container yards by the quay.
 */
import { OPEN, Tile, slot, type Landmark } from "@gen/spec";
import { S, dist, type District, type OpenGen } from "./gen";
import { siteNeed } from "./need";
import { styleOf, type UrbanStyle } from "./styles";

export interface Lot {
  b: number;
  d: number;
  door: { x: number; y: number };
  front: { x: number; y: number };
  used: boolean;
}

const PARK_CHANCE = [0, 0.32, 0.2, 0.1, 0.05, 0.02];

export function buildLots(g: OpenGen): Lot[] {
  const lots: Lot[] = [];
  for (const d of g.districts) {
    const st = styleOf(d).urban;
    if (!st) continue;
    const rng = g.rng.fork("lots", d.id);
    const leaves = g.leaves.filter((l) => l.d === d.idx && l.w >= 6 && l.h >= 6);
    // Open blocks reserved for points of interest that are squares or parks, nearest the centre first.
    const lms = d.region.landmarks.filter((l: Landmark) => { const n = siteNeed(g, d, l); return n === "plaza" || n === "park"; });
    const taken = new Set<number>();
    for (const l of lms) {
      let bi = -1, bs = -Infinity;
      leaves.forEach((lf, k) => {
        if (taken.has(k) || landShare(g, d, lf) < 0.7) return;
        const cx = lf.x + lf.w / 2, cy = lf.y + lf.h / 2;
        let s = -dist(cx, cy, d.cx, d.cy) * 0.5 + Math.min(lf.w, lf.h);
        for (const o of g.openLeaves) if (o.d === d.idx) s += Math.min(60, dist(cx, cy, o.x + o.w / 2, o.y + o.h / 2)) * 0.6;
        if (s > bs) { bs = s; bi = k; }
      });
      if (bi < 0) continue;
      taken.add(bi);
      const lf = leaves[bi]!;
      g.openLeaves.push({ ...lf, kind: siteNeed(g, d, l) as "plaza" | "park", for: l.id });
    }
    const density = d.region.district?.density ?? 3;
    leaves.forEach((lf, k) => {
      if (taken.has(k)) return;
      if (landShare(g, d, lf) < 0.35) return;
      if (rng.chance(PARK_CHANCE[density] ?? 0.1) || landShare(g, d, lf) < 0.6) {
        g.openLeaves.push({ ...lf, kind: d.style === "downtown" || d.style === "oldtown" ? (rng.chance(0.5) ? "plaza" : "park") : "park" });
        return;
      }
      if (d.style === "harbor" && nearWater(g, lf, 8) && rng.chance(0.6)) { containerYard(g, d, lf, rng); return; }
      buildLeaf(g, d, lf, st, density, rng, lots);
    });
    for (const o of g.openLeaves) if (o.d === d.idx) (o.kind === "plaza" ? plaza : park)(g, d, o, rng.fork("open", o.x, o.y));
  }
  return lots;
}

/** Share of a leaf that is buildable land of its district. */
function landShare(g: OpenGen, d: District, r: { x: number; y: number; w: number; h: number }): number {
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (g.inner(x, y) && g.owner[y * g.N + x] === d.idx && g.tile[y * g.N + x] === Tile.Empty) n++;
  return n / (r.w * r.h);
}

function nearWater(g: OpenGen, r: { x: number; y: number; w: number; h: number }, m: number): boolean {
  for (let y = r.y - m; y < r.y + r.h + m; y += 2) for (let x = r.x - m; x < r.x + r.w + m; x += 2) if (g.inside(x, y) && g.tile[y * g.N + x] === Tile.Water && g.inner(x, y)) return true;
  return false;
}

function free(g: OpenGen, d: District, x: number, y: number, w: number, h: number, gap: number): boolean {
  for (let yy = y - gap; yy < y + h + gap; yy++)
    for (let xx = x - gap; xx < x + w + gap; xx++) {
      if (!g.inner(xx, yy)) return false;
      const i = yy * g.N + xx;
      const inFoot = xx >= x && yy >= y && xx < x + w && yy < y + h;
      if (inFoot) {
        if (g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.keep[i] || (g.surf[i] !== S.Ground && g.surf[i] !== S.Yard)) return false;
      } else if (g.surf[i] === S.Building) return false;
    }
  return true;
}

function placeBuilding(g: OpenGen, d: District, x: number, y: number, w: number, h: number, floors: number, door: { x: number; y: number }, front: { x: number; y: number }, lots: Lot[]): void {
  const { N } = g;
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g.setSolid(yy * N + xx, S.Building);
  g.buildings.push({ rect: { x, y, w, h }, floors, facade: slot.terrain(d.region.biome, "facade"), roof: slot.terrain(d.region.biome, "roof") });
  lots.push({ b: g.buildings.length - 1, d: d.idx, door, front, used: false });
  // A short walk from the door to the sidewalk across any front yard.
  let fx = front.x, fy = front.y;
  const sx = Math.sign(front.x - door.x), sy = Math.sign(front.y - door.y);
  for (let k = 0; k < 4; k++) {
    if (!g.inner(fx, fy)) break;
    const i = fy * N + fx;
    if (g.surf[i] === S.Sidewalk || g.surf[i] === S.Road || g.tile[i] !== Tile.Empty) break;
    g.surf[i] = S.Sidewalk;
    g.keep[i] = 1;
    fx += sx; fy += sy;
  }
  if (g.inner(front.x, front.y)) g.keep[front.y * N + front.x] = 1;
}

/** Buildings along each street side of a block, the rest of the block as yards or courtyards. */
function buildLeaf(g: OpenGen, d: District, lf: { x: number; y: number; w: number; h: number }, st: UrbanStyle, density: number, rng: ReturnType<OpenGen["rng"]["fork"]>, lots: Lot[]): void {
  const { N } = g;
  const floorsFor = () => {
    const [lo, hi] = st.floors;
    const t = Math.min(1, Math.max(0, (density - 1) / 4 + rng.range(-0.35, 0.35)));
    return Math.max(1, Math.min(12, Math.round(lo + (hi - lo) * t)));
  };
  const x0 = lf.x + 1, y0 = lf.y + 1, x1 = lf.x + lf.w - 1, y1 = lf.y + lf.h - 1;
  const iw = x1 - x0, ih = y1 - y0;
  // Downtown: a whole small block can be one tower.
  if (d.style === "downtown" && iw <= 16 && ih <= 16 && rng.chance(0.35) && free(g, d, x0, y0, iw, ih, 0)) {
    const side = streetSide(g, lf);
    if (side) {
      const door = side === "n" ? { x: x0 + (iw >> 1), y: y0 } : side === "s" ? { x: x0 + (iw >> 1), y: y1 - 1 } : side === "w" ? { x: x0, y: y0 + (ih >> 1) } : { x: x1 - 1, y: y0 + (ih >> 1) };
      const front = { x: door.x + (side === "w" ? -1 : side === "e" ? 1 : 0), y: door.y + (side === "n" ? -1 : side === "s" ? 1 : 0) };
      placeBuilding(g, d, x0, y0, iw, ih, Math.min(12, floorsFor() + 3), door, front, lots);
      return;
    }
  }
  const maxDepthNS = Math.floor((ih - 2 * st.yard) / 2) - (st.gap > 0 ? 1 : 0);
  const maxDepthWE = Math.floor((iw - 2 * st.yard) / 2) - (st.gap > 0 ? 1 : 0);
  for (const side of ["n", "s", "w", "e"] as const) {
    if (!hasStreet(g, lf, side)) continue;
    const horiz = side === "n" || side === "s";
    const span0 = horiz ? x0 : y0, span1 = horiz ? x1 : y1;
    const maxDepth = horiz ? maxDepthNS : maxDepthWE;
    if (maxDepth < 3) continue;
    let p = span0 + (st.gap > 0 ? 1 : 0);
    while (p + st.width[0] <= span1) {
      let w = rng.int(st.width[0], st.width[1]);
      if (span1 - (p + w) < st.width[0]) w = span1 - p - (st.gap > 0 ? 1 : 0);
      if (w < st.width[0] - 1) break;
      const depth = Math.min(maxDepth, rng.int(st.depth[0], st.depth[1]));
      let x: number, y: number, bw: number, bh: number;
      if (side === "n") { x = p; y = y0 + st.yard; bw = w; bh = depth; }
      else if (side === "s") { x = p; y = y1 - st.yard - depth; bw = w; bh = depth; }
      else if (side === "w") { x = x0 + st.yard; y = p; bw = depth; bh = w; }
      else { x = x1 - st.yard - depth; y = p; bw = depth; bh = w; }
      if (free(g, d, x, y, bw, bh, st.gap > 0 ? 1 : 0)) {
        const mid = Math.floor(w / 2);
        const door = side === "n" ? { x: x + mid, y } : side === "s" ? { x: x + mid, y: y + bh - 1 } : side === "w" ? { x, y: y + mid } : { x: x + bw - 1, y: y + mid };
        const front = { x: door.x + (side === "w" ? -1 : side === "e" ? 1 : 0), y: door.y + (side === "n" ? -1 : side === "s" ? 1 : 0) };
        // A door must face a street through the yard; skip lots whose front is not open.
        const fi = front.y * N + front.x;
        if (g.inner(front.x, front.y) && g.tile[fi] === Tile.Empty) placeBuilding(g, d, x, y, bw, bh, floorsFor(), door, front, lots);
      }
      p += w + st.gap;
    }
  }
  // What is left: yards (green in suburbs and villages, paved lots elsewhere), fenced in industrial blocks.
  const yardSurf = d.style === "residential" || d.style === "village" ? S.Yard : S.Plaza;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = y * N + x;
      if (!g.inner(x, y) || g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.surf[i] !== S.Ground) continue;
      g.surf[i] = yardSurf;
    }
  // Working yards fill with stacks: containers by the water, crates and pallets inland.
  if (d.style === "harbor" || d.style === "industrial") stacks(g, d, lf, rng, d.style === "harbor" ? 0.7 : 0.45);
  if (st.fence) fenceYard(g, d, lf, rng);
}

/** Which side of a leaf faces a street at its midpoint, preferring north and south. */
function streetSide(g: OpenGen, lf: { x: number; y: number; w: number; h: number }): "n" | "s" | "w" | "e" | undefined {
  for (const s of ["s", "n", "w", "e"] as const) if (hasStreet(g, lf, s)) return s;
  return undefined;
}

/** A leaf side borders a street when most of the row just outside it is road or sidewalk. */
function hasStreet(g: OpenGen, lf: { x: number; y: number; w: number; h: number }, side: "n" | "s" | "w" | "e"): boolean {
  let n = 0, tot = 0;
  const horiz = side === "n" || side === "s";
  const len = horiz ? lf.w : lf.h;
  for (let k = 1; k < len - 1; k++) {
    const x = horiz ? lf.x + k : side === "w" ? lf.x - 1 : lf.x + lf.w;
    const y = horiz ? (side === "n" ? lf.y - 1 : lf.y + lf.h) : lf.y + k;
    const x2 = horiz ? x : side === "w" ? lf.x : lf.x + lf.w - 1;
    const y2 = horiz ? (side === "n" ? lf.y : lf.y + lf.h - 1) : y;
    tot++;
    if (!g.inner(x, y)) continue;
    const s = g.surf[y * g.N + x]!, s2 = g.surf[y2 * g.N + x2]!;
    if (s === S.Road || s === S.Sidewalk || s === S.Path || s2 === S.Sidewalk) n++;
  }
  return tot > 0 && n / tot > 0.6;
}

function fenceYard(g: OpenGen, d: District, lf: { x: number; y: number; w: number; h: number }, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  // A low fence on the yard cells that touch a building's back, with gaps every few tiles.
  for (let y = lf.y + 2; y < lf.y + lf.h - 2; y++)
    for (let x = lf.x + 2; x < lf.x + lf.w - 2; x++) {
      const i = y * N + x;
      if (g.owner[i] !== d.idx || g.surf[i] !== S.Plaza || g.keep[i] || g.tile[i] !== Tile.Empty) continue;
      const edge = (x === lf.x + 2 || y === lf.y + 2 || x === lf.x + lf.w - 3 || y === lf.y + lf.h - 3);
      if (edge && (x + y) % 7 !== 0 && rng.chance(0.85)) { g.tile[i] = Tile.Low; g.surf[i] = S.Yard; }
    }
}

/** A paved quay yard with stacks of shipping containers. */
function containerYard(g: OpenGen, d: District, lf: { x: number; y: number; w: number; h: number }, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  for (let y = lf.y + 1; y < lf.y + lf.h - 1; y++)
    for (let x = lf.x + 1; x < lf.x + lf.w - 1; x++) {
      const i = y * N + x;
      if (g.inner(x, y) && g.owner[i] === d.idx && g.tile[i] === Tile.Empty && g.surf[i] === S.Ground) g.surf[i] = S.Plaza;
    }
  stacks(g, d, lf, rng, 0.8);
}

/**
 * Rows of container stacks (or crates and pallets inland) on the paved yard of a
 * block, with a walkway of at least two tiles between rows and around the edge.
 */
function stacks(g: OpenGen, d: District, lf: { x: number; y: number; w: number; h: number }, rng: ReturnType<OpenGen["rng"]["fork"]>, chance: number): void {
  const { N } = g;
  const ok = (x: number, y: number, w: number, h: number) => {
    for (let yy = y - 1; yy < y + h + 1; yy++)
      for (let xx = x - 1; xx < x + w + 1; xx++) {
        if (!g.inner(xx, yy)) return false;
        const i = yy * N + xx;
        const inside = xx >= x && yy >= y && xx < x + w && yy < y + h;
        if (inside && (g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.surf[i] !== S.Plaza || g.keep[i])) return false;
        if (!inside && (g.surf[i] === S.Building || g.tile[i] !== Tile.Empty)) return false;
      }
    return true;
  };
  for (let y = lf.y + 3; y + 2 <= lf.y + lf.h - 3; y += 5)
    for (let x = lf.x + 3; x + 4 <= lf.x + lf.w - 3; x += 1) {
      if (!rng.chance(chance)) { x += 3; continue; }
      const w = rng.int(4, 6);
      if (!ok(x, y, w, 2)) continue;
      for (let yy = y; yy < y + 2; yy++) for (let xx = x; xx < x + w; xx++) g.setSolid(yy * N + xx, S.Building);
      g.buildings.push({ rect: { x, y, w, h: 2 }, floors: rng.int(1, 2), facade: slot.prop(d.region.biome, "container"), roof: slot.prop(d.region.biome, "container") });
      x += w + 1;
    }
}

function plaza(g: OpenGen, d: District, o: { x: number; y: number; w: number; h: number }, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  for (let y = o.y + 1; y < o.y + o.h - 1; y++)
    for (let x = o.x + 1; x < o.x + o.w - 1; x++) {
      const i = y * N + x;
      if (g.inner(x, y) && g.owner[i] === d.idx && g.tile[i] === Tile.Empty && g.surf[i] === S.Ground) { g.surf[i] = S.Plaza; }
    }
  const cx = Math.floor(o.x + o.w / 2), cy = Math.floor(o.y + o.h / 2);
  // A fountain in the middle, benches and lamps around it.
  for (let y = cy - 1; y <= cy; y++) for (let x = cx - 1; x <= cx; x++) {
    const i = y * N + x;
    if (g.inner(x, y) && g.owner[i] === d.idx && g.tile[i] === Tile.Empty) { g.tile[i] = Tile.Water; g.surf[i] = S.Plaza; }
  }
  g.deco(slot.prop(d.region.biome, "structure"), cx, cy + 0.6, 6, { scale: 1.2 });
  for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4]] as const) g.deco(slot.prop(d.region.biome, "furniture"), cx + dx, cy + dy, 3);
  for (const [dx, dy] of [[-4, -4], [4, -4], [-4, 4], [4, 4]] as const) g.deco(slot.prop(d.region.biome, "light"), cx + dx, cy + dy, 4, { light: { r: 5, color: "#ffd27a" } });
  void rng;
}

function park(g: OpenGen, d: District, o: { x: number; y: number; w: number; h: number }, rng: ReturnType<OpenGen["rng"]["fork"]>): void {
  const { N } = g;
  const grass = "meadow";
  const cx = Math.floor(o.x + o.w / 2), cy = Math.floor(o.y + o.h / 2);
  for (let y = o.y + 1; y < o.y + o.h - 1; y++)
    for (let x = o.x + 1; x < o.x + o.w - 1; x++) {
      const i = y * N + x;
      if (!g.inner(x, y) || g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || g.surf[i] !== S.Ground) continue;
      g.surf[i] = x === cx || y === cy ? S.Path : S.Park;
      if (x === cx || y === cy) g.keep[i] = 1;
    }
  // A pond in big parks.
  const big = o.w >= 16 && o.h >= 16;
  const pr = big && rng.chance(0.5) ? rng.int(3, 4) : 0;
  const px = cx + (pr ? rng.pick([-1, 1]) * Math.floor(o.w / 4) : 0), py = cy + (pr ? rng.pick([-1, 1]) * Math.floor(o.h / 4) : 0);
  if (pr)
    for (let y = py - pr; y <= py + pr; y++)
      for (let x = px - pr; x <= px + pr; x++) {
        const i = y * N + x;
        if (g.inner(x, y) && g.surf[i] === S.Park && dist(x, y, px, py) <= pr) { g.tile[i] = Tile.Water; g.surf[i] = S.Water; g.elev[i] = Math.max(0, g.elev[i]! - 0.5); }
      }
  // Trees on a loose grid, never on the paths.
  for (let y = o.y + 2; y < o.y + o.h - 2; y += 3)
    for (let x = o.x + 2 + ((y >> 1) & 1); x < o.x + o.w - 2; x += 3) {
      const i = y * N + x;
      if (!g.inner(x, y) || g.surf[i] !== S.Park || g.tile[i] !== Tile.Empty || !rng.chance(0.45)) continue;
      if (Math.abs(x - cx) < 2 || Math.abs(y - cy) < 2) continue;
      g.tile[i] = Tile.Solid;
      g.deco(slot.prop(grass, "tall"), x + 0.5, y + 0.9, 5, { scale: rng.range(1, 1.4), sway: true });
    }
  g.deco(slot.prop(d.region.biome, "furniture"), cx + 1.5, cy + 1.5, 3);
  g.deco(slot.prop(d.region.biome, "light"), cx - 1.5, cy - 1.5, 4, { light: { r: 5, color: "#ffd27a" } });
}

/** Piers out into the water from a harbour or coastal town's shore. */
export function buildPiers(g: OpenGen): void {
  const { N } = g;
  for (const d of g.districts) {
    if (!d.urban || (d.region.district?.water !== "coast" && d.style !== "harbor") || !d.edges.length) continue;
    const rng = g.rng.fork("piers", d.id);
    for (const k of d.edges) {
      const dx = k === 1 ? 1 : k === 3 ? -1 : 0, dy = k === 0 ? -1 : k === 2 ? 1 : 0;
      const horiz = dy !== 0;
      const a0 = horiz ? d.x0 : d.y0, a1 = horiz ? d.x1 : d.y1;
      for (let a = a0 + 10 + rng.int(0, 6); a < a1 - 10; a += rng.int(16, 24)) {
        // Walk out from the district's centre line toward the edge until the water starts.
        let x = horiz ? a : Math.round(d.cx), y = horiz ? Math.round(d.cy) : a;
        let guard = 0;
        while (g.inner(x, y) && g.tile[y * N + x] !== Tile.Water && guard++ < N) { x += dx; y += dy; }
        if (!g.inner(x, y) || g.owner[y * N + x] !== d.idx) continue;
        const rx = x - dx, ry = y - dy;
        if (!g.inner(rx, ry) || g.tile[ry * N + rx] !== Tile.Empty || g.owner[ry * N + rx] !== d.idx) continue;
        const len = rng.int(9, 14);
        let ok = true;
        const cells: number[] = [];
        for (let s = 0; s < len && ok; s++)
          for (let w = -1; w <= 1; w++) {
            const px = x + dx * s + (horiz ? w : 0), py = y + dy * s + (horiz ? 0 : w);
            // A pier never reaches into an islands channel (it would bridge it).
            if (!g.inner(px, py) || g.surf[py * N + px] === S.Border || g.island?.[py * N + px]) { ok = false; break; }
            cells.push(py * N + px);
          }
        if (!ok) continue;
        for (const i of cells) { g.tile[i] = Tile.Empty; g.surf[i] = S.Pier; g.keep[i] = 1; g.elev[i] = 0.8; }
        g.piers.push({ d: d.idx, rx, ry, ex: x + dx * (len - 1), ey: y + dy * (len - 1), dx, dy });
      }
    }
  }
  void OPEN;
}

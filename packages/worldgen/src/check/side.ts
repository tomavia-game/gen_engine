/**
 * Side-view reachability: a search over standable surfaces using the same
 * conservative jump model the generators use (80% of the envelope), with arc
 * collision against the grid. Ladders, swimmable water, wall-jump shafts and
 * lifts are "climb" cells the player can move through freely.
 */
import { Tile, type Area, type Spawn } from "@gen/spec";
import { arcsOf, landingIndex, type Jumper } from "../physics";

export interface SideState {
  abilities: Set<string>;
  /** Doors (by uid) that are closed. */
  closed: Set<string>;
}

export interface Reach {
  /** Reachable stand cells: key y*w+x, meaning feet on row y in column x. */
  stand: Set<number>;
  climb: Set<number>;
  w: number;
}

const BODY_H = 2; // cells a standing body needs above its feet

export function sideReach(area: Area, j: Jumper, st: SideState, from: { x: number; y: number }): Reach {
  const { w, h } = area;
  const swim = st.abilities.has("swim");
  const pound = st.abilities.has("ground_pound");
  const walljump = st.abilities.has("wall_jump");

  // Cell classes.
  const blocked = new Uint8Array(w * h);
  const support = new Uint8Array(w * h); // 1 solid-ish, 2 one-way, 3 breakable
  const climbable = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const t = area.tiles[i]!;
      if (t === Tile.Solid) { blocked[i] = 1; support[i] = 1; }
      else if (t === Tile.OneWay) support[i] = 2;
      else if (t === Tile.Breakable) support[i] = 3; // body may pass: attacks break it sideways
      else if (t === Tile.Hazard) blocked[i] = 1;
      else if (t === Tile.Water) { if (swim) climbable[i] = 1; else blocked[i] = 1; }
      else if (t === Tile.Ladder) climbable[i] = 1;
    }
  for (const s of area.spawns) {
    if (s.kind !== "object") continue;
    const type = s.objectType ?? "";
    const pw = s.props?.w ?? 1;
    if (st.closed.has(s.uid)) {
      const ph = s.props?.h ?? 3;
      for (let yy = Math.round(s.y) - ph; yy < Math.round(s.y); yy++)
        for (let xx = Math.floor(s.x - pw / 2 + 0.01); xx < Math.ceil(s.x + pw / 2 - 0.01); xx++) if (xx >= 0 && yy >= 0 && xx < w && yy < h) blocked[yy * w + xx] = 1;
    }
    if (type === "moving_platform" || type === "falling_platform") {
      const path = s.props?.path ?? [{ x: s.x, y: s.y }];
      const xs = path.map((p) => p.x), ys = path.map((p) => p.y);
      const x0 = Math.floor(Math.min(...xs) - pw / 2 + 0.01), x1 = Math.ceil(Math.max(...xs) + pw / 2 - 0.01);
      const y0 = Math.round(Math.min(...ys)), y1 = Math.round(Math.max(...ys));
      if (y0 === y1) { for (let x = x0; x < x1; x++) if (x >= 0 && x < w && y0 >= 0 && y0 < h && !support[y0 * w + x]) support[y0 * w + x] = 2; }
      else for (let y = y0 - 2; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && x < w && y >= 0 && y < h && !blocked[y * w + x]) climbable[y * w + x] = 1;
    }
  }
  const free = (x: number, y: number) => x >= 0 && x < w && (y < 0 || (y < h && !blocked[y * w + x]));
  const sup = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h && support[y * w + x]! > 0;
  if (walljump) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!free(x, y)) continue;
        let l = 1; while (l <= 5 && free(x - l, y)) l++;
        let r = 1; while (r <= 5 && free(x + r, y)) r++;
        if (l <= 5 && r <= 5 && l + r - 1 <= 5) climbable[y * w + x] = 1;
      }
  }
  const standable = (x: number, y: number) => sup(x, y) && free(x, y - 1) && free(x, y - 2) && !(y - 1 >= 0 && area.tiles[(y - 1) * w + x] === Tile.Water && !swim);

  // Segments of stand cells per row.
  type Seg = { y: number; x0: number; x1: number; id: number };
  const segs: Seg[] = [];
  const segAt = new Int32Array(w * h).fill(-1);
  for (let y = BODY_H; y < h; y++) {
    let x = 0;
    while (x < w) {
      if (!standable(x, y)) { x++; continue; }
      const s: Seg = { y, x0: x, x1: x, id: segs.length };
      while (x < w && standable(x, y)) { segAt[y * w + x] = s.id; s.x1 = x; x++; }
      segs.push(s);
    }
  }

  const stand = new Set<number>();
  const climb = new Set<number>();
  const segDone = new Uint8Array(segs.length);
  const queue: number[] = []; // positive: segment id; negative: -(climb cell index + 1)
  const pushSeg = (id: number) => { if (id >= 0 && !segDone[id]) { segDone[id] = 1; queue.push(id); } };
  const pushClimb = (i: number) => { if (!climb.has(i)) { climb.add(i); queue.push(-(i + 1)); } };

  /** Fall straight down from (x, y) (y = body row) to the first support. */
  const fallFrom = (x: number, y: number, through = false) => {
    if (x < 0 || x >= w) return;
    let yy = through ? y + 1 : y;
    while (yy < h) {
      const i = yy * w + x;
      if (climbable[i] && !blocked[i]) { pushClimb(i); return; }
      const t = support[i];
      if (t === 1 || t === 2 || (t === 3 && !pound)) { pushSeg(segAt[i]!); return; }
      if (blocked[i]) return;
      yy++;
    }
  };

  // Start: the stand cell under the arrival point (search a little around it).
  const sx = Math.floor(from.x), sy = Math.round(from.y);
  let started = false;
  for (let r = 0; r < 4 && !started; r++)
    for (let dy = -r; dy <= r && !started; dy++)
      for (let dx = -r; dx <= r && !started; dx++) {
        const x = sx + dx, y = sy + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (segAt[y * w + x]! >= 0) { pushSeg(segAt[y * w + x]!); started = true; }
        else if (climbable[y * w + x]) { pushClimb(y * w + x); started = true; }
      }
  if (!started) fallFrom(sx, Math.max(0, sy - 1));

  const arcs = arcsOf(j);
  // Widest horizontal reach for each rise, ignoring obstacles: a cheap first filter.
  const reachFor = new Map<number, number>();
  const maxDx = (rise: number) => {
    let v = reachFor.get(rise);
    if (v === undefined) {
      v = -1;
      for (const a of arcs) for (const p of a.pts) if (p.h >= rise && p.x > v) v = p.x;
      reachFor.set(rise, v);
    }
    return v;
  };
  const maxUp = Math.ceil(j.H * (1 + (st.abilities.has("double_jump") ? 0.85 : 0))) + 1;
  const reachX = 18;

  /** Body box clear at feet (fx, fy) in world units. */
  const bodyClear = (fx: number, fy: number) => {
    const xa = Math.floor(fx - 0.35), xb = Math.floor(fx + 0.35);
    const ya = Math.floor(fy - 1.5), yb = Math.floor(fy - 0.01);
    // Breakables stop a jump: a floor only gives way to a ground pound, a wall to a hit first.
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if (!free(x, y) || (y >= 0 && y < h && support[y * w + x] === 3)) return false;
    return true;
  };

  const tryArc = (ax: number, ay: number, bx: number, by: number): boolean => {
    const dir = bx >= ax ? 1 : -1;
    const dx = Math.abs(bx - ax);
    const rise = ay - by;
    for (const a of arcs) {
      const li = landingIndex(a.pts, dx, rise);
      if (li < 0) continue;
      let ok = true;
      for (let i = 0; i <= li && ok; i++) {
        const p = a.pts[i]!;
        const fx = ax + 0.5 + dir * Math.min(p.x, dx);
        if (!bodyClear(fx, ay - p.h)) ok = false;
      }
      if (!ok) continue;
      // Settle straight down onto the landing cell.
      const top = ay - a.pts[li]!.h;
      for (let fy = top; fy < by && ok; fy += 0.5) if (!bodyClear(bx + 0.5, fy)) ok = false;
      if (ok) return true;
    }
    return false;
  };

  while (queue.length) {
    const q = queue.shift()!;
    if (q >= 0) {
      const s = segs[q]!;
      for (let x = s.x0; x <= s.x1; x++) stand.add(s.y * w + x);
      // Walk off either end, drop through one-ways, pound through breakables.
      for (const x of [s.x0 - 1, s.x1 + 1]) if (free(x, s.y - 1) && free(x, s.y - 2) && !sup(x, s.y)) fallFrom(x, s.y - 1);
      for (let x = s.x0; x <= s.x1; x++) {
        const t = support[s.y * w + x];
        if (t === 2 || (t === 3 && pound)) { fallFrom(x, s.y, true); }
        // Grab ladders, water, shafts and lifts within a hop.
        for (let dy = 1; dy <= Math.min(maxUp + 1, 6); dy++)
          for (const dx of [-1, 0, 1]) {
            const cx = x + dx, cy = s.y - dy;
            if (cx >= 0 && cx < w && cy >= 0 && climbable[cy * w + cx] && free(cx, cy)) pushClimb(cy * w + cx);
          }
        // Water or ladder under the feet.
        if (s.y < h && climbable[s.y * w + x]) pushClimb(s.y * w + x);
      }
      // Jumps to other segments.
      for (const t of segs) {
        if (segDone[t.id] || t.id === s.id) continue;
        if (s.y - t.y > maxUp + 1 || t.y - s.y > 30) continue;
        const gapL = t.x0 - s.x1, gapR = s.x0 - t.x1;
        if (gapL > reachX || gapR > reachX) continue;
        const gap = Math.max(0, gapL, gapR);
        const md = maxDx(s.y - t.y);
        if (md < 0 || gap > md + 0.5) continue;
        const takeoffs = new Set([s.x0, s.x1, clamp(t.x0 - 1, s.x0, s.x1), clamp(t.x1 + 1, s.x0, s.x1), clamp(t.x0, s.x0, s.x1), clamp(t.x1, s.x0, s.x1)]);
        const lands = new Set([t.x0, t.x1, clamp(s.x0, t.x0, t.x1), clamp(s.x1, t.x0, t.x1), clamp(s.x1 + 1, t.x0, t.x1), clamp(s.x0 - 1, t.x0, t.x1), clamp(s.x1 + 2, t.x0, t.x1), clamp(s.x0 - 2, t.x0, t.x1)]);
        let found = false;
        for (const ax of takeoffs) {
          for (const bx of lands) if (tryArc(ax, s.y, bx, t.y)) { found = true; break; }
          if (found) break;
        }
        if (found) pushSeg(t.id);
      }
    } else {
      const i = -q - 1;
      const x = i % w, y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (climbable[ny * w + nx] && free(nx, ny)) pushClimb(ny * w + nx);
      }
      // Step off onto nearby ground.
      for (let dy = -1; dy <= 3; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && segAt[ny * w + nx]! >= 0) pushSeg(segAt[ny * w + nx]!);
        }
      if (!climbable[Math.min(h - 1, y + 1) * w + x]) fallFrom(x, y + 1);
    }
  }
  return { stand, climb, w };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Can the player touch a point (feet-space x, y) from somewhere reachable? */
export function sideTouch(r: Reach, x: number, y: number, jumpH: number, far = false): boolean {
  const radius = far ? 7 : 1.6;
  for (const set of [r.stand, r.climb]) {
    for (const k of set) {
      const cx = (k % r.w) + 0.5, cy = Math.floor(k / r.w);
      const dx = Math.abs(cx - x);
      if (dx > radius) continue;
      const above = cy - y; // how far the point is above the feet
      if (far ? Math.hypot(dx, above) <= radius : above >= -1.2 && above <= jumpH + 1.6) return true;
    }
  }
  return false;
}

export function sideInSolid(area: Area, s: Spawn): boolean {
  const x = Math.floor(s.x), y = Math.floor(s.y - 0.5);
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return true;
  const t = area.tiles[y * area.w + x];
  return t === Tile.Solid || t === Tile.Breakable && s.kind !== "pickup" && s.kind !== "object";
}

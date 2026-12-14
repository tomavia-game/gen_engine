/**
 * Points of interest: a site for every landmark of every district, plus a door
 * for each special region (dungeon, arena, interior region) connected to a
 * district. In towns a landmark is a building on a street (its door faces the
 * street, avenues preferred), an open square or park, a spot on the road, or a
 * pier; in the wilds a clearing; a landmark that names a gate, bridge or cave
 * mouth stands at its district's sealed crossing. Landmarks with
 * `interior: true` and special regions get an entrance cell in their building:
 * an exit into the other area. Places in the home district cluster around home.
 */
import { NEEDS, OPEN_FAIR, Tile, slot, type Landmark, type Region } from "@gen/spec";
import { gateSpec } from "../layout";
import { S, dist, type District, type OpenGen, type Site } from "./gen";
import type { Lot } from "./lots";
import { isCrossingLandmark, landmarkWords, siteNeed } from "./need";
import { corridorTile } from "./seals";
import { specialDoorWays } from "./ways";

export interface SpecialDoor {
  region: Region;
  d: District;
  gate?: { kind: string; ref: string; n: number };
  host?: Landmark;
  site?: Site;
}

/** Special regions joined to districts, and which landmark (if any) hosts each one's door. Which district and gate: `specialDoorWays` (ways.ts), shared with verify. */
export function specialDoors(g: OpenGen): SpecialDoor[] {
  const out: SpecialDoor[] = [];
  const used = new Set<string>();
  for (const way of specialDoorWays(g.spec)) {
    const r = g.spec.regions.find((x) => x.id === way.region)!;
    const d = g.byId.get(g.spec.regions[way.district]!.id)!;
    const words = new Set(`${r.id.replace(/_/g, " ")} ${r.name}`.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && w !== "the"));
    let host: Landmark | undefined, bs = 1.5;
    for (const l of d.region.landmarks) {
      // A landmark with its own interior keeps its door for that interior: one door cannot lead to two places
      // (a warehouse hosting the way into the office tower had every visit end inside the warehouse).
      if (used.has(l.id) || l.id === g.spec.open?.home || l.interior) continue;
      const lw = landmarkWords(l).split(/[^a-z]+/);
      let s = lw.filter((w) => words.has(w)).length * 3;
      if (l.poi === "lair" && r.boss) s += 2;
      if (l.poi === "cave") s += 1;
      if (l.poi === "tower" && r.layout === "top_dungeon") s += 1;
      if (s > bs) { bs = s; host = l; }
    }
    if (host) used.add(host.id);
    out.push({ region: r, d, gate: gateSpec(way.gate), host });
  }
  return out;
}

export function placeSites(g: OpenGen, lots: Lot[], doors: SpecialDoor[], bdist: Int16Array): void {
  const home = g.spec.open?.home ?? "";
  const avenueDist = (x: number, y: number) => {
    let best = Infinity;
    for (const s of g.segs) if (s.kind === "avenue") best = Math.min(best, segPointDist(x, y, s));
    return best;
  };
  let gen = 0;
  const order = [...g.districts].sort((a, z) => (a.region.landmarks.some((l) => l.id === home) ? -1 : 0) - (z.region.landmarks.some((l) => l.id === home) ? -1 : 0));
  for (const d of order) {
    const rng = g.rng.fork("sites", d.id);
    const hostOf = new Map(doors.filter((x) => x.d === d && x.host).map((x) => [x.host!.id, x]));
    const lms = [...d.region.landmarks].sort((a, z) => (a.id === home ? -1 : z.id === home ? 1 : 0));
    const homeSite = () => g.sites.find((s) => s.id === home);
    for (const l of lms) {
      const door = hostOf.get(l.id);
      let need = siteNeed(g, d, l);
      if (door) need = d.urban ? "building" : "clearing";
      const entrance = !!door || !!l.interior;
      const site = placeOne(g, d, l.id, l.poi ?? "landmark", l.name, need, entrance, door?.region, lots, bdist, rng, avenueDist, l.id === home ? undefined : homeSite());
      if (site && door) door.site = site;
    }
    for (const sd of doors.filter((x) => x.d === d && !x.host)) {
      const kind = sd.region.boss ? "lair" : sd.region.layout === "top_dungeon" ? "tower" : "landmark";
      const site = placeOne(g, d, `poi_${++gen}`, kind, sd.region.name, d.urban ? "building" : "clearing", true, sd.region, lots, bdist, rng, avenueDist, undefined);
      if (site) { site.landmark = false; sd.site = site; }
    }
  }
}

function segPointDist(x: number, y: number, s: { ax: number; ay: number; bx: number; by: number }): number {
  const vx = s.bx - s.ax, vy = s.by - s.ay, l2 = vx * vx + vy * vy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / l2)) : 0;
  return dist(x, y, s.ax + vx * t, s.ay + vy * t);
}

function placeOne(
  g: OpenGen, d: District, id: string, kind: string, name: string, need: ReturnType<typeof siteNeed>, entrance: boolean, special: Region | undefined,
  lots: Lot[], bdist: Int16Array, rng: ReturnType<OpenGen["rng"]["fork"]>, avenueDist: (x: number, y: number) => number, near: Site | undefined,
): Site | undefined {
  const { N } = g;
  const others = g.sites.filter((s) => s.d === d.idx);
  const spread = (x: number, y: number) => others.reduce((m, s) => Math.min(m, dist(x, y, s.x, s.y)), 80);
  const add = (s: Omit<Site, "landmark">): Site => { const site = { ...s, landmark: true }; g.sites.push(site); return site; };

  if (need === "building") {
    let best: Lot | undefined, bs = -Infinity;
    for (const l of lots) {
      if (l.used || l.d !== d.idx) continue;
      if (kind === "fishing" && skyNear(g, l.front.x, l.front.y)) continue;
      const b = g.buildings[l.b]!;
      const fx = l.front.x + 0.5, fy = l.front.y + 0.5;
      let s = 0;
      s -= Math.min(12, avenueDist(fx, fy)) * 1.5;
      if (near) { const dd = dist(fx, fy, near.door.x, near.door.y); s -= dd < 10 ? 30 : Math.abs(dd - 22) * 0.8; }
      else if (id === g.spec.open?.home) s -= Math.abs(dist(fx, fy, d.cx, d.cy) - 18) * 0.6;
      else s += Math.min(50, spread(fx, fy)) * 0.8 - dist(fx, fy, d.cx, d.cy) * 0.1;
      if (entrance && (b.rect.w < 4 || b.rect.h < 4)) s -= 20;
      if (special) s += b.rect.w * b.rect.h * 0.2;
      s += rng.range(0, 2);
      if (s > bs) { bs = s; best = l; }
    }
    if (!best) return placeOne(g, d, id, kind, name, "plaza", entrance, special, lots, bdist, rng, avenueDist, near);
    best.used = true;
    const b = g.buildings[best.b]!;
    b.poi = id;
    if (special) b.floors = Math.max(b.floors, 10);
    if (kind === "tower") b.floors = 12;
    const site = add({ id, kind, name, d: d.idx, x: b.rect.x + b.rect.w / 2, y: b.rect.y + b.rect.h / 2, door: { x: best.front.x + 0.5, y: best.front.y + 0.5 }, building: best.b });
    if (entrance) openEntrance(g, site, best.door.x, best.door.y);
    g.deco(slot.landmark(id), site.door.x, site.door.y - 0.6, 9, { scale: 1.2 });
    return site;
  }

  if (need === "plaza" || need === "park") {
    const o = g.openLeaves.find((x) => x.for === id) ?? g.openLeaves.find((x) => x.d === d.idx && !x.for);
    if (!o) return placeOne(g, d, id, kind, name, "road", entrance, special, lots, bdist, rng, avenueDist, near);
    o.for = id;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    // The door is the middle of the side facing a street.
    const sides = [{ x: cx, y: o.y + 0.5 }, { x: cx, y: o.y + o.h - 0.5 }, { x: o.x + 0.5, y: cy }, { x: o.x + o.w - 0.5, y: cy }];
    let door = sides[0]!, bd = Infinity;
    for (const p of sides) {
      const i = Math.floor(p.y) * N + Math.floor(p.x);
      const ok = g.tile[i] === Tile.Empty;
      const dd = Math.min(...g.segs.filter((s) => s.kind !== "path").map((s) => segPointDist(p.x, p.y, s)), 99) + (ok ? 0 : 50);
      if (dd < bd) { bd = dd; door = p; }
    }
    const site = add({ id, kind, name, d: d.idx, x: cx, y: cy, door: { x: Math.floor(door.x) + 0.5, y: Math.floor(door.y) + 0.5 } });
    g.deco(slot.landmark(id), cx, cy - 2, 9, { scale: 1.8 });
    return site;
  }

  if (need === "road") {
    let best: { x: number; y: number } | undefined, bs = -Infinity;
    for (const s of g.segs) {
      if (s.kind === "path" || s.kind === "water") continue;
      for (const t of [0.25, 0.5, 0.75]) {
        const x = s.ax + (s.bx - s.ax) * t, y = s.ay + (s.by - s.ay) * t;
        const i = Math.floor(y) * N + Math.floor(x);
        if (!g.inner(Math.floor(x), Math.floor(y)) || g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty) continue;
        const sc = (s.kind === "avenue" ? 20 : 0) + Math.min(50, spread(x, y)) + rng.range(0, 3) - (near ? Math.abs(dist(x, y, near.door.x, near.door.y) - 25) : 0);
        if (sc > bs) { bs = sc; best = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }; }
      }
    }
    if (!best) return placeOne(g, d, id, kind, name, "clearing", entrance, special, lots, bdist, rng, avenueDist, near);
    const site = add({ id, kind, name, d: d.idx, x: best.x, y: best.y, door: best });
    g.deco(slot.landmark(id), best.x, best.y, 9, { scale: 1.2 });
    return site;
  }

  if (need === "pier" || need === "pierEnd") {
    const piers = g.piers.filter((p) => p.d === d.idx && !p.used);
    if (!piers.length) return placeOne(g, d, id, kind, name, "building", entrance, special, lots, bdist, rng, avenueDist, near);
    // Docks take a pier near the middle of the shore, lighthouses the far end of the outermost one.
    const p = need === "pier" ? piers[Math.floor(piers.length / 2)]! : piers[piers.length - 1]!;
    p.used = true;
    if (need === "pier") {
      const site = add({ id, kind, name, d: d.idx, x: p.rx + p.dx * 4 + 0.5, y: p.ry + p.dy * 4 + 0.5, door: { x: p.rx + 0.5, y: p.ry + 0.5 } });
      g.deco(slot.landmark(id), site.x, site.y, 9, { scale: 1.4 });
      return site;
    }
    // A small round tower on the pier's end; its door faces back along the pier.
    const ex = p.ex - p.dx, ey = p.ey - p.dy;
    const rx = ex - 1, ry = ey - 1;
    for (let y = ry; y < ry + 3; y++) for (let x = rx; x < rx + 3; x++) if (g.inner(x, y)) g.setSolid(y * N + x, S.Building);
    // Extend the pier where the tower took its width.
    g.buildings.push({ rect: { x: rx, y: ry, w: 3, h: 3 }, floors: 8, facade: slot.terrain(d.region.biome, "facade"), roof: slot.terrain(d.region.biome, "roof"), poi: id });
    const fx = ex - p.dx * 2, fy = ey - p.dy * 2;
    const site = add({ id, kind, name, d: d.idx, x: ex + 0.5, y: ey + 0.5, door: { x: fx + 0.5, y: fy + 0.5 }, building: g.buildings.length - 1 });
    g.deco(slot.landmark(id), ex + 0.5, ey + 0.5, 9, { scale: 1.6 });
    return site;
  }

  if (need === "crossing") {
    const c = g.crossings.find((x) => (x.d === d.idx || x.q === d.idx) && !x.host);
    if (c) {
      c.host = id;
      const inside = c.d === d.idx;
      // Stand beside the road just off the corridor, on the landmark's own side.
      const [tx, ty] = corridorTile(c, inside ? 8 : (g.districts[c.q]!.locked ? -9 : -7), Math.floor(c.width / 2) + 2);
      const door = inside ? c.inner : c.outer;
      clearing(g, tx, ty, 3);
      const site = add({ id, kind, name, d: d.idx, x: tx + 0.5, y: ty + 0.5, door: { x: Math.floor(door.x) + 0.5, y: Math.floor(door.y) + 0.5 } });
      g.deco(slot.landmark(id), tx + 0.5, ty + 0.5, 9, { scale: 1.6 });
      return site;
    }
    need = "clearing";
  }

  // A clearing in the wilds.
  const r = id === g.spec.open?.home ? 8 : 6;
  let best: { x: number; y: number } | undefined, bs = -Infinity;
  const step = 3;
  for (let y = d.y0 + 2; y < d.y1 - 2; y += step)
    for (let x = d.x0 + 2; x < d.x1 - 2; x += step) {
      const i = y * N + x;
      if (!g.inner(x, y) || g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty || bdist[i]! < r + 5) continue;
      if (g.surf[i] !== S.Ground && g.surf[i] !== S.Forest && g.surf[i] !== S.Field && g.surf[i] !== S.Park) continue;
      if (waterDist(g)[i]! <= r + 1) continue;
      if (kind === "fishing" && skyNear(g, x, y)) continue;
      if (g.crossings.some((c) => dist(x, y, c.mx, c.my) < 16)) continue;
      const sp = spread(x, y);
      if (sp < 18) continue;
      if (nearSurf(g, x, y, r - 2, S.Building)) continue;
      let s = Math.min(60, sp) * 0.5 + rng.range(0, 6);
      const dc = dist(x, y, d.cx, d.cy);
      if (id === g.spec.open?.home) s = -Math.abs(dc - 12) * 2 + rng.range(0, 3);
      else if (near) s -= Math.abs(dist(x, y, near.x, near.y) - 24) * 0.8;
      if (kind === "tower") s += g.elev[i]! * 3;
      if (kind === "cave") s += cliffsNear(g, x, y, 8) * 0.5;
      if (kind === "lair") s += dc * 0.4;
      if (dc < 8) s -= 20;
      if (s > bs) { bs = s; best = { x, y }; }
    }
  if (!best) {
    // Crowded district: anywhere walkable near the centre.
    const p = nearestFree(g, d, Math.floor(d.cx) + 6, Math.floor(d.cy) + 4);
    best = p;
  }
  clearing(g, best.x, best.y, r);
  const site = add({ id, kind, name, d: d.idx, x: best.x + 0.5, y: best.y + 0.5, door: { x: best.x + 0.5, y: best.y + 2.5 } });
  if (entrance) {
    // A hut, cave mouth or spire on the north side of the clearing, its door facing the clearing.
    const w = kind === "lair" ? 5 : 4, h = kind === "lair" ? 5 : 3;
    const bx = best.x - (w >> 1), by = best.y - 2 - h;
    for (let y = by; y < by + h; y++) for (let x = bx; x < bx + w; x++) if (g.inner(x, y)) { g.setSolid(y * N + x, S.Building); g.keep[y * N + x] = 0; }
    const floors = kind === "lair" ? 10 : kind === "cave" ? 2 : 2;
    g.buildings.push({ rect: { x: bx, y: by, w, h }, floors, facade: slot.terrain(d.region.biome, kind === "cave" ? "wall" : "facade"), roof: slot.terrain(d.region.biome, kind === "cave" ? "wall" : "roof"), poi: id });
    site.building = g.buildings.length - 1;
    site.door = { x: best.x + 0.5, y: best.y - 0.5 };
    openEntrance(g, site, best.x, best.y - 2);
  }
  g.deco(slot.landmark(id), best.x + 0.5, best.y - 0.2, 9, { scale: 1.8 });
  return site;
}

/**
 * A fishing place casts within NEEDS.spotRadius + castReach of its point; under an airy
 * biome the islands channel is open sky, which holds no fish (the sim refuses to cast
 * into it), so no fishing place stands where its reach takes in the channel. Land worlds
 * and sea channels never ask (`skyGap` is false).
 */
function skyNear(g: OpenGen, x: number, y: number): boolean {
  if (!g.skyGap || !g.island) return false;
  const { N } = g;
  const r = NEEDS.spotRadius + NEEDS.castReach;
  for (let yy = Math.max(0, y - r); yy <= Math.min(N - 1, y + r); yy++)
    for (let xx = Math.max(0, x - r); xx <= Math.min(N - 1, x + r); xx++) {
      const i = yy * N + xx;
      if (g.island[i] && g.tile[i] === Tile.Water && (xx - x) * (xx - x) + (yy - y) * (yy - y) <= r * r) return true;
    }
  return false;
}

/** The door cell inside a building footprint becomes walkable: stepping in is the way inside. */
function openEntrance(g: OpenGen, site: Site, x: number, y: number): void {
  const i = y * g.N + x;
  g.tile[i] = Tile.Empty;
  g.surf[i] = S.Sidewalk;
  g.keep[i] = 1;
  site.entrance = { x, y };
}

export function clearing(g: OpenGen, cx: number, cy: number, r: number): void {
  const { N } = g;
  const e0 = g.elev[cy * N + cx]!;
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      if (!g.inner(x, y)) continue;
      const i = y * N + x;
      if (dist(x, y, cx, cy) > r + 0.3) continue;
      const s = g.surf[i]!;
      if (s === S.Border || s === S.Barrier || s === S.Building || s === S.Water || g.corridor[i] || g.tile[i] === Tile.Water) continue;
      if (s === S.Cliff || s === S.Forest) g.setGround(i, S.Ground);
      if (g.tile[i] === Tile.Empty) { g.keep[i] = 1; g.elev[i] = e0; }
    }
}

const waterCache = new WeakMap<OpenGen, Uint8Array>();

/** Chebyshev distance (capped at 255) from each tile to the nearest lake, sea or river tile. */
export function waterDist(g: OpenGen): Uint8Array {
  let d = waterCache.get(g);
  if (d) return d;
  const { N } = g;
  d = new Uint8Array(N * N).fill(255);
  const q = new Int32Array(N * N);
  let tail = 0;
  for (let i = 0; i < N * N; i++) if (g.surf[i] === S.Water) { d[i] = 0; q[tail++] = i; }
  for (let h = 0; h < tail; h++) {
    const i = q[h]!;
    if (d[i]! >= 254) continue;
    const x = i % N, y = (i - x) / N;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (d[j] === 255) { d[j] = d[i]! + 1; q[tail++] = j; }
      }
  }
  waterCache.set(g, d);
  return d;
}

function nearSurf(g: OpenGen, x: number, y: number, r: number, s: number): boolean {
  for (let yy = y - r; yy <= y + r; yy += 1) for (let xx = x - r; xx <= x + r; xx += 1) if (g.inside(xx, yy) && g.surf[yy * g.N + xx] === s) return true;
  return false;
}

function cliffsNear(g: OpenGen, x: number, y: number, r: number): number {
  let n = 0;
  for (let yy = y - r; yy <= y + r; yy += 2) for (let xx = x - r; xx <= x + r; xx += 2) if (g.inside(xx, yy) && g.surf[yy * g.N + xx] === S.Cliff) n++;
  return n;
}

function nearestFree(g: OpenGen, d: District, x: number, y: number): { x: number; y: number } {
  for (let r = 0; r < 60; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const xx = x + dx, yy = y + dy;
        if (!g.inner(xx, yy)) continue;
        const i = yy * g.N + xx;
        if (g.owner[i] === d.idx && g.tile[i] === Tile.Empty && !g.corridor[i]) return { x: xx, y: yy };
      }
  return { x: Math.floor(d.cx), y: Math.floor(d.cy) };
}

/** Exits, anchors and safe circles of every site: doors into interiors and special regions, landmark anchors, home. */
export function wireSites(g: OpenGen, doors: SpecialDoor[], interiorOf: Map<string, string>): void {
  const b = g.b;
  const home = g.spec.open?.home ?? "";
  for (const s of g.sites) {
    if (s.landmark) b.anchor(s.id, s.door.x, s.door.y);
    const intId = interiorOf.get(s.id);
    if (intId && s.entrance) {
      s.interior = intId;
      b.exit(intId, doorTrigger(s.entrance, s.door));
      b.exits[b.exits.length - 1]!.toAnchor = "from:open";
      b.anchor(`door:${s.id}`, s.door.x, s.door.y);
      b.anchor(`to:${intId}`, s.door.x, s.door.y);
    }
    if (s.id === home) {
      b.anchor("start", s.door.x, s.door.y);
      g.safe.push({ x: s.door.x, y: s.door.y, r: OPEN_FAIR.safeRadius });
    } else if (s.kind === "safehouse" || s.kind === "home") g.safe.push({ x: s.door.x, y: s.door.y, r: OPEN_FAIR.safeRadius });
  }
  for (const sd of doors) {
    const s = sd.site;
    if (!s?.entrance) continue;
    const toAnchor = `from:${sd.d.id}`;
    // Like every layout: a key gate lives on the door object, other gates on the exit too.
    const e = b.exit(sd.region.id, doorTrigger(s.entrance, s.door), sd.gate && sd.gate.kind !== "key" ? { ...sd.gate } : undefined);
    e.toAnchor = toAnchor;
    if (sd.gate) {
      const o = b.object("door", s.entrance.x + 0.5, s.entrance.y + 0.5, { w: 1, h: 1, gate: { ...sd.gate } });
      void o;
    }
    b.anchor(`from:${sd.region.id}`, s.door.x, s.door.y);
    b.anchor(`to:${sd.region.id}`, s.door.x, s.door.y);
  }
  if (!b.anchors.start) {
    const d = g.start;
    b.anchor("start", d.cx + 0.5, d.cy + 0.5);
  }
}

/** How far the door trigger reaches out of the entrance cell, in tiles: less than a body's half-depth past the wall face plus the gap to the arrival point. */
const DOOR_REACH = 0.4;

/**
 * The exit rectangle of a building's door. The entrance is one cell in the facade; a
 * trigger of just that cell needed the player's body lined up within a few hundredths of
 * a tile. The trigger reaches DOOR_REACH out toward the street and half a cell to each
 * side, so walking into the facade at the door goes in, while the arrival point in
 * front of it (`front`: a site's `door`, one cell out) stays outside the trigger.
 */
export function doorTrigger(e: { x: number; y: number }, front: { x: number; y: number }): { x: number; y: number; w: number; h: number } {
  const dx = front.x - (e.x + 0.5), dy = front.y - (e.y + 0.5);
  if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) return { x: e.x, y: e.y, w: 1, h: 1 };
  if (Math.abs(dy) >= Math.abs(dx)) return { x: e.x - 0.5, y: dy > 0 ? e.y : e.y - DOOR_REACH, w: 2, h: 1 + DOOR_REACH };
  return { x: dx > 0 ? e.x : e.x - DOOR_REACH, y: e.y - 0.5, w: 1 + DOOR_REACH, h: 2 };
}

export { isCrossingLandmark };

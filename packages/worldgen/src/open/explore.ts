/**
 * X1 exploration (docs/FLESHOUT.md): runs only when `spec.open.explore` is set, after the
 * open area is assembled, on its own forked RNG, so a world without it is exactly the
 * world it was (golden hashes unchanged).
 *
 * 1. Buildings to go into (`explore.interiors`): ordinary buildings with a lot door whose
 *    front the player reaches get a walkable door cell with a one-tile exit into a room
 *    built by `buildRoom` (area `int_b<k>`, anchor `door:b<k>` in front of the door), and
 *    containers inside: searchable stashes holding `EXPLORE.lootRolls` rolls of
 *    `explore.loot` or money, by the district's danger.
 * 2. Rooftops (`explore.roofs`): `placeRoofs` (explore-roofs.ts).
 * 3. Secrets (`explore.secrets`, `.collectible`, item kind `note`): stashes off the roads
 *    and on roofs, collectibles spread over districts (on roofs, in rooms, off the roads),
 *    each note item once.
 *
 * Nothing the story needs goes inside: landmarks, NPCs, objects and spawns stay where
 * the core generator put them; doors never sit on a gate, a crossing corridor or a road
 * junction cell, and no secret stands on one.
 */
import { EXPLORE, Tile, type Area, type Climb, type Secret } from "@gen/spec";
import { hashSeed } from "../rng";
import type { Rng } from "../rng";
import { buildRoom, roomTemplate } from "./explore-rooms";
import { buildingMap, placeRoofs, shuffle } from "./explore-roofs";
import { S, dist, type OpenGen } from "./gen";
import type { Lot } from "./lots";
import { doorTrigger } from "./pois";
import { reachFrom } from "./reach";

export interface ExploreResult {
  interiors: Area[];
  climbs: Climb[];
  secrets: Secret[];
}

interface RoomInfo { area: string; d: number; free: { x: number; y: number }[] }

/** Danger tier 1..5 of a district from its region difficulty (1..10). */
const danger = (difficulty: number) => Math.max(1, Math.min(5, Math.floor((difficulty + 1) / 2)));

export function addExplore(g: OpenGen, area: Area, lots: Lot[], sx: number, sy: number): ExploreResult {
  const ex = g.spec.open?.explore;
  const res: ExploreResult = { interiors: [], climbs: [], secrets: [] };
  if (!ex) return res;
  const rng = g.rng.fork("explore");
  const { N } = g;
  const reach = reachFrom(g, sx, sy, true);
  const avoid = new Uint8Array(N * N);
  for (const e of area.exits) for (let y = e.rect.y - 1; y <= e.rect.y + e.rect.h; y++) for (let x = e.rect.x - 1; x <= e.rect.x + e.rect.w; x++) if (g.inside(x, y)) avoid[y * N + x] = 1;
  const items = new Map(g.spec.items.map((i) => [i.id, i]));
  const loot = ex.loot.filter((id) => items.has(id));
  const roll = (r: Rng): string => {
    if (!loot.length || r.next() < 0.35) return "";
    // Most common first: weights n, n-1, ..., 1.
    let total = 0;
    for (let k = 0; k < loot.length; k++) total += loot.length - k;
    let v = r.next() * total;
    for (let k = 0; k < loot.length; k++) { v -= loot.length - k; if (v < 0) return loot[k]!; }
    return loot[loot.length - 1]!;
  };
  const rooms: RoomInfo[] = [];
  // Nothing is hidden inside a safe circle (home, towns): finding things is for the wider world.
  const safe = area.open?.safe ?? [];
  const inSafe = (x: number, y: number) => safe.some((c) => dist(c.x, c.y, x, y) <= c.r);

  /* ---------------------------------------------------------- interiors */
  const share = EXPLORE.interiors[ex.interiors] ?? 0;
  if (share > 0) {
    const cand = lots.filter((l) => {
      const b = g.buildings[l.b];
      if (l.used || !b || b.poi || b.rect.w < 3 || b.rect.h < 3) return false;
      if (!g.inner(l.front.x, l.front.y) || !g.inner(l.door.x, l.door.y)) return false;
      const f = l.front.y * N + l.front.x, di = l.door.y * N + l.door.x;
      return reach[f] === 1 && g.tile[f] === Tile.Empty && !g.gate[f] && !g.corridor[f] && !avoid[f] && !avoid[di] && g.tile[di] === Tile.Solid && g.surf[di] === S.Building;
    });
    shuffle(cand, rng);
    const want = Math.min(EXPLORE.maxInteriors, cand.length, Math.max(1, Math.round(cand.length * share)));
    for (const l of cand.slice(0, want)) {
      const b = g.buildings[l.b]!;
      const d = g.districts[l.d]!;
      const key = `b${l.b}`;
      const id = `int_${key}`;
      const r = rng.fork("room", l.b);
      const rolls = EXPLORE.lootRolls[danger(d.region.difficulty) - 1] ?? 1;
      const room = buildRoom({
        id, key, template: roomTemplate(d.style, r.next()), building: b,
        district: { id: d.id, biome: d.region.biome, palette: d.region.palette }, containers: rolls, rng: r,
      });
      res.interiors.push(room.area);
      room.containers.forEach((c, n) => res.secrets.push({ id: `${key}_${n}`, kind: "stash", area: id, x: c.x, y: c.y, level: 0, item: roll(r) }));
      rooms.push({ area: id, d: l.d, free: room.free });
      // The door cell opens; stepping into it is the way in, like a point of interest's door.
      const di = l.door.y * N + l.door.x, fi = l.front.y * N + l.front.x;
      g.tile[di] = Tile.Empty;
      g.surf[di] = S.Sidewalk;
      area.tiles[di] = Tile.Empty;
      area.mat[di] = 0;
      if (area.floor) area.floor[di] = area.floor[fi]!;
      const front = { x: l.front.x + 0.5, y: l.front.y + 0.5 };
      const e = { id: `to_${id}`, rect: doorTrigger(l.door, front), toArea: id, toAnchor: "from:open" };
      area.exits.push(e);
      area.anchors[`door:${key}`] = front;
      area.anchors[`to:${id}`] = { ...front };
      b.door = front;
      b.interior = id;
      for (let y = l.front.y - 1; y <= l.front.y + 1; y++) for (let x = l.front.x - 1; x <= l.front.x + 1; x++) if (g.inside(x, y)) avoid[y * N + x] = 1;
      avoid[di] = 1;
    }
  }

  /* ------------------------------------------------------------- roofs */
  const bmap = buildingMap(g);
  const roofs = placeRoofs(g, rng.fork("roofs"), reach, avoid, bmap);
  res.climbs.push(...roofs.climbs);
  const roofTiles = new Map<number, { x: number; y: number; b: number }[]>();
  for (const k of roofs.roofs) {
    const b = g.buildings[k]!;
    const d = g.owner[(b.rect.y + (b.rect.h >> 1)) * N + b.rect.x + (b.rect.w >> 1)]!;
    const list = roofTiles.get(d) ?? [];
    // Inside the parapet ring, off the climb's top.
    for (let y = b.rect.y + 1; y < b.rect.y + b.rect.h - 1; y++)
      for (let x = b.rect.x + 1; x < b.rect.x + b.rect.w - 1; x++) list.push({ x, y, b: k });
    roofTiles.set(d, list);
  }
  const climbTops = new Set(res.climbs.map((c) => Math.floor(c.to.y) * N + Math.floor(c.to.x)));
  for (const c of res.climbs) if (c.kind === "zipline") climbTops.add(Math.floor(c.y) * N + Math.floor(c.x));

  /* ----------------------------------------------------------- secrets */
  const srng = rng.fork("secrets");
  const usedRoof = new Set<number>();
  const usedRoom = new Set<string>();
  const placed: { x: number; y: number }[] = [];
  const ground = groundSpots(g, reach, avoid);
  const onGround = (d: number): { x: number; y: number } | null => {
    const list = ground.get(d) ?? [];
    for (let tries = 0; tries < 24 && list.length; tries++) {
      const p = list[Math.floor(srng.next() * list.length)]!;
      if (inSafe(p.x, p.y) || placed.some((q) => dist(q.x, q.y, p.x, p.y) < 6)) continue;
      placed.push(p);
      return p;
    }
    return null;
  };
  const onRoof = (d: number): { x: number; y: number } | null => {
    const list = (roofTiles.get(d) ?? []).filter((t) => !usedRoof.has(t.y * N + t.x) && !climbTops.has(t.y * N + t.x) && !inSafe(t.x + 0.5, t.y + 0.5));
    if (!list.length) return null;
    const t = list[Math.floor(srng.next() * list.length)]!;
    // One secret per roof.
    for (const o of roofTiles.get(d)!) if (o.b === t.b) usedRoof.add(o.y * N + o.x);
    return { x: t.x + 0.5, y: t.y + 0.5 };
  };
  const inRoom = (d: number): { area: string; x: number; y: number } | null => {
    const list = rooms.filter((r) => r.d === d && r.free.length);
    if (!list.length) return null;
    const r = list[Math.floor(srng.next() * list.length)]!;
    const p = r.free.splice(Math.floor(srng.next() * r.free.length), 1)[0]!;
    usedRoom.add(r.area);
    return { area: r.area, ...p };
  };
  let n = 0;
  const put = (kind: string, d: number, item: string, prefer: ("roof" | "room" | "ground")[]): boolean => {
    for (const where of prefer) {
      if (where === "roof") { const p = onRoof(d); if (p) { res.secrets.push({ id: `${kind}_${n++}`, kind, area: "open", x: p.x, y: p.y, level: 1, item }); return true; } }
      if (where === "room") { const p = inRoom(d); if (p) { res.secrets.push({ id: `${kind}_${n++}`, kind, area: p.area, x: p.x, y: p.y, level: 0, item }); return true; } }
      if (where === "ground") { const p = onGround(d); if (p) { res.secrets.push({ id: `${kind}_${n++}`, kind, area: "open", x: p.x, y: p.y, level: 0, item }); return true; } }
    }
    return false;
  };
  const per = EXPLORE.stashesPerDistrict[ex.secrets] ?? 0;
  for (const d of g.districts) {
    for (let k = 0; k < per; k++) put("stash", d.idx, roll(srng), k % 3 === 1 ? ["roof", "ground"] : ["ground", "roof"]);
  }
  const coll = items.get(ex.collectible);
  if (coll && ex.secrets > 0) {
    const total = EXPLORE.collectibles[ex.secrets] ?? 0;
    const order = g.districts.map((d) => d.idx);
    shuffle(order, srng);
    let miss = 0;
    for (let k = 0; k < total && miss < order.length; k++) {
      const d = order[k % order.length]!;
      const pick = srng.next();
      const prefer: ("roof" | "room" | "ground")[] = pick < 0.4 ? ["roof", "room", "ground"] : pick < 0.65 ? ["room", "ground", "roof"] : ["ground", "roof", "room"];
      if (put("collectible", d, coll.id, prefer)) miss = 0;
      else { miss++; k--; order.splice(order.indexOf(d), 1); if (!order.length) break; }
    }
  }
  if (ex.secrets > 0 || ex.interiors > 0) {
    const notes = g.spec.items.filter((i) => i.kind === "note" && i.id !== ex.collectible);
    notes.forEach((it, k) => {
      const d = g.districts[(hashSeed(g.seed >>> 0, "note", it.id) + k) % g.districts.length]!.idx;
      put("note", d, it.id, ["room", "ground", "roof"]) || g.districts.some((o) => put("note", o.idx, it.id, ["room", "ground", "roof"]));
    });
  }

  const open = area.open!;
  if (res.climbs.length) open.climbs = res.climbs;
  if (res.secrets.length) open.secrets = res.secrets;
  return res;
}

/**
 * Hiding places off the roads per district: reached open ground (grass, yards, parks,
 * plazas, woods) with no road, path or sidewalk within two tiles, kept clear tiles,
 * gates, crossings and doors excluded.
 */
function groundSpots(g: OpenGen, reach: Uint8Array, avoid: Uint8Array): Map<number, { x: number; y: number }[]> {
  const { N } = g;
  const out = new Map<number, { x: number; y: number }[]>();
  const SURF = new Set<number>([S.Ground, S.Yard, S.Park, S.Plaza, S.Forest, S.Field]);
  const ROADY = new Set<number>([S.Road, S.Path, S.Sidewalk, S.Bridge, S.Pier]);
  for (let y = 6; y < N - 6; y += 2)
    for (let x = 6; x < N - 6; x += 2) {
      const i = y * N + x;
      if (!reach[i] || g.tile[i] !== Tile.Empty || g.keep[i] || g.gate[i] || g.corridor[i] || g.block[i] || avoid[i] || !SURF.has(g.surf[i]!)) continue;
      let near = false;
      for (let yy = y - 2; yy <= y + 2 && !near; yy++) for (let xx = x - 2; xx <= x + 2 && !near; xx++) {
        const j = yy * N + xx;
        if (ROADY.has(g.surf[j]!) || g.gate[j]) near = true;
      }
      if (near) continue;
      const d = g.owner[i]!;
      const list = out.get(d) ?? [];
      list.push({ x: x + 0.5, y: y + 0.5 });
      out.set(d, list);
    }
  return out;
}

/**
 * Spawns of the open area: NPCs at their landmarks, authored objects, bosses
 * and treasure of district regions, parked vehicles along streets (half of
 * AMBIENT.cars per district), the start vehicle at home (owned), boats at
 * piers, and faction camps in turf districts (raider camps in the wilds).
 * Ambient enemies, traffic and pedestrians are not spawns: the sim makes them.
 *
 * Every position is a reachable walkable tile (`reach`, all gates open), never a
 * road junction cell of a crossing gate, and never on another spawn.
 */
import { AMBIENT, OPEN_FAIR, Tile, slot, type Spawn, type Vehicle } from "@gen/spec";
import { objectProps } from "../hosts";
import { S, dist, ring, type District, type OpenGen, type Site } from "./gen";
import { GIVER_GAP } from "./interior";

const HALF_PI = Math.PI / 2;

export function placeSpawns(g: OpenGen, reach: Uint8Array): void {
  const { N, spec } = g;
  const b = g.b;
  const used = new Set<number>();
  for (const s of b.spawns) used.add(Math.floor(s.y) * N + Math.floor(s.x));
  const ok = (x: number, y: number, pred?: (i: number) => boolean) => {
    if (!g.inner(x, y)) return false;
    const i = y * N + x;
    return reach[i] === 1 && g.tile[i] === Tile.Empty && !g.gate[i] && !used.has(i) && g.surf[i] !== S.Bridge && (!pred || pred(i));
  };
  const near = (x: number, y: number, r0 = 0, pred?: (i: number) => boolean): { x: number; y: number } | undefined => {
    const fx = Math.floor(x), fy = Math.floor(y);
    let found: { x: number; y: number } | undefined;
    for (let r = r0; r < 24 && !found; r++)
      ring(fx, fy, r, (cx, cy) => {
        if (!ok(cx, cy, pred)) return false;
        used.add(cy * N + cx);
        found = { x: cx + 0.5, y: cy + 0.5 };
        return true;
      });
    if (found) return found;
    return undefined;
  };
  const offRoad = (i: number) => g.surf[i] !== S.Road;
  const siteOf = new Map(g.sites.map((s) => [s.id, s]));

  // NPCs at their landmarks (inside, when the landmark has an interior).
  const people: { x: number; y: number }[] = [];
  for (const n of spec.npcs) {
    const d = g.byId.get(n.region);
    if (!d) continue;
    const site = n.at ? siteOf.get(n.at) : undefined;
    if (site?.interior) continue;
    const at = site ? site.door : { x: d.cx + 2, y: d.cy + 2 };
    const p = near(at.x + 1, at.y, 1, offRoad) ?? near(at.x, at.y);
    if (p) {
      people.push(p);
      b.spawn("npc", n.id, p.x, p.y);
    }
  }
  // An object beside a person would take the E press meant for them: keep it more than GIVER_GAP tiles away when there is room.
  const away = (i: number) => {
    const x = i % N, y = (i - x) / N;
    return people.every((s) => Math.max(Math.abs(Math.floor(s.x) - x), Math.abs(Math.floor(s.y) - y)) > GIVER_GAP);
  };
  const awayOffRoad = (i: number) => offRoad(i) && away(i);
  // Authored objects.
  for (const o of spec.objects) {
    const d = g.byId.get(o.region);
    if (!d) continue;
    const site = o.at ? siteOf.get(o.at) : undefined;
    if (site?.interior) continue;
    const at = site ? (o.type === "garage" ? site.door : { x: site.x, y: site.y }) : { x: d.cx - 2, y: d.cy + 3 };
    const p =
      o.type === "garage"
        ? near(at.x, at.y, 1, away) ?? near(at.x, at.y, 1)
        : near(at.x, at.y, site ? 1 : 0, awayOffRoad) ?? near(at.x, at.y, site ? 1 : 0, offRoad) ?? near(at.x, at.y);
    if (!p) continue;
    const props = objectProps(o);
    b.spawn("object", o.id, p.x, p.y, props ? { props } : {});
  }
  // Bosses and treasure written on districts.
  for (const d of g.districts) {
    const r = d.region;
    const rng = g.rng.fork("beats", d.id);
    if (r.boss) {
      const lair = g.sites.find((s) => s.d === d.idx && s.kind === "lair") ?? g.sites.find((s) => s.d === d.idx);
      const p = near(lair?.x ?? d.cx, (lair?.y ?? d.cy) + 3, 1, offRoad);
      if (p) { b.spawn("boss", r.boss, p.x, p.y); b.anchor("boss", p.x, p.y); }
    }
    for (const beat of r.beats) {
      if (beat.beat !== "treasure" || !beat.ref || !spec.items.some((i) => i.id === beat.ref)) continue;
      const host = rng.pick(g.sites.filter((s) => s.d === d.idx && !s.interior)) as Site | undefined;
      const p = near(host?.x ?? d.cx, (host?.y ?? d.cy) + 2, 1, offRoad);
      if (p) b.object("chest", p.x, p.y, { item: beat.ref });
    }
  }
  parkVehicles(g, reach, used);
  camps(g, near);
}

/** Parked cars along straight streets, boats at piers, the start vehicle at home. */
function parkVehicles(g: OpenGen, reach: Uint8Array, used: Set<number>): void {
  const { N, spec } = g;
  const vehicles = spec.vehicles ?? [];
  if (!vehicles.length) return;
  const b = g.b;
  const placed: { x: number; y: number }[] = [];
  const free = (x: number, y: number, kind: "road" | "water") => {
    const i = Math.floor(y) * N + Math.floor(x);
    if (!g.inner(Math.floor(x), Math.floor(y)) || used.has(i) || g.gate[i]) return false;
    if (kind === "road" && (g.tile[i] !== Tile.Empty || g.surf[i] !== S.Road || !reach[i])) return false;
    if (kind === "water" && g.tile[i] !== Tile.Water) return false;
    return !placed.some((p) => dist(p.x, p.y, x, y) < 6);
  };
  const openWater = (x: number, y: number) => {
    for (let yy = Math.floor(y) - 1; yy <= Math.floor(y) + 1; yy++) for (let xx = Math.floor(x) - 1; xx <= Math.floor(x) + 1; xx++) {
      if (!g.inner(xx, yy) || g.tile[yy * N + xx] !== Tile.Water) return false;
    }
    return true;
  };
  const put = (v: Vehicle, x: number, y: number, dir: number, owned = false) => {
    placed.push({ x, y });
    used.add(Math.floor(y) * N + Math.floor(x));
    const props: Spawn["props"] = { dir: Math.round(dir * 10000) / 10000 };
    if (owned) props.owned = true;
    b.spawn("vehicle", v.id, x, y, { props });
  };

  // The start vehicle beside home.
  const startV = vehicles.find((v) => v.id === spec.open?.startVehicle);
  const home = g.sites.find((s) => s.id === spec.open?.home);
  // Beside a pier, far enough out that the boat's whole collider (up to 3 tiles) sits on open water.
  const moor = (v: Vehicle, piers: typeof g.piers, owned = false): boolean => {
    for (const p of piers) {
      for (let off = 2; off <= 4; off++) {
        const sx = p.dy !== 0 ? off : 0, sy = p.dx !== 0 ? off : 0;
        const mx = (p.rx + p.ex) / 2 + sx + 0.5, my = (p.ry + p.ey) / 2 + sy + 0.5;
        if (!free(mx, my, "water") || !openWater(mx, my)) continue;
        const dir = p.dx > 0 ? 0 : p.dx < 0 ? Math.PI : p.dy > 0 ? HALF_PI : -HALF_PI;
        put(v, mx, my, dir, owned);
        return true;
      }
    }
    return false;
  };
  if (startV && home) {
    if (startV.kind === "boat") {
      // A boat waits at the pier nearest home, never on the street outside its door.
      const piers = [...g.piers].sort((a, b) => dist(a.rx, a.ry, home.door.x, home.door.y) - dist(b.rx, b.ry, home.door.x, home.door.y));
      moor(startV, piers, true);
    } else {
      const spot = curbNear(g, home.door.x, home.door.y, 14, (x, y) => free(x, y, "road"));
      if (spot) put(startV, spot.x, spot.y, spot.dir, true);
    }
  }

  for (const d of g.districts) {
    const rng = g.rng.fork("parked", d.id);
    const pool = vehicles.filter((v) => v.kind !== "boat" && !v.siren && v.traffic > 0 && (!v.regions.length || v.regions.includes(d.id)));
    const n = Math.floor((AMBIENT.cars[d.region.district?.traffic ?? 0] ?? 0) / 2);
    if (pool.length && n > 0) {
      const segs = g.segs.filter((s) => (s.kind === "street" || s.kind === "avenue") && (Math.abs(s.ax - s.bx) < 0.01 || Math.abs(s.ay - s.by) < 0.01) && Math.abs(s.ax - s.bx) + Math.abs(s.ay - s.by) >= 8
        && g.owner[Math.floor((s.ay + s.by) / 2) * N + Math.floor((s.ax + s.bx) / 2)] === d.idx);
      for (let k = 0, tries = 0; k < n && segs.length && tries < n * 20; tries++) {
        const s = rng.pick(segs);
        const t = rng.range(0.15, 0.85);
        const cx = s.ax + (s.bx - s.ax) * t, cy = s.ay + (s.by - s.ay) * t;
        const horiz = Math.abs(s.ay - s.by) < 0.01;
        const side = rng.sign();
        const off = s.w / 2 - 0.8;
        // Heading with the curb on the right (y grows south).
        const x = horiz ? cx : cx + side * off, y = horiz ? cy + side * off : cy;
        const dir = horiz ? (side > 0 ? 0 : Math.PI) : side > 0 ? -HALF_PI : HALF_PI;
        if (!free(x, y, "road")) continue;
        put(rng.weighted(pool, (v) => v.traffic), Math.floor(x) + 0.5, Math.floor(y) + 0.5, dir);
        k++;
      }
    }
    // Boats moored beside the piers of their districts.
    const boats = vehicles.filter((v) => v.kind === "boat" && (!v.regions.length || v.regions.includes(d.id)));
    for (const v of boats) moor(v, g.piers.filter((x) => x.d === d.idx));
  }
}

/** A curb spot on a straight street near a point, with its heading. */
function curbNear(g: OpenGen, x: number, y: number, r: number, free: (x: number, y: number) => boolean): { x: number; y: number; dir: number } | undefined {
  let best: { x: number; y: number; dir: number } | undefined, bd = Infinity;
  for (const s of g.segs) {
    if (s.kind !== "street" && s.kind !== "avenue" && !(s.kind === "path" && !g.hasVehicles)) continue;
    const horiz = Math.abs(s.ay - s.by) < 0.01, vert = Math.abs(s.ax - s.bx) < 0.01;
    if (!horiz && !vert) continue;
    const vx = s.bx - s.ax, vy = s.by - s.ay, l2 = vx * vx + vy * vy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / l2)) : 0;
    const px = s.ax + vx * t, py = s.ay + vy * t;
    const d0 = dist(x, y, px, py);
    if (d0 > r) continue;
    const off = s.w / 2 - 0.8;
    for (const side of [1, -1]) {
      for (const along of [0, 2, -2, 4, -4]) {
        const qx = horiz ? px + along : px + side * off, qy = horiz ? py + side * off : py + along;
        const fx = Math.floor(qx) + 0.5, fy = Math.floor(qy) + 0.5;
        if (!free(fx, fy)) continue;
        const dd = dist(x, y, fx, fy);
        if (dd < bd) { bd = dd; best = { x: fx, y: fy, dir: horiz ? (side > 0 ? 0 : Math.PI) : side > 0 ? -HALF_PI : HALF_PI }; }
      }
    }
  }
  return best;
}

/** Groups of faction members in their turf districts; raider camps in the wilds. */
function camps(g: OpenGen, near: (x: number, y: number, r0?: number, pred?: (i: number) => boolean) => { x: number; y: number } | undefined): void {
  const { spec, N } = g;
  const factions = spec.factions ?? [];
  const enemies = new Map(spec.enemies.map((e) => [e.id, e]));
  const safe = g.safe;
  const placedCamps: { x: number; y: number }[] = [];
  for (const f of factions) {
    if (f.kind !== "gang" && f.kind !== "raiders") continue;
    const members = f.members.filter((m) => enemies.has(m));
    if (!members.length) continue;
    const lands = f.turf.length ? f.turf.map((t) => g.byId.get(t)).filter((d): d is District => !!d)
      : f.kind === "raiders" ? g.districts.filter((d) => !d.urban && !d.region.district?.safe && d.region.difficulty >= 2) : [];
    for (const d of lands) {
      const rng = g.rng.fork("camp", f.id, d.id);
      const want = 2;
      for (let k = 0, tries = 0; k < want && tries < 200; tries++) {
        const x = rng.int(d.x0 + 4, d.x1 - 5), y = rng.int(d.y0 + 4, d.y1 - 5);
        const i = y * N + x;
        if (!g.inner(x, y) || g.owner[i] !== d.idx || g.tile[i] !== Tile.Empty) continue;
        const su = g.surf[i]!;
        if (su !== S.Plaza && su !== S.Park && su !== S.Yard && su !== S.Ground && su !== S.Sidewalk) continue;
        if (safe.some((s) => dist(s.x, s.y, x, y) < s.r + OPEN_FAIR.minSpawnDistance / 2)) continue;
        if (g.sites.some((s) => dist(s.door.x, s.door.y, x, y) < 8)) continue;
        if (placedCamps.some((c) => dist(c.x, c.y, x, y) < 28)) continue;
        if (g.crossings.some((c) => dist(c.mx, c.my, x, y) < 12)) continue;
        const centre = near(x, y, 0, (j) => g.surf[j] !== S.Road);
        if (!centre) continue;
        placedCamps.push(centre);
        const count = rng.int(3, 5);
        for (let m = 0; m < count; m++) {
          const ref = members[Math.min(members.length - 1, rng.int(0, Math.min(1, members.length - 1)) + (m === count - 1 ? rng.int(0, members.length - 1) : 0))]!;
          const p = near(centre.x + rng.int(-2, 2), centre.y + rng.int(-2, 2), 0, (j) => g.surf[j] !== S.Road);
          if (p) g.b.spawn("enemy", ref, p.x, p.y, { props: { faction: f.id } });
        }
        g.deco(slot.prop(d.region.biome, "light"), centre.x + 0.5, centre.y - 0.5, 7, { light: { r: 4, color: "#ff9a4a" } });
        g.deco(slot.prop(d.region.biome, "container"), centre.x - 1.2, centre.y + 0.4, 6);
        k++;
      }
    }
  }
}

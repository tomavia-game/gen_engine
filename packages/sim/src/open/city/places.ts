/**
 * Where job things go: fares at the kerb out of sight, destinations a route of the right
 * length away by road, doors to deliver to, and spots for criminals and bounties. Every
 * choice is drawn with g.rand() and only in districts the player can reach now, so a
 * fare never asks for a sealed district and a target never stands behind a locked bridge.
 *
 * Routing reuses the missions' road routes (roadDistance) and the vehicle system's road
 * net; the spawn rules are the core's (`spawnOk` for harmless things, `hostileSpawnOk`
 * for anything that fights).
 */
import { districtAt, inPlace, type Area } from "@gen/spec";
import type { Game } from "../../game";
import { gateOpen } from "../../logic/gates";
import { hostileSpawnOk, openArea, ringPoint, spawnOk, viewRadius, walkable } from "../core";
import { roadDistance } from "../missions/roads";
import { roadNet, sidewalkOffset, lanePoint } from "../vehicles";

export interface Place {
  x: number;
  y: number;
  /** What is there: a place name or "the marked door". */
  label: string;
  /** "at Glass Plaza in the Glass Mile" / "in Harbor Row". */
  where: string;
  /** Road length from the start, when measured. */
  len: number;
}

/** "in Harbor Row" for a point of the open area. */
export function districtPhrase(g: Game, a: Area, x: number, y: number): string {
  const id = districtAt(a, x, y);
  const name = g.spec.regions.find((r) => r.id === id)?.name ?? "";
  return name ? inPlace(name) : "";
}

/** "at Glass Plaza in the Glass Mile", without repeating a name the district shares. */
export function atPlace(g: Game, a: Area, name: string, x: number, y: number): string {
  const d = districtPhrase(g, a, x, y);
  if (!name) return d;
  return d && !d.toLowerCase().includes(name.toLowerCase()) ? `at ${name} ${d}` : `at ${name}`;
}

/**
 * Districts the player can reach now: those already visited, and from them every
 * neighbour whose connection has no gate or an open one (tool and vehicle crossings
 * count only once visited: the guide's own rule).
 */
export function reachableDistricts(g: Game): Set<string> {
  const open = new Set(g.spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const seen = new Set(g.d.regionsSeen.filter((r) => open.has(r)));
  const a = openArea(g);
  if (a && g.area === a) seen.add(districtAt(a, g.player.x, g.player.y));
  if (!seen.size && g.spec.open) for (const r of g.spec.regions) if (r.layout === "top_open") { seen.add(r.id); break; }
  const queue = [...seen];
  // One crossing per pair of districts, closed while any side's declaration of it is closed: a connection is often
  // listed on both regions with the gate on only one of them (Harbor Row's bridge, listed plainly on the far side),
  // and the world builds one gated crossing for the pair.
  const pairs = new Map<string, boolean>();
  const key = (u: string, v: string) => (u < v ? `${u}\n${v}` : `${v}\n${u}`);
  for (const r of g.spec.regions) {
    if (!open.has(r.id)) continue;
    for (const c of r.connections) {
      if (!open.has(c.to) || c.to === r.id) continue;
      const gate = c.gate ? { kind: c.gate.kind, ref: c.gate.ref ?? "", n: c.gate.n ?? 1 } : null;
      const ok = !gate || (gate.kind !== "tool" && gate.kind !== "vehicle" && gateOpen(g, gate));
      const k = key(r.id, c.to);
      pairs.set(k, (pairs.get(k) ?? true) && ok);
    }
  }
  const adj = new Map<string, string[]>();
  for (const [k, ok] of pairs) {
    if (!ok) continue;
    const [u, v] = k.split("\n") as [string, string];
    adj.set(u, [...(adj.get(u) ?? []), v]);
    adj.set(v, [...(adj.get(v) ?? []), u]);
  }
  while (queue.length) {
    const r = queue.shift()!;
    for (const to of adj.get(r) ?? []) {
      if (seen.has(to)) continue;
      seen.add(to);
      queue.push(to);
    }
  }
  return seen;
}

/** Shuffle in place with the game's RNG. */
function shuffle<T>(g: Game, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(g.rand() * (i + 1)) % (i + 1);
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/**
 * A destination a road route of min..max tiles from `from`: a named place's door when
 * one fits (half the time, or always when `named`), else a kerb on a street. The nearest
 * miss stands in when nothing fits (a small world), so a job always has somewhere to go.
 */
export function routeDestination(g: Game, from: { x: number; y: number }, min: number, max: number, named: number, exclude: { x: number; y: number }[] = []): Place | null {
  const a = openArea(g);
  if (!a || g.area !== a) return null;
  const ok = reachableDistricts(g);
  const far = (x: number, y: number) => exclude.every((e) => (e.x - x) ** 2 + (e.y - y) ** 2 > 12 * 12);
  let best: Place | null = null;
  const consider = (p: Place): boolean => {
    if (p.len >= min && p.len <= max) return true;
    const miss = p.len < min ? min - p.len : p.len - max;
    const bm = best ? (best.len < min ? min - best.len : best.len - max) : Infinity;
    if (p.len >= 20 && miss < bm) best = p;
    return false;
  };
  if (g.rand() < named) {
    const pois = shuffle(g, a.open!.pois.filter((p) => p.door && ok.has(districtAt(a, p.door.x, p.door.y)) && far(p.door.x, p.door.y)));
    for (const p of pois.slice(0, 10)) {
      const d = p.door!;
      const len = roadDistance(a, from, d);
      const place = { x: d.x, y: d.y, label: p.name, where: atPlace(g, a, p.name, d.x, d.y), len };
      if (consider(place)) return place;
    }
  }
  const net = roadNet(g);
  if (net) {
    const edges = shuffle(g, net.edges.filter((e) => e.kind !== "water" && e.len >= 6));
    for (const e of edges.slice(0, 14)) {
      const side = g.rand() < 0.5 ? 1 : -1;
      const pt = lanePoint(net, e, e.a, e.len / 2, sidewalkOffset(e) * side);
      if (!walkable(g, pt.x, pt.y) || !ok.has(districtAt(a, pt.x, pt.y)) || !far(pt.x, pt.y)) continue;
      const len = roadDistance(a, from, pt);
      const place = { x: round2(pt.x), y: round2(pt.y), label: "the marked door", where: districtPhrase(g, a, pt.x, pt.y), len };
      if (consider(place)) return place;
    }
  }
  return best;
}

/**
 * A kerb out of sight for a fare to wait at: on a street of a reachable district, just
 * beyond what the player can see, never in view (`spawnOk`).
 */
export function kerbOutOfSight(g: Game): { x: number; y: number } | null {
  const a = openArea(g);
  const net = roadNet(g);
  if (!a || g.area !== a || !net) return null;
  const ok = reachableDistricts(g);
  const r = viewRadius(g);
  const pt = ringPoint(g, r + 6, r + 40);
  let e: (typeof net.edges)[number] | null = null;
  let bd = Infinity;
  for (const ed of net.edges) {
    if (ed.kind === "water" || ed.kind === "path" || ed.len < 6) continue;
    const A = net.nodes[ed.a]!;
    // Distance from the ring point to the edge's middle is enough to pick a nearby street.
    const d = (A.x + (ed.dx * ed.len) / 2 - pt.x) ** 2 + (A.y + (ed.dy * ed.len) / 2 - pt.y) ** 2;
    if (d < bd) (bd = d), (e = ed);
  }
  if (!e) return null;
  const side = g.rand() < 0.5 ? 1 : -1;
  const at = lanePoint(net, e, e.a, e.len * (0.3 + g.rand() * 0.4), sidewalkOffset(e) * side);
  if (!walkable(g, at.x, at.y) || !spawnOk(g, at.x, at.y) || !ok.has(districtAt(a, at.x, at.y))) return null;
  return { x: round2(at.x), y: round2(at.y) };
}

/** A walkable spot min..max tiles away where something hostile may appear now, in a reachable district. */
export function hostileSpot(g: Game, min: number, max: number): { x: number; y: number } | null {
  const a = openArea(g);
  if (!a || g.area !== a) return null;
  const ok = reachableDistricts(g);
  const pt = ringPoint(g, min, max);
  if (!walkable(g, pt.x, pt.y) || !hostileSpawnOk(g, pt.x, pt.y) || !ok.has(districtAt(a, pt.x, pt.y))) return null;
  // Clear around it, so a target does not stand wedged in a doorway.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!walkable(g, pt.x + dx, pt.y + dy)) return null;
  return { x: round2(pt.x), y: round2(pt.y) };
}

export const round2 = (v: number) => Math.round(v * 100) / 100;

export function near(ax: number, ay: number, bx: number, by: number, r: number): boolean {
  return (ax - bx) ** 2 + (ay - by) ** 2 <= r * r;
}

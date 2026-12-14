/**
 * X1 exploration in the guide (guide/registry.ts): the `discover` objective's instruction
 * and target, and a route guide for spots on roofs.
 *
 *   discover a kind   "Find a tower: one is in Harbor Row (1 of 2)."  (the nearest one not yet found)
 *   discover any      "Find a new place: one is in Harbor Row."
 *   discover secrets  "Search the hidden stash in Harbor Row (1 of 3)." / "Pick up the Brass Gull in ..." / "Read the Torn Letter in ..."
 *
 * Route (any objective whose spot is on a roof, or the player on a roof with the spot
 * below): "Climb the ladder up to the roof in Harbor Row." (the ladder's foot), "Jump across
 * to the next roof." (the edge to jump from), "Ride the zip line to the next roof.",
 * "Climb down the ladder." / "Drop down to the street." Text is engine-written from spec
 * names and the built world only.
 */
import { EXPLORE, plural, type Climb, type Objective, type Secret } from "@gen/spec";
import type { QuestData } from "../../data";
import type { Plan, Planner, Spot } from "../../guide/plan";
import { OBJECTIVE_GUIDES, ROUTE_GUIDES } from "../../guide/registry";
import { indefinite, progressOf, sentence } from "../../guide/words";
import { core } from "../core";
import { cache, ed, roofUnder, type ExploreCache } from "./data";
import { discoverCount } from "./logic";

const CLIMB_NAME: Record<string, string> = { ladder: "the ladder", pipe: "the drainpipe", vines: "the vines", stairs: "the stairs" };
export const climbName = (kind: string) => CLIMB_NAME[kind] ?? "the ladder";

/** The kind of a point of interest in words: "race_start" -> "race start". */
const kindWords = (kind: string) => kind.replace(/_/g, " ");

/** The nearest place a discover objective still counts, from the player (other areas through their doors). */
export function discoverTarget(g: Planner["g"], ref: string): { spot: Spot; secret?: Secret; poi?: string } | null {
  const c = cache(g);
  const p = g.player;
  if (ref === "secret" || ref === "collectible") {
    const d = ed(g);
    let best: { s: Secret; v: number } | null = null;
    for (const list of c.secrets.values())
      for (const s of list) {
        if (d.found.includes(s.id) || (ref === "collectible" && s.kind !== "collectible")) continue;
        let v: number;
        if (s.area === g.area.id) v = Math.hypot(s.x - p.x, s.y - p.y) + (s.level !== d.level ? 25 : 0);
        else {
          // Inside a building: from its door; leaving this building first when the player is in another.
          const b = c.buildings[c.interiorOf.get(s.area) ?? -1];
          if (!b?.door) continue;
          v = (g.area.id === c.open?.id ? Math.hypot(b.door.x - p.x, b.door.y - p.y) : 60) + 12;
        }
        if (s.level > 0) v += 15;
        if (!best || v < best.v) best = { s, v };
      }
    if (!best) return null;
    const s = best.s;
    return { spot: { area: s.area, x: s.x, y: s.y, label: secretLabel(g, s) }, secret: s };
  }
  const a = c.open;
  if (!a) return null;
  const seen = new Set(core(g).found);
  const home = g.spec.open?.home ?? "";
  let best: { id: string; x: number; y: number; name: string; v: number } | null = null;
  const from = g.area.id === a.id ? p : (a.anchors[`door:${g.area.id}`] ?? p);
  for (const poi of a.open!.pois) {
    if (poi.id === home || seen.has(poi.id) || (ref && poi.kind !== ref)) continue;
    const at = poi.door ?? poi;
    const v = Math.hypot(at.x - from.x, at.y - from.y);
    if (!best || v < best.v) best = { id: poi.id, x: at.x, y: at.y, name: poi.name, v };
  }
  if (!best) return null;
  return { spot: { area: a.id, x: best.x, y: best.y, label: ref ? indefinite(kindWords(ref)) : "a new place" }, poi: best.id };
}

/** The game's collectible by name ("Silver Flasks"), or plain words when it has none. */
function collectibleName(g: Planner["g"], many: boolean): string {
  const it = g.spec.items.find((i) => i.id === g.spec.open?.explore?.collectible);
  return it ? (many ? plural(it.name) : it.name) : many ? "hidden finds" : "a hidden find";
}

function secretLabel(g: Planner["g"], s: Secret): string {
  if (s.kind === "stash") return "the hidden stash";
  const it = g.spec.items.find((i) => i.id === s.item);
  return it ? `the ${it.name}` : "the hidden find";
}

function discover(p: Planner, o: Objective, q: QuestData | null): Plan | null {
  const g = p.g;
  const n = Math.max(1, o.n);
  const have = q ? Math.min(n, Math.max(0, discoverCount(g, o.ref).found - q.base)) : 0;
  const t = discoverTarget(g, o.ref);
  const prog = progressOf(have, n);
  if (!t) return { text: sentence(`Explore to find ${o.ref === "secret" ? "hidden things" : o.ref === "collectible" ? collectibleName(g, true) : o.ref ? indefinite(kindWords(o.ref)) : "new places"}${prog}`), reason: "", spot: null };
  const where = p.c.where(t.spot.area, t.spot);
  if (t.secret) {
    const verb = t.secret.kind === "collectible" ? "Pick up" : t.secret.kind === "note" ? "Read" : "Search";
    const up = t.secret.level > 0 ? " on a roof" : "";
    return p.go({ text: sentence(`${verb} ${t.spot.label}${up} ${where}${prog}`), reason: "", spot: t.spot });
  }
  const what = o.ref ? indefinite(kindWords(o.ref)) : "a new place";
  return p.go({ text: sentence(`Find ${what}: one is ${where}${prog}`), reason: "", spot: t.spot });
}

/* ----------------------------------------------------------------- roofs */

/** Roofs reachable from `from` over jumps and zip lines, with the first hop of the way to each. */
function roofPaths(c: ExploreCache, from: number): Map<number, { kind: "jump" | "zip" | "here"; first: number; climb?: Climb }> {
  const out = new Map<number, { kind: "jump" | "zip" | "here"; first: number; climb?: Climb }>();
  out.set(from, { kind: "here", first: from });
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const a = q[h]!;
    for (const l of c.links.get(a) ?? []) {
      if (out.has(l.to)) continue;
      const prev = out.get(a)!;
      out.set(l.to, prev.kind === "here" ? { kind: l.kind, first: l.to, climb: l.climb } : prev);
      q.push(l.to);
    }
  }
  return out;
}

/** A point just inside roof `a`'s edge facing roof `b`. */
export function edgeToward(c: ExploreCache, a: number, b: number): { x: number; y: number } {
  const A = c.buildings[a]!.rect, B = c.buildings[b]!.rect;
  const oy0 = Math.max(A.y, B.y), oy1 = Math.min(A.y + A.h, B.y + B.h);
  const ox0 = Math.max(A.x, B.x), ox1 = Math.min(A.x + A.w, B.x + B.w);
  const inset = EXPLORE.edgeMargin + 0.15;
  if (oy1 - oy0 >= 2) {
    const y = Math.floor((oy0 + oy1) / 2) + 0.5;
    return B.x >= A.x + A.w ? { x: A.x + A.w - inset, y } : { x: A.x + inset, y };
  }
  const x = Math.floor((ox0 + ox1) / 2) + 0.5;
  return B.y >= A.y + A.h ? { x, y: A.y + A.h - inset } : { x, y: A.y + inset };
}

/** A point at roof `a`'s edge above walkable street, nearest (tx, ty). */
export function dropEdge(c: ExploreCache, a: number, tx: number, ty: number): { x: number; y: number } | null {
  const open = c.open!;
  const N = open.w;
  const r = c.buildings[a]!.rect;
  const inset = EXPLORE.edgeMargin + 0.15;
  let best: { x: number; y: number; d: number } | null = null;
  const consider = (ox: number, oy: number, x: number, y: number) => {
    if (ox < 0 || oy < 0 || ox >= N || oy >= N || open.tiles[oy * N + ox] !== 0 || c.roofAt[oy * N + ox]) return;
    if (roofUnder(c, x, y) !== a) return;
    const d = Math.hypot(x - tx, y - ty);
    if (!best || d < best.d) best = { x, y, d };
  };
  for (let x = r.x; x < r.x + r.w; x++) { consider(x, r.y - 1, x + 0.5, r.y + inset); consider(x, r.y + r.h, x + 0.5, r.y + r.h - inset); }
  for (let y = r.y; y < r.y + r.h; y++) { consider(r.x - 1, y, r.x + inset, y + 0.5); consider(r.x + r.w, y, r.x + r.w - inset, y + 0.5); }
  const b = best as { x: number; y: number } | null;
  return b ? { x: b.x, y: b.y } : null;
}

/** The way onto or off the roofs for a spot, or undefined when nothing stands between. */
function roofRoute(p: Planner, s: Spot): Plan | null | undefined {
  const g = p.g;
  if (!g.spec.open?.explore) return undefined;
  const c = cache(g);
  if (!c.open || s.area !== c.open.id || g.area.id !== c.open.id) return undefined;
  const d = ed(g);
  if (d.act) return undefined;
  const target = roofUnder(c, s.x, s.y);
  const where = p.c.where(c.open.id, s);
  if (d.level > 0 && d.roof >= 0) {
    const paths = roofPaths(c, d.roof);
    if (target >= 0) {
      const hop = paths.get(target);
      if (hop?.kind === "here" || (hop && c.buildings[target]!.floors === c.buildings[d.roof]!.floors && hop.kind === "jump" && edgeGap(c, d.roof, hop.first) === 0)) return undefined;
      if (hop?.kind === "jump") {
        const e = edgeToward(c, d.roof, hop.first);
        return { text: sentence("Jump across to the next roof"), reason: `${capital(s.label)} is on another roof.`, spot: { area: c.open.id, x: e.x, y: e.y, label: "the roof edge" } };
      }
      if (hop?.kind === "zip" && hop.climb) return { text: sentence("Ride the zip line to the next roof"), reason: `${capital(s.label)} is on another roof.`, spot: { area: c.open.id, x: hop.climb.x, y: hop.climb.y, label: "the zip line" } };
    }
    // Down to the street: the way the player came up when it is on this roof, else a drop.
    const ladder = c.climbs.find((cl) => cl.kind !== "zipline" && cl.building === d.roof);
    if (ladder) return { text: sentence(`Climb down ${climbName(ladder.kind)}`), reason: target >= 0 ? `${capital(s.label)} is on a roof you cannot reach from here.` : `${capital(s.label)} is down in the street.`, spot: { area: c.open.id, x: ladder.to.x, y: ladder.to.y, label: climbName(ladder.kind) } };
    const e = dropEdge(c, d.roof, s.x, s.y);
    if (e) return { text: sentence("Drop down to the street"), reason: `${capital(s.label)} is down in the street.`, spot: { area: c.open.id, x: e.x, y: e.y, label: "the roof edge" } };
    return undefined;
  }
  if (target < 0) return undefined;
  // From the street: the nearest way up that leads (over jumps and zip lines) to the target's roof.
  let best: { cl: Climb; v: number } | null = null;
  for (const cl of c.climbs) {
    if (cl.kind === "zipline") continue;
    const paths = roofPaths(c, cl.building);
    if (!paths.has(target)) continue;
    const v = Math.hypot(cl.x - g.player.x, cl.y - g.player.y);
    if (!best || v < best.v) best = { cl, v };
  }
  if (!best) return null;
  if (!g.has("climb")) return { text: sentence(`Find a way up to the roof ${where}`), reason: `${capital(s.label)} is on a roof, and climbing needs the climb ability.`, spot: null };
  const cl = best.cl;
  return p.go({ text: sentence(`Climb ${climbName(cl.kind)} up to the roof ${where}`), reason: `${capital(s.label)} is on a roof.`, spot: { area: c.open.id, x: cl.x, y: cl.y, label: climbName(cl.kind) } });
}

const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

function edgeGap(c: ExploreCache, a: number, b: number): number {
  const A = c.buildings[a]!.rect, B = c.buildings[b]!.rect;
  if (B.x === A.x + A.w || A.x === B.x + B.w || B.y === A.y + A.h || A.y === B.y + B.h) return 0;
  return 1;
}

export function registerExploreGuide(): void {
  OBJECTIVE_GUIDES.discover = { describe: discover };
  ROUTE_GUIDES.push(roofRoute);
}


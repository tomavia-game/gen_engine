/**
 * Races: n checkpoints spaced evenly along the race's road route from the start landmark (ref)
 * to the finish (to), the last one at the finish. Each checkpoint is a `race_gate` object
 * (drawn as a ring) tagged to the stage; passing within reach of the next one, in order,
 * counts it and emits a `race` event.
 *
 * The route is at least `MISSION.raceMinRoute` tiles for the mission's reward tier (issue #110:
 * the shortest road between two places of one district made races of six seconds). A shorter
 * way to the finish is routed through places of the start's and the finish's districts (the
 * place that brings the route nearest the minimum first, at most `MISSION.raceWaypoints`), then
 * by laps back to the start and out again, all on roads of districts the player can reach now. Deterministic:
 * places in world order, ties to the first.
 */
import { MISSION, districtAt, type Area, type Objective } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { ObjectImpl } from "../../objects";
import { spawnObject } from "../../objects";
import { openArea } from "../core";
import { questDef, type StageData } from "./data";
import { landmarkPoint } from "./places";
import { alongPath, pathLength, roadLengths, roadPath, type NodeOk, type Pt } from "./roads";
import { reachableDistricts } from "../city/places";

/** Waypoints closer than this to the start, the finish or each other add nothing worth racing. */
const NEAR = 20;
/** Most laps a race is given to reach its length. */
const LAPS = 6;

/** The shortest race route for a mission's reward tier (0 or unknown: the lowest). */
export function raceMinRoute(tier: number): number {
  const t = Math.min(5, Math.max(1, Math.round(tier) || 1));
  return MISSION.raceMinRoute[t - 1]!;
}

function nearestRoadPoint(a: Area, p: Pt, ok?: NodeOk): Pt | null {
  const nodes = a.open?.roads.nodes ?? [];
  let best: Pt | null = null;
  let bd = Infinity;
  for (const n of nodes) {
    if (ok && !ok(n.x, n.y)) continue;
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = { x: n.x, y: n.y });
  }
  return best;
}

/**
 * The race's road route from s to end, at least `min` tiles long where the districts allow it. With `ok`, the
 * route keeps to road nodes it accepts (the districts the player can reach now: a checkpoint behind a seal could
 * never be passed). Each round of choosing a waypoint costs two road searches (from the last stop, and from the
 * finish), not two per place (review m3: hundreds of searches in the tick a race began).
 */
export function raceRoute(a: Area, s: Pt, end: Pt, min: number, districts: ReadonlySet<string>, ok?: NodeOk): Pt[] {
  const legs = new Map<string, Pt[]>();
  const legOf = (u: Pt, v: Pt): Pt[] => {
    const key = `${u.x},${u.y}>${v.x},${v.y}`;
    let leg = legs.get(key);
    if (!leg) legs.set(key, (leg = roadPath(a, u, v, ok)));
    return leg;
  };
  const join = (pts: Pt[]): Pt[] => {
    const out: Pt[] = [];
    for (let i = 1; i < pts.length; i++) {
      const leg = legOf(pts[i - 1]!, pts[i]!);
      out.push(...(out.length ? leg.slice(1) : leg));
    }
    return out;
  };
  let stops: Pt[] = [s, end];
  let route = join(stops);
  if (pathLength(route) >= min) return route;
  const d = (u: Pt, v: Pt) => Math.hypot(u.x - v.x, u.y - v.y);
  const cands: Pt[] = [];
  for (const p of a.open?.pois ?? []) {
    if (!districts.has(p.district)) continue;
    const q = nearestRoadPoint(a, p, ok);
    if (q && d(q, s) >= NEAR && d(q, end) >= NEAR && !cands.some((c) => d(c, q) < NEAR)) cands.push(q);
  }
  const toEnd = cands.length ? roadLengths(a, end, ok) : () => 0;
  // Each waypoint goes in before the finish: the one whose road route comes nearest the minimum (over it preferred).
  for (let k = 0; k < MISSION.raceWaypoints && pathLength(route) < min && cands.length; k++) {
    const last = stops[stops.length - 2]!;
    const before = pathLength(join(stops.slice(0, -1)));
    const fromLast = roadLengths(a, last, ok);
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i]!;
      if (stops.some((x) => d(x, c) < NEAR)) continue;
      const len = before + fromLast(c) + toEnd(c);
      const score = len >= min ? len - min : (min - len) * 2;
      if (score < bestScore) (bestScore = score), (best = i);
    }
    if (best < 0) break;
    stops = [...stops.slice(0, -1), cands[best]!, end];
    cands.splice(best, 1);
    route = join(stops);
  }
  // Laps: back to the start and round again, until the race is long enough.
  const lap = route;
  const back = legOf(end, s).slice(1);
  for (let l = 1; l < LAPS && pathLength(route) < min; l++) route = [...route, ...back, ...lap.slice(1)];
  return route;
}

/** The districts a race may be routed through: those of its start and its finish. */
function raceDistricts(a: Area, ids: string[], pts: Pt[]): Set<string> {
  const out = new Set<string>();
  const pois = a.open?.pois ?? [];
  for (const id of ids) {
    const p = pois.find((x) => x.id === id);
    if (p) out.add(p.district);
  }
  for (const pt of pts) {
    if (out.size >= 2) break;
    let best = "";
    let bd = Infinity;
    for (const p of pois) {
      const dd = (p.x - pt.x) ** 2 + (p.y - pt.y) ** 2;
      if (dd < bd) (bd = dd), (best = p.district);
    }
    if (best) out.add(best);
  }
  return out;
}

/** The road route of a race objective (empty when its finish is not on the open map). `tier` is the mission's reward tier. */
export function raceRouteOf(g: Game, o: Objective, from: Pt, tier = 1): Pt[] {
  const a = openArea(g);
  if (!a) return [];
  const start = landmarkPoint(g, o.ref);
  const end = landmarkPoint(g, o.to);
  const s = start && start.area === a.id ? { x: start.x, y: start.y } : from;
  if (!end || end.area !== a.id) return [];
  // Districts the player can reach now, and those of the start and the finish whatever they are.
  const districts = raceDistricts(a, [o.ref, o.to], [s, end]);
  const reach = reachableDistricts(g);
  for (const d of districts) reach.add(d);
  const ok: NodeOk = (x, y) => reach.has(districtAt(a, x, y));
  return raceRoute(a, s, { x: end.x, y: end.y }, raceMinRoute(tier), new Set([...districts].filter((d) => reach.has(d))), ok);
}

/** Finer steps a checkpoint may move along the route to stay clear of the start line. */
const NUDGE = 4;

/**
 * The checkpoints of a race objective, spaced along its route. A lap comes back past the start: a checkpoint
 * before the finish that would sit on the start line moves a little along the route, so passing the start
 * never counts the next one as well.
 */
export function raceGates(g: Game, o: Objective, from: Pt, tier = 1): Pt[] {
  const route = raceRouteOf(g, o, from, tier);
  if (!route.length) return [];
  const n = Math.max(1, o.n);
  const fine = alongPath(route, n * NUDGE);
  const s = route[0]!;
  const clear = (p: Pt) => Math.hypot(p.x - s.x, p.y - s.y) > MISSION.arriveRadius * 3;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const at = (i + 1) * NUDGE - 1;
    let pick = fine[at]!;
    if (i < n - 1 && !clear(pick)) for (let j = 1; j < NUDGE; j++) {
      const c = fine[at + j] ?? fine[at - j];
      if (c && clear(c)) { pick = c; break; }
      const b = fine[at - j];
      if (b && clear(b)) { pick = b; break; }
    }
    out.push(pick);
  }
  return out;
}

/** The reward tier of the mission a race belongs to. */
export function raceTier(g: Game, quest: string): number {
  return questDef(g, quest)?.mission?.reward ?? 1;
}

/** Set out the checkpoints for a stage (on begin and retry). */
export function beginRace(g: Game, s: StageData, o: Objective): void {
  s.gates = raceGates(g, o, g.player, raceTier(g, s.quest));
  s.c.gate = 0;
  if (!g.area.open) return;
  s.gates.forEach((pt, i) => {
    const e = spawnObject(g, { uid: "", kind: "object", ref: "race_gate", objectType: "race_gate", x: pt.x, y: pt.y });
    if (!e) return;
    e.ai.owMission = s.quest;
    e.ai.owGate = i;
  });
}

/** Per playing tick: pass the next checkpoint. */
export function tickRace(g: Game, s: StageData, _o: Objective): void {
  const i = s.c.gate ?? 0;
  const next = s.gates[i];
  if (!next || !g.area.open) return;
  const p = g.player;
  const r = MISSION.arriveRadius * 2;
  if ((p.x - next.x) ** 2 + (p.y - next.y) ** 2 > r * r) return;
  s.c.gate = i + 1;
  g.emit({ t: "race", quest: s.quest, i: i + 1, of: s.gates.length, x: next.x, y: next.y });
  for (const e of g.d.state.entities as Entity[]) if (e.ai.owMission === s.quest && e.ai.owGate === i) g.remove(e);
  g.d.guideDirty = true;
}

/** `race_gate`: a checkpoint ring. It does nothing on its own; the race objective counts it. */
export const RACE_GATE: ObjectImpl = {
  init(_g, e) {
    setAnim(e, "idle");
  },
};

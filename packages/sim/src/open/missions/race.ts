import { MISSION, type Area, type Objective } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { ObjectImpl } from "../../objects";
import { spawnObject } from "../../objects";
import { openArea } from "../core";
import { questDef, type StageData } from "./data";
import { landmarkPoint } from "./places";
import { alongPath, pathLength, roadPath, type Pt } from "./roads";

const NEAR = 20;
const LAPS = 6;

export function raceMinRoute(tier: number): number {
  const t = Math.min(5, Math.max(1, Math.round(tier) || 1));
  return MISSION.raceMinRoute[t - 1]!;
}

function nearestRoadPoint(a: Area, p: Pt): Pt | null {
  const nodes = a.open?.roads.nodes ?? [];
  let best: Pt | null = null;
  let bd = Infinity;
  for (const n of nodes) {
    const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = { x: n.x, y: n.y });
  }
  return best;
}

export function raceRoute(a: Area, s: Pt, end: Pt, min: number, districts: ReadonlySet<string>): Pt[] {
  const join = (pts: Pt[]): Pt[] => {
    const out: Pt[] = [];
    for (let i = 1; i < pts.length; i++) {
      const leg = roadPath(a, pts[i - 1]!, pts[i]!);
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
    const q = nearestRoadPoint(a, p);
    if (q && d(q, s) >= NEAR && d(q, end) >= NEAR && !cands.some((c) => d(c, q) < NEAR)) cands.push(q);
  }
  for (let k = 0; k < MISSION.raceWaypoints && pathLength(route) < min && cands.length; k++) {
    let best = -1;
    let bestScore = Infinity;
    let bestRoute = route;
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i]!;
      if (stops.some((x) => d(x, c) < NEAR)) continue;
      const r = join([...stops.slice(0, -1), c, end]);
      const len = pathLength(r);
      const score = len >= min ? len - min : (min - len) * 2;
      if (score < bestScore) (bestScore = score), (best = i), (bestRoute = r);
    }
    if (best < 0) break;
    stops = [...stops.slice(0, -1), cands[best]!, end];
    cands.splice(best, 1);
    route = bestRoute;
  }
  const lap = route;
  for (let l = 1; l < LAPS && pathLength(route) < min; l++) route = [...route, ...roadPath(a, end, s).slice(1), ...lap.slice(1)];
  return route;
}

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

export function raceRouteOf(g: Game, o: Objective, from: Pt, tier = 1): Pt[] {
  const a = openArea(g);
  if (!a) return [];
  const start = landmarkPoint(g, o.ref);
  const end = landmarkPoint(g, o.to);
  const s = start && start.area === a.id ? { x: start.x, y: start.y } : from;
  if (!end || end.area !== a.id) return [];
  return raceRoute(a, s, { x: end.x, y: end.y }, raceMinRoute(tier), raceDistricts(a, [o.ref, o.to], [s, end]));
}

const NUDGE = 4;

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

export function raceTier(g: Game, quest: string): number {
  return questDef(g, quest)?.mission?.reward ?? 1;
}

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

export const RACE_GATE: ObjectImpl = {
  init(_g, e) {
    setAnim(e, "idle");
  },
};

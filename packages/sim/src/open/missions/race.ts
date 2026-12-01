/**
 * Races: n checkpoints spaced evenly along the road route from the start landmark (ref)
 * to the finish (to), the last one at the finish. Each checkpoint is a `race_gate` object
 * (drawn as a ring) tagged to the stage; passing within reach of the next one, in order,
 * counts it and emits a `race` event.
 */
import { MISSION, type Objective } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { ObjectImpl } from "../../objects";
import { spawnObject } from "../../objects";
import { openArea } from "../core";
import type { StageData } from "./data";
import { landmarkPoint } from "./places";
import { alongPath, roadPath } from "./roads";

/** The checkpoints of a race objective, from the world's roads. */
export function raceGates(g: Game, o: Objective, from: { x: number; y: number }): { x: number; y: number }[] {
  const a = openArea(g);
  if (!a) return [];
  const start = landmarkPoint(g, o.ref);
  const end = landmarkPoint(g, o.to);
  const s = start && start.area === a.id ? start : from;
  if (!end || end.area !== a.id) return [];
  return alongPath(roadPath(a, s, end), Math.max(1, o.n));
}

/** Set out the checkpoints for a stage (on begin and retry). */
export function beginRace(g: Game, s: StageData, o: Objective): void {
  s.gates = raceGates(g, o, g.player);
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

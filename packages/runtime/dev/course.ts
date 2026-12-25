import { FeelSpec, type BuiltWorld, type GameSpec, type InputFrame, type Sim, type SimEvent, type SimOptions } from "@gen/spec";
import { worldFor } from "./worlds";

export interface CourseStep {
  f: InputFrame;
  tick: number;
  mode: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  flags: number;
  hp: number;
  events: SimEvent[];
}

export interface CourseLog {
  seed: number;
  balance: Record<string, number> | null;
  steps: CourseStep[];
}

const KEPT = new Set<SimEvent["t"]>(["hit", "player_hurt", "move_fx", "attack", "shake", "hitstop", "death"]);

export function feelFromQuery(text: string): unknown {
  const [model, ...rest] = text.split(",");
  const out: Record<string, unknown> = { model };
  for (const part of rest) {
    const [k, v] = part.split(":");
    if (k && v !== undefined) out[k] = /^\d+$/.test(v) ? Number(v) : v;
  }
  return out;
}

export function withFeel(base: GameSpec, feel: string | null): GameSpec {
  return feel ? { ...base, feel: FeelSpec.parse(feelFromQuery(feel)) } : base;
}

export function courseSpec(base: GameSpec, feel: string | null, abilities: string[]): GameSpec {
  const felt = withFeel(base, feel);
  return {
    ...felt, quests: [], rules: [], dialogues: [], npcs: [], regions: felt.regions.filter((r) => r.id === felt.start),
    win: { ...felt.win, kind: "flag", ref: "course_never_ends", text: "A flat test course" }, text: { ...felt.text, intro: [], hints: [] },
    player: { ...felt.player, abilities: [...new Set([...felt.player.abilities, ...abilities])] as GameSpec["player"]["abilities"] },
  };
}

export function courseWorld(spec: GameSpec, enemyAt: number | null): BuiltWorld {
  const w = worldFor(spec.meta.view === "side" ? "sideCourse" : "topCourse", { id: spec.start, regionId: spec.start });
  const a = w.areas[w.startArea]!;
  const s = a.anchors.start!;
  const foe = spec.enemies[0];
  if (enemyAt !== null && foe) a.spawns.push({ uid: "course_foe", kind: "enemy", ref: foe.id, x: s.x + enemyAt, y: s.y });
  return w;
}

export function courseStep(sim: Sim, f: InputFrame): CourseStep {
  const s = sim.state;
  const p = s.entities.find((e) => e.id === s.player.entity);
  return { f: { ...f }, tick: s.tick, mode: s.mode, x: p?.x ?? 0, y: p?.y ?? 0, vx: p?.vx ?? 0, vy: p?.vy ?? 0, flags: p?.flags ?? 0, hp: s.player.hp, events: [] };
}

export function recorded(sim: Sim, o: SimOptions, log: CourseLog): Sim {
  log.seed = o.seed;
  log.balance = o.balance ?? null;
  log.steps = [];
  const step = sim.step.bind(sim);
  const drain = sim.drainEvents.bind(sim);
  sim.step = (f) => {
    step(f);
    log.steps.push(courseStep(sim, f));
  };
  sim.drainEvents = () => {
    const events = drain();
    const last = log.steps[log.steps.length - 1];
    if (last) for (const e of events) if (KEPT.has(e.t)) last.events.push(e);
    return events;
  };
  return sim;
}

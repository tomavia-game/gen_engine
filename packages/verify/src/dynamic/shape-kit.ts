import type { BuiltWorld, Difficulty, GameSpec, InputFrame, Sim, SimEvent, SimState, UiCommand } from "@gen/spec";
import { HUMAN, NO_INPUT, PROFILE_FOR } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { TEMPER } from "./human/fight";
import { Human } from "./human/human";
import { playthrough } from "./playtest";
import type { Bot, PlaytestRun } from "./bot";
import type { ShapeStyle } from "./shape";
import type { SkillLevel } from "./skill";

export const NO_HINTS = { flags: new Set<string>(), steps: [] };

const worlds = new WeakMap<GameSpec, Map<number, BuiltWorld>>();

export function worldOf(spec: GameSpec, seed: number): BuiltWorld {
  const of = worlds.get(spec) ?? new Map<number, BuiltWorld>();
  worlds.set(spec, of);
  let w = of.get(seed);
  if (!w) of.set(seed, (w = buildWorld(spec, seed)));
  return w;
}

export interface Played {
  bot: Bot;
  run: PlaytestRun;
  state: SimState;
}

export function play(spec: GameSpec, seed: number, style: ShapeStyle = {}, skill: SkillLevel = "mid", maxSeconds = 1500): Played {
  const { bot, run } = playthrough(spec, worldOf(spec, seed), { seed, hints: NO_HINTS, style, skill, maxSeconds });
  return { bot, run, state: bot.state };
}

export function playAsPerson(spec: GameSpec, seed: number, difficulty: Difficulty, style: ShapeStyle = {}, maxSeconds = 2400): Played {
  const profile = HUMAN[PROFILE_FOR[difficulty]];
  const { bot, run } = playthrough(spec, worldOf(spec, seed), { seed, hints: NO_HINTS, style, skill: TEMPER[profile.id], maxSeconds, maxBossAttempts: profile.bossTries, human: new Human(profile, seed) });
  return { bot, run, state: bot.state };
}

export const told = (p: Played): string => `${p.run.result.outcome} after ${p.run.result.seconds}s ${JSON.stringify(p.run.result.stuck ?? {})}`;

export function startSim(spec: GameSpec, seed = 1): Sim {
  return createSim({ spec, world: worldOf(spec, seed), seed, autostart: true });
}

export function put(sim: Sim, area: string, x: number, y: number): void {
  sim.inject({ area, pos: { x, y } });
}

export function command(sim: Sim, ui: UiCommand): SimEvent[] {
  sim.step({ ...NO_INPUT, ui });
  return sim.drainEvents();
}

export function idle(sim: Sim, seconds: number, input: InputFrame = NO_INPUT): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    sim.step(input);
    out.push(...sim.drainEvents());
  }
  return out;
}

export function placeOf(world: BuiltWorld, ref: string): { area: string; x: number; y: number } {
  for (const [area, a] of Object.entries(world.areas)) {
    const sp = a.spawns.find((s) => s.ref === ref);
    if (sp) return { area, x: sp.x, y: sp.y };
    const at = a.anchors[ref];
    if (at) return { area, x: at.x, y: at.y };
  }
  throw new Error(`nothing called ${ref} in the world`);
}

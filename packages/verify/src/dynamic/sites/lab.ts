import type { BuiltWorld, GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { Bot } from "../bot";
import type { Human } from "../human/human";
import type { SiteTry } from "./run";
import { unpowered } from "./without";

export interface LabRun {
  passed: boolean;
  seconds: number;
  tries: SiteTry[];
  log: string[];
  damage: number;
}

export function runLab(spec: GameSpec, world: BuiltWorld, o: { seed: number; off?: boolean; seconds?: number; human?: Human }): LabRun {
  const bot = new Bot(createSim({ spec: o.off ? unpowered(spec) : spec, world, seed: o.seed }), spec, { seed: o.seed, ...(o.human ? { human: o.human } : {}) });
  bot.sites!.off = !!o.off;
  const all = Object.values(world.areas).flatMap((a) => (a.sites ?? []).filter((s) => s.required).map((s) => `${a.id}/${s.id}`));
  const done = () => all.every((k) => bot.state.power?.passed?.includes(k));
  const end = (o.seconds ?? 90) * 60;
  while (!done() && bot.tick < end && bot.state.mode !== "won") {
    const t = bot.tick;
    bot.decideAndStep();
    if (bot.tick === t) bot.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  }
  return { passed: done(), seconds: bot.tick / 60, tries: [...bot.sites!.tries.values()], log: bot.log, damage: bot.state.stats.damageTaken };
}


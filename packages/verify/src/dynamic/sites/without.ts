import { Button, Flag, NO_INPUT, type BuiltWorld, type GameSpec, type InputFrame, type Site } from "@gen/spec";
import { createSim } from "@gen/sim";
import { everAbilities } from "@gen/worldgen";
import { Bot } from "../bot";

const PLAN_SECONDS = 9;
const RUSH_SECONDS = 9;
const TRIALS = 160;

function rushInput(bot: Bot, s: Site): InputFrame {
  const me = bot.me();
  const dx = s.goal.x - me.x;
  const dy = s.goal.y - me.y;
  const t = bot.tick;
  if (!bot.side) {
    const d = Math.hypot(dx, dy) || 1;
    const wave = Math.sin(t / 25) * 0.7;
    return { ...NO_INPUT, moveX: dx / d - (dy / d) * wave, moveY: dy / d + (dx / d) * wave, buttons: t % 40 === 0 ? Button.Dash : 0 };
  }
  const dir = Math.sign(dx) || 1;
  const grounded = (me.flags & Flag.Grounded) !== 0;
  const edge = !bot.sim.solidAt(me.x + dir * 0.6, me.y + 0.3) || bot.sim.solidAt(me.x + dir * 0.8, me.y - 0.5);
  const press = grounded ? edge : me.vy > -2 && t % 14 > 1;
  return { ...NO_INPUT, moveX: dir, buttons: (press || me.vy < -2 ? Button.Jump : 0) | (!grounded && me.vy > 1 && t % 20 === 0 ? Button.Dash : 0) };
}

export const unpowered = (spec: GameSpec): GameSpec => ({ ...spec, signature: { ...spec.signature!, use: "tap" } });

export function passableWithout(spec: GameSpec, world: BuiltWorld, area: string, s: Site, seed: number): boolean {
  const key = `${area}/${s.id}`;
  const play = (how: "plan" | "rush"): boolean => {
    const sim = createSim({ spec: unpowered(spec), world, seed, autostart: true });
    sim.inject({ area, pos: s.entry ?? s.goal, abilities: everAbilities(spec) });
    const bot = new Bot(sim, spec, { seed, maxTrials: TRIALS });
    bot.sites!.off = true;
    bot.syncArea();
    const end = bot.tick + (how === "plan" ? PLAN_SECONDS : RUSH_SECONDS) * 60;
    while (bot.tick < end) {
      if (bot.state.power?.passed?.includes(key)) return true;
      if (bot.state.mode !== "playing" || bot.state.areaId !== area) return false;
      const t = bot.tick;
      if (how === "plan" && s.power === "pour") bot.decideAndStep();
      else if (how === "plan") bot.sites!.play();
      else bot.step(rushInput(bot, s));
      if (bot.tick === t) bot.step(NO_INPUT);
    }
    return false;
  };
  return play("plan") || play("rush");
}

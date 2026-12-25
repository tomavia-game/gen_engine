import { Button, Flag, NO_INPUT, type InputFrame } from "@gen/spec";
import type { Bot } from "../bot";

export interface Leap {
  back: number;
  run: number;
  hold: number;
}

const HOLDS = [8, 13, 18, 24, 34];
const RUNS = [0, 5, 10, 16, 24];
const LONG = 110;
const REST = 24;
const hopeless = new WeakMap<Bot, number>();

const near = (bot: Bot, x: number, y: number): boolean => {
  const p = bot.me();
  return (p.flags & Flag.Grounded) !== 0 && Math.abs(p.y - y) < 0.15 && Math.abs(p.x - x) < 1.6;
};

function* frames(bot: Bot, l: Leap, x: number, extra: number): Generator<InputFrame> {
  const dir = Math.sign(x - bot.me().x) || 1;
  const x0 = bot.me().x;
  for (let t = 0; t < 40 && Math.abs(bot.me().x - x0) < l.back; t++) yield { ...NO_INPUT, moveX: -dir, buttons: extra };
  for (let t = 0; t < l.run; t++) yield { ...NO_INPUT, moveX: dir, buttons: extra };
  for (let t = 0; t < LONG; t++) {
    const p = bot.me();
    if (t > 6 && p.flags & Flag.Grounded) return;
    const dx = x - p.x;
    const ahead = p.vx * 0.09;
    const moveX = Math.abs(dx) < 0.2 ? 0 : Math.abs(dx) < Math.abs(ahead) ? -Math.sign(p.vx) * 0.4 : Math.sign(dx);
    yield { ...NO_INPUT, moveX, buttons: (t < l.hold ? Button.Jump : 0) | extra };
  }
}

export function findLeap(bot: Bot, x: number, y: number, extra: number): Leap | null {
  const good: Leap[] = [];
  if (bot.trialsLeft < 60 || bot.tick < (hopeless.get(bot) ?? 0)) return null;
  for (const back of [0, 1.2]) {
    for (const run of RUNS)
      for (const hold of HOLDS) {
        const l = { back, run, hold };
        let ok = false;
        bot.trial(() => {
          const hurt = bot.state.stats.damageTaken;
          for (const f of frames(bot, l, x, extra)) bot.step(f);
          for (let i = 0; i < 5; i++) bot.step({ ...NO_INPUT, buttons: extra });
          ok = near(bot, x, y) && bot.state.stats.damageTaken === hurt;
          return false;
        }, false);
        if (ok) good.push(l);
      }
    if (good.length) break;
  }
  if (!good.length) hopeless.set(bot, bot.tick + REST);
  return good.length ? good[Math.floor(good.length / 2)]! : null;
}

export function leap(bot: Bot, l: Leap, x: number, y: number, extra: number): boolean {
  const area = bot.state.areaId;
  for (const f of frames(bot, l, x, extra)) {
    bot.step(f);
    if (bot.state.mode !== "playing" || bot.state.areaId !== area) return false;
  }
  return near(bot, x, y);
}

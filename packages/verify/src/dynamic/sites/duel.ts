import { Button, Flag, NO_INPUT, type InputFrame, type PowerView } from "@gen/spec";
import type { Bot } from "../bot";
import { Combat } from "../combat";

export function duelInput(bot: Bot, v: PowerView, use: (f: InputFrame) => InputFrame): InputFrame {
  const me = bot.me();
  const foe = v.duel;
  if (!foe) return { ...NO_INPUT, moveX: bot.side ? 1 : 0, moveY: bot.side ? 0 : -1 };
  const dx = foe.x - me.x;
  const dy = foe.y - me.y;
  const d = Math.hypot(dx, dy);
  const reach = Math.min(bot.primaryRanged() ? 5 : bot.meleeReach() * 0.85, 5);
  const aim = { aimX: dx / (d || 1), aimY: dy / (d || 1) };
  if (foe.open) {
    const close = d > reach;
    const flipped = bot.side && (me.flags & Flag.Flipped) !== 0;
    const strike = bot.tick % 6 === 0 ? Button.Attack : 0;
    const f: InputFrame = { ...NO_INPUT, ...aim, moveX: close ? Math.sign(dx) : Math.sign(dx) * 0.2, moveY: bot.side ? 0 : close ? dy / (d || 1) : 0, buttons: strike };
    if (!bot.side && close) f.moveX = dx / (d || 1);
    return flipped && v.power === "gravity_flip" && Math.abs(dy) > 2 ? use(f) : f;
  }
  if (d < 5) return use({ ...NO_INPUT, ...aim, moveX: d < 2.5 ? -Math.sign(dx) : 0, moveY: bot.side || d >= 2.5 ? 0 : -dy / (d || 1) });
  const fight = bot.combat.update({ x: foe.x, y: foe.y }, {});
  const f: InputFrame = { ...NO_INPUT, moveX: bot.side ? Math.sign(dx) : dx / d, moveY: bot.side ? 0 : dy / d };
  return fight.dodging ? Combat.merge(f, fight, bot.side) : f;
}

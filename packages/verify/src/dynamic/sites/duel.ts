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
  const fight = bot.combat.update({ x: foe.x, y: foe.y }, {});
  const away: InputFrame = { ...NO_INPUT, ...aim, ...retreat(bot, dx, dy, d) };
  if (d < 5 && canUse(bot, v)) return use(d < 2.5 ? away : { ...NO_INPUT, ...aim });
  const f: InputFrame = d < 5 ? away : { ...NO_INPUT, moveX: bot.side ? Math.sign(dx) : dx / d, moveY: bot.side ? 0 : dy / d };
  return fight.dodging ? Combat.merge(f, fight, bot.side) : f;
}

const HOP = 40;
const hops = new WeakMap<Bot, { x: number; y: number; since: number; until: number; way: number }>();

function canUse(bot: Bot, v: PowerView): boolean {
  if (!v.ready) return false;
  const me = bot.me();
  return v.power !== "recall" || (!!v.mark && Math.hypot(v.mark.x - me.x, v.mark.y - me.y) > 1.5);
}

function retreat(bot: Bot, dx: number, dy: number, d: number): Partial<InputFrame> {
  const me = bot.me();
  const h = hops.get(bot) ?? { x: me.x, y: me.y, since: bot.tick, until: 0, way: 1 };
  hops.set(bot, h);
  if (Math.hypot(me.x - h.x, me.y - h.y) > 0.5) Object.assign(h, { x: me.x, y: me.y, since: bot.tick });
  if (bot.tick - h.since > 12 && bot.tick > h.until) Object.assign(h, { until: bot.tick + HOP, since: bot.tick, way: bot.side ? Math.sign(dx) || 1 : -h.way });
  const cornered = bot.tick < h.until;
  if (bot.side) return cornered ? { moveX: h.way, buttons: Button.Jump } : { moveX: -Math.sign(dx) };
  const [ux, uy] = [dx / (d || 1), dy / (d || 1)];
  return cornered ? { moveX: -uy * h.way, moveY: ux * h.way } : { moveX: -ux, moveY: -uy };
}

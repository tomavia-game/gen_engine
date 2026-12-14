/**
 * Dodging with the simulation as forward model. When the bot has noticed a
 * threat (a telegraph it has watched for its reaction time, a shot coming at
 * it, a hostile body about to touch it), it tries a handful of short input
 * plans on a saved copy of the game: move each way, jump, dash at a few
 * timings (dashes are invulnerable), keep attacking if a target is in reach.
 * The plan that loses the least health (then keeps the fight's spacing) is
 * played for real. A human who reads telegraphs does the same in their head;
 * skill enters through reaction time, the chance of noticing at all (combat.ts)
 * and which moves the bot considers (low skill never dashes to dodge).
 */
import { Button, Flag, NO_INPUT, type InputFrame } from "@gen/spec";
import type { Bot } from "./bot";
import type { CombatOut } from "./combat";

interface Plan {
  mx: number;
  my: number;
  jump: boolean;
  /** Tick (within the plan) to press dash, or -1. */
  dash: number;
  attack: boolean;
}

const LEN = 22;
const KEEP = 18;

function frame(heldJump: boolean, p: Plan, k: number, aim: { x: number; y: number } | null): InputFrame {
  let buttons = 0;
  if (p.jump && k < 22 && !(k === 0 && heldJump)) buttons |= Button.Jump;
  if (p.dash === k) buttons |= Button.Dash;
  if (p.attack && k % 12 === 0) buttons |= Button.Attack;
  const f: InputFrame = { ...NO_INPUT, moveX: p.mx, moveY: p.my, buttons };
  if (aim) {
    f.aimX = aim.x;
    f.aimY = aim.y;
  }
  return f;
}

export function planDodge(bot: Bot, fight: CombatOut): boolean {
  const side = bot.side;
  const sk = bot.skill;
  const st = bot.state;
  const canDash = sk.dashDodge && bot.hasAbility("dash") && st.player.cooldowns.dash >= 1;
  const attack = fight.dist <= bot.meleeReach() + 3;
  const plans: Plan[] = [];
  const dirs: [number, number][] = side ? [[-1, 0], [0, 0], [1, 0]] : [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.round(Math.cos((k * Math.PI) / 4) * 100) / 100, Math.round(Math.sin((k * Math.PI) / 4) * 100) / 100] as [number, number])];
  for (const [mx, my] of dirs) {
    plans.push({ mx, my, jump: false, dash: -1, attack });
    if (side) plans.push({ mx, my, jump: true, dash: -1, attack });
    if (canDash && (mx || my) && (side || Math.abs(mx) < 0.1 || Math.abs(my) < 0.1)) for (const d of side ? [0, 10] : [0]) plans.push({ mx, my, jump: false, dash: d, attack: false });
  }
  const me = bot.me();
  const want = fight.move;
  const heldJump = (bot.held & Button.Jump) !== 0;
  const dmg0 = st.stats.damageTaken;
  const dealt0 = st.stats.damageDealt;
  let best: Plan | null = null;
  let bs = Infinity;
  const scored: { p: Plan; score: number }[] = [];
  let stay = Infinity;
  bot.dodges++;
  const saved = bot.sim.save();
  for (const p of plans) {
    let score = 0;
    bot.trial(() => {
      const deaths = bot.state.stats.deaths;
      for (let k = 0; k < LEN; k++) {
        if (bot.state.mode !== "playing") break;
        bot.step(frame(heldJump, p, k, fight.aim));
      }
      const lost = bot.state.stats.damageTaken - dmg0;
      const after = bot.me();
      // Prefer plans that end where the fight wants to be.
      const wx = want ? want.x : 0;
      const wy = want ? want.y : 0;
      const n = Math.hypot(wx, wy) || 1;
      const moved = { x: after.x - me.x, y: after.y - me.y };
      const along = (moved.x * wx + moved.y * wy) / n;
      // Damage dealt counts for something: a safe moment to hit back is worth taking.
      const dealt = bot.state.stats.damageDealt - dealt0;
      score = lost * 10 - dealt * 2.5 + (bot.state.stats.deaths > deaths ? 1e6 : 0) - along * 0.3 + (p.dash >= 0 ? 0.5 : 0) + (p.jump ? 0.2 : 0);
      return false;
    }, false, saved);
    if (p.mx === 0 && p.my === 0 && !p.jump && p.dash < 0) stay = score;
    scored.push({ p, score });
    if (score < bs) {
      bs = score;
      best = p;
    }
  }
  if (!best || (bs >= stay - 0.5 && stay < 5)) return false;
  // A human sometimes sees the danger and still does not get out of it.
  if (bot.rng.next() < sk.slip) return false;
  const human = bot.human;
  if (human && human.rng.next() > human.dodgeSkill(bot.combat.familiar)) {
    // A person who does not know this attack yet moves, but not always the best way: one of the
    // other plausible plans (never one that plainly dies when a better one was on offer).
    const others = scored.filter((x) => x.p !== best && x.score < 1e5).sort((a, b) => a.score - b.score).slice(0, 2);
    if (others.length) best = others[Math.floor(human.rng.next() * others.length)]!.p;
  }
  // Play the first part of the best plan for real; the bot decides again after.
  for (let k = 0; k < KEEP; k++) {
    if (bot.state.mode !== "playing") break;
    bot.step(frame(heldJump, best, k, fight.aim));
  }
  void Flag;
  return true;
}

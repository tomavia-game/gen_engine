import { Button, Flag, NO_INPUT, STUFF_LIVE, Tile, type InputFrame, type Sim, type SimEvent, type Site, type SiteStep, type StuffView } from "@gen/spec";
import type { Bot } from "./bot";
import type { LiveGrid } from "./grid";

const FEET = 0.06;
const FLEE = 5;
const TRIES = 3;
const REGROW = 9;

export const stuffOf = (sim: Sim): StuffView | undefined => sim.state.stuff;

export function flames(s: StuffView, each: (cell: number, lit: boolean) => void): void {
  for (const l of s.links) if (l.kind === "flame") for (const c of l.cells) each(c, s.fire[c]! > 0);
}

export function stuffSignature(sim: Sim): string {
  const s = stuffOf(sim);
  if (!s) return "";
  let out = `|s${s.shape}`;
  flames(s, (_, lit) => (out += lit ? "1" : "0"));
  return out;
}

export function heat(s: StuffView | undefined, i: number): 0 | 1 | 2 {
  if (!s) return 0;
  const f = s.fire[i]!;
  const c = s.charge[i]!;
  return f >= STUFF_LIVE || c >= STUFF_LIVE ? 2 : f > 0 || c > 0 ? 1 : 0;
}

function bodyHeat(bot: Bot, x: number, y: number): 0 | 1 | 2 {
  const s = stuffOf(bot.sim);
  if (!s) return 0;
  const me = bot.me();
  const top = bot.side ? y - me.h * 0.9 : y - me.h * 0.4;
  const low = bot.side ? y + FEET : y + me.h * 0.4;
  let worst: 0 | 1 | 2 = 0;
  for (let cy = Math.max(0, Math.floor(top)); cy <= Math.min(s.h - 1, Math.floor(low)); cy++)
    for (let cx = Math.max(0, Math.floor(x - me.w * 0.45)); cx <= Math.min(s.w - 1, Math.floor(x + me.w * 0.45)); cx++) worst = Math.max(worst, heat(s, cy * s.w + cx)) as 0 | 1 | 2;
  return worst;
}

const standsAt = (bot: Bot, g: LiveGrid, x: number, y: number): boolean => {
  const cx = Math.floor(x);
  const t = g.at(cx, bot.side ? Math.round(y) - 1 : Math.floor(y));
  if (t !== Tile.Empty && t !== Tile.OneWay && t !== Tile.Ladder) return false;
  if (!bot.side) return true;
  const floor = g.at(cx, Math.round(y));
  return floor === Tile.Solid || floor === Tile.OneWay || floor === Tile.Breakable;
};

export const burnedIn = (events: readonly SimEvent[], player: number): boolean =>
  events.some((e) => e.t === "hit" && e.target === player && e.source === 0 && (e.element === "fire" || e.element === "shock"));

export function fleeStuff(bot: Bot): InputFrame | null {
  if (!stuffOf(bot.sim)) return null;
  const me = bot.me();
  if (!bodyHeat(bot, me.x, me.y)) return null;
  const g = bot.nav!.grid;
  let best: { dx: number; dy: number } | null = null;
  let bd = Infinity;
  const dirs: [number, number][] = bot.side ? [[1, 0], [-1, 0]] : Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
  for (const [dx, dy] of dirs)
    for (let d = 0.5; d <= FLEE; d += 0.5) {
      const x = me.x + dx * d;
      const y = me.y + dy * d;
      if (!standsAt(bot, g, x, y)) break;
      if (bodyHeat(bot, x, y)) continue;
      if (d < bd) {
        bd = d;
        best = { dx, dy };
      }
      break;
    }
  if (!best) return { ...NO_INPUT, buttons: bot.side && (bot.tick & 15) < 8 ? Button.Jump : 0 };
  return { ...NO_INPUT, moveX: best.dx, moveY: bot.side ? 0 : best.dy };
}

export function hotAhead(bot: Bot, dir: number): boolean {
  const me = bot.me();
  return bodyHeat(bot, me.x, me.y) === 0 && [0.35, 0.8, 1.2].some((d) => bodyHeat(bot, me.x + dir * d, me.y) > 0);
}

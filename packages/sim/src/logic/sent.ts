import { SENT, SIM_SENT_CAP, SIM_SENT_REACH, Tile, type GameSpec, type Rule } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { hostilesIn } from "../rooms";
import { MASK } from "../world/grid";
import { canWalk } from "../world/reach";
import { findSpot } from "./index";

interface Spot { x: number; y: number }
interface Rect { x: number; y: number; w: number; h: number }

const HAPPENS_ONCE = new Set<Rule["on"]>(["game_start", "quest_started", "quest_stage", "quest_done", "boss_phase", "boss_defeated"]);

export const repeats = (rule: Rule | null): rule is Rule => !!rule && !rule.once && !HAPPENS_ONCE.has(rule.on);

const reachRule = (spec: GameSpec) => !spec.open && (spec.meta.sim ?? 1) >= SIM_SENT_REACH;
const capRule = (spec: GameSpec) => !spec.open && (spec.meta.sim ?? 1) >= SIM_SENT_CAP;

export function sentAlive(g: Game, rule: string): number {
  let n = 0;
  for (const e of g.d.state.entities as Entity[]) if (e.alive && !e.gone && e.kind === "enemy" && e.ai.sentBy === rule) n++;
  return n;
}

export function sentRoom(g: Game, rule: Rule | null, asked: number): number {
  return capRule(g.spec) && repeats(rule) ? Math.max(0, Math.min(asked, SENT.maxAlive - sentAlive(g, rule.id))) : asked;
}

export function markSent(g: Game, e: Entity, rule: Rule | null): void {
  if (capRule(g.spec) && repeats(rule)) e.ai.sentBy = rule.id;
}

function shutIn(g: Game): Rect | null {
  const boss = g.d.bossId ? g.get(g.d.bossId) : undefined;
  if (boss?.alive && boss.boss?.arena && boss.boss.st !== "dormant") return boss.boss.arena;
  const id = g.d.state.roomId;
  if (!g.d.sealed.includes(id) || hostilesIn(g, id) === 0) return null;
  return g.area.rooms.find((r) => r.id === id)?.rect ?? null;
}

export function sentSpot(g: Game, rule: Rule | null, place: Spot | null, flying: boolean): ((p: Spot) => Spot | null) | null {
  if (!reachRule(g.spec) || !g.player.alive) return null;
  const rect = shutIn(g);
  if (!rect && !repeats(rule)) return null;
  const { grid, player, side } = g;
  const mask = side || flying ? MASK.flyer : 0;
  const px = Math.floor(player.x), py = Math.floor(side ? player.y - 0.1 : player.y);
  const meets = (x: number, y: number) =>
    (!rect || (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h)) && canWalk(grid, mask, px, py, x, y);
  const away = (p: Spot) => Math.hypot(p.x - player.x, p.y - player.y);
  const row = (y: number) => Math.floor(side ? y - 0.1 : y);
  const fits = (p: Spot) => meets(Math.floor(p.x), row(p.y)) && (!!place || away(p) >= SENT.near);
  let best: Spot | null | undefined;
  const nearest = (p: Spot): Spot | null => {
    const to = place ?? p;
    let score = Infinity, farthest: number = SENT.near;
    let close: Spot | null = null, far: Spot | null = null;
    for (let y = 1; y < grid.h - 1; y++) for (let x = 1; x < grid.w - 1; x++) {
      if (grid.at(x, y) !== Tile.Empty) continue;
      if (side && !flying && (grid.at(x, y - 1) !== Tile.Empty || !(grid.at(x, y + 1) === Tile.Solid || grid.at(x, y + 1) === Tile.OneWay || grid.at(x, y + 1) === Tile.Breakable))) continue;
      if (!meets(x, y)) continue;
      const spot = { x: x + 0.5, y: side ? y + 1 : y + 0.5 };
      const d = away(spot), s = Math.hypot(spot.x - to.x, spot.y - to.y);
      if (d >= SENT.clear && s < score) (score = s), (close = spot);
      if (d > farthest) (farthest = d), (far = spot);
    }
    return close ?? far ?? (repeats(rule) ? null : p);
  };
  return (p) => {
    if (fits(p)) return p;
    if (best === undefined) return (best = nearest(p));
    if (!best) return null;
    const beside = findSpot(g, best.x, best.y, 0, 2.5, flying);
    return meets(Math.floor(beside.x), row(beside.y)) && away(beside) >= SENT.near ? beside : best;
  };
}

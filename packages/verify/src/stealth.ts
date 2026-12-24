import { ENEMY_AGGRO_RANGE, GUARD_VIEW, Tile, t5, type Area, type BuiltWorld, type GameSpec } from "@gen/spec";
import { guardRange, guardsLook, lookDirs, sweepCovers } from "@gen/sim/ai/looks";
import { Grid, MASK } from "@gen/sim/world/grid";
import { AStar } from "./dynamic/grid";
import { promisesPeace } from "./peace";
import { guardsKept } from "./peace-enemies";

interface Spot {
  x: number;
  y: number;
}

export interface GuardedWay {
  guards: number;
  steps: number;
  watched: { area: string; guard: string; tiles: number }[];
}

export const isStealthGame = (spec: GameSpec): boolean => !spec.open && spec.meta.view === "top" && promisesPeace(spec) && guardsKept(spec);

const DETOUR = 20;

function price(tile: number): number {
  if (tile === Tile.Solid || tile === Tile.Low) return Infinity;
  return tile === Tile.Hazard || tile === Tile.Water || tile === Tile.Pit || tile === Tile.Breakable ? DETOUR : 1;
}

function walk(grid: Grid, star: AStar, from: Spot, to: Spot): number[] {
  const { w, h, tiles } = grid;
  const cell = (s: Spot) => Math.floor(s.y) * w + Math.floor(s.x);
  const goal = cell(to);
  const gx = goal % w;
  const gy = Math.floor(goal / w);
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && price(tiles[y * w + x]!) < Infinity;
  return star.search(cell(from), (i) => i === goal, (i, push) => {
    const x = i % w;
    const y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || !free(x + dx, y + dy) || !free(x + dx, y) || !free(x, y + dy)) continue;
        push((y + dy) * w + x + dx, price(tiles[(y + dy) * w + x + dx]!) * Math.hypot(dx, dy));
      }
  }, (i) => Math.hypot((i % w) - gx, Math.floor(i / w) - gy)) ?? [];
}

function stepsIn(spec: GameSpec, area: Area): Spot[] {
  const out: Spot[] = [];
  for (const q of spec.quests) {
    if (!q.main) continue;
    for (const st of q.stages) {
      const refs = [st.objective.ref, st.objective.to].filter(Boolean);
      for (const s of area.spawns) if (refs.includes(s.ref) || (s.props?.item && refs.includes(s.props.item))) out.push({ x: s.x, y: s.y });
      for (const r of refs) if (area.anchors[r]) out.push(area.anchors[r]!);
    }
  }
  return out;
}

export function guardedWay(spec: GameSpec, world: BuiltWorld): GuardedWay {
  const res: GuardedWay = { guards: 0, steps: 0, watched: [] };
  const kinds = new Map(spec.enemies.filter((e) => e.archetype === "guard").map((e) => [e.id, guardRange(t5(ENEMY_AGGRO_RANGE, e.aggression))]));
  for (const area of Object.values(world.areas)) {
    const steps = stepsIn(spec, area);
    res.steps += steps.length;
    const guards = area.spawns.filter((s) => s.kind === "enemy" && !s.dormant && kinds.has(s.ref));
    res.guards += guards.length;
    const named = (prefix: string) => Object.entries(area.anchors).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v);
    const stops = [...(area.anchors.start ? [area.anchors.start] : named("from:").slice(0, 1)), ...steps, ...named("to:")];
    if (!guards.length || !steps.length || stops.length < 2) continue;
    const grid = new Grid(area, undefined);
    const star = new AStar(area.w * area.h);
    const way = new Set<number>();
    for (let i = 1; i < stops.length; i++) for (const c of walk(grid, star, stops[i - 1]!, stops[i]!)) way.add(c);
    for (const s of guards) {
      const range = kinds.get(s.ref)!;
      const looks = lookDirs(grid, s.x, s.y, range, 0, MASK.walker);
      const tiles = [...way].filter((c) => {
        const x = (c % area.w) + 0.5;
        const y = Math.floor(c / area.w) + 0.5;
        const d = Math.hypot(x - s.x, y - s.y);
        return d <= range && (d <= GUARD_VIEW.near || sweepCovers(looks, Math.atan2(y - s.y, x - s.x))) && grid.los(s.x, s.y, x, y, MASK.projectile);
      }).length;
      if (tiles) res.watched.push({ area: area.id, guard: s.uid, tiles });
    }
  }
  return res;
}

export function stealthIssue(spec: GameSpec, world: BuiltWorld): { message: string; hint: string } | null {
  if (!isStealthGame(spec) || !guardsLook(spec)) return null;
  const way = guardedWay(spec, world);
  if (!way.steps || way.watched.length) return null;
  return {
    message: `This is a game about sneaking past guards, but ${way.guards ? `none of its ${way.guards} guards ever looks at the way to a story step` : "no guard stands anywhere in it"}.`,
    hint: "Give a region the main quest crosses a guard in its enemy mix, or place the guard's region on the way to a story step.",
  };
}

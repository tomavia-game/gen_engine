import { HOLD, holdOf, type Enemy, type ShapeDifficulty } from "@gen/spec";
import type { Game } from "../../game";
import { seededRoll } from "./roll";

const STAY_BACK = new Set(["turret", "spawner", "ambusher", "sniper"]);

export interface RoundPlan {
  queue: { ref: string; at: number }[];
  coming: { ref: string; n: number }[];
  from: number[];
}

type Kind = "mixed" | "swarm" | "heavy";
const ORDER: readonly Kind[] = ["mixed", "swarm", "heavy"];

function roster(g: Game): { e: Enemy; weight: number }[] {
  const region = g.spec.regions.find((r) => r.id === holdOf(g.spec)!.region)!;
  const list = region.enemies.flatMap((m) => {
    const e = g.spec.enemies.find((x) => x.id === m.enemy);
    return e ? [{ e, weight: Math.max(1, Math.round(m.weight)) }] : [];
  });
  const all = list.length ? list : g.spec.enemies.map((e) => ({ e, weight: 1 }));
  const fit = all.filter((x) => !STAY_BACK.has(x.e.archetype));
  return fit.length ? fit : all;
}

export function planRound(g: Game, round: number): RoundPlan {
  const h = holdOf(g.spec)!;
  const diff = (g.spec.meta.difficulty as ShapeDifficulty) in HOLD.size ? (g.spec.meta.difficulty as ShapeDifficulty) : "standard";
  const roll = seededRoll(g.d.seed, `hold:${round}`);
  const pool = roster(g).sort((a, b) => a.e.toughness - b.e.toughness || (a.e.id < b.e.id ? -1 : 1));
  const shift = seededRoll(g.d.seed, "hold:order")(ORDER.length);
  const kind: Kind = round === 1 || round === h.rounds ? "mixed" : ORDER[(round + shift) % ORDER.length]!;
  const base = HOLD.size[diff] + HOLD.growth[diff] * (round - 1);
  const n = Math.max(2, Math.min(HOLD.most, Math.round(base * (kind === "swarm" ? HOLD.swarm : kind === "heavy" ? HOLD.heavy : 1))));
  const cap = Math.max(1, Math.ceil((pool.length * Math.min(h.rounds, round + 1)) / h.rounds));
  const known = pool.slice(0, cap);
  const set = kind === "swarm" ? known.slice(0, Math.max(1, Math.ceil(known.length / 2))) : kind === "heavy" ? known.slice(-Math.max(1, Math.ceil(known.length / 2))) : known;
  const bag = set.flatMap((x) => Array.from({ length: x.weight }, () => x.e.id));

  let ways = 0;
  while (g.area.anchors[`hold_from:${ways}`]) ways++;
  const open = Array.from({ length: ways }, (_, i) => i);
  const count = Math.min(ways, round === 1 ? 1 : round === h.rounds ? ways : 1 + roll(Math.min(ways, 1 + Math.ceil(round / 2))));
  const from: number[] = [];
  while (from.length < count && open.length) from.push(open.splice(roll(open.length), 1)[0]!);

  const queue = Array.from({ length: n }, (_, i) => ({ ref: bag[roll(bag.length)]!, at: from[i % Math.max(1, from.length)] ?? 0 }));
  const coming: RoundPlan["coming"] = [];
  for (const q of queue) {
    const c = coming.find((x) => x.ref === q.ref);
    if (c) c.n++;
    else coming.push({ ref: q.ref, n: 1 });
  }
  return { queue, coming, from };
}

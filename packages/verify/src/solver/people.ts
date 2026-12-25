import { REGARD, REGARD_MAX, mindsOf, plotPeople, questGiver, type Deed, type GameSpec, type Npc } from "@gen/spec";
import { itemRead } from "../uses";
import { forEachActionList } from "../view";
import type { S } from "./state";

export interface People {
  tracked: ReadonlySet<string>;
  wrongable: ReadonlySet<string>;
  plot: ReadonlySet<string>;
  by: ReadonlyMap<string, Npc>;
  givers: ReadonlyMap<string, string>;
}

const HATES = -2;
const LOYAL = 2;
const DIRECT: readonly Deed[] = ["harm", "theft"];

export function regardReaders(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if ((o.test === "regard" || o.on === "regard_reached") && typeof o.ref === "string") out.add(o.ref);
      Object.values(o).forEach(walk);
    }
  };
  walk([spec.rules, spec.dialogues, spec.quests]);
  if (out.has("")) for (const n of spec.npcs) out.add(n.id);
  return out;
}

const giftMatters = (spec: GameSpec, gift: string): boolean => {
  if (spec.items.some((i) => i.id === gift)) return itemRead(spec, gift);
  return spec.objects.some((o) => o.id === gift && !!o.gate);
};

export function peopleModel(spec: GameSpec): People | null {
  const read = regardReaders(spec);
  const givers = spec.npcs.filter((n) => n.memory?.gift && giftMatters(spec, n.memory.gift)).map((n) => n.id);
  const tracked = new Set([...read, ...givers].filter((id) => spec.npcs.some((n) => n.id === id)));
  if (!tracked.size) return null;
  const by = new Map(spec.npcs.map((n) => [n.id, n] as const));
  const wrongable = new Set([...tracked].filter((id) => canWrong(spec, by.get(id)!)));
  return { tracked, wrongable, plot: plotPeople(spec), by, givers: new Map(spec.quests.map((q) => [q.id, questGiver(spec, q.id)])) };
}

function canWrong(spec: GameSpec, npc: Npc): boolean {
  const minds = mindsOf(npc.memory);
  return DIRECT.some((d) => minds.includes(d) && (d === "harm" || spec.objects.some((o) => o.owner === npc.id)));
}

export const canEarnGift = (spec: GameSpec, npc: Npc): boolean => {
  const minds = mindsOf(npc.memory);
  if (minds.includes("help") || minds.includes("kindness")) return true;
  let found = false;
  forEachActionList(spec, (arr) => { if (arr.some((a) => a.do === "regard" && a.ref === npc.id && a.n > 0)) found = true; });
  return found;
};

export const minded = (p: People, id: string, deed: Deed): boolean => p.tracked.has(id) && mindsOf(p.by.get(id)?.memory).includes(deed);

export const feels = (s: S, id: string): number => s.regard.get(id) ?? 0;

export function moveFeeling(s: S, id: string, by: number): number[] {
  const before = feels(s, id);
  const after = Math.max(-REGARD_MAX, Math.min(REGARD_MAX, before + by));
  if (after === before) return [];
  s.regard.set(id, after);
  const way = Math.sign(after - before);
  return Array.from({ length: Math.abs(after - before) }, (_, i) => before + way * (i + 1));
}

export const helpWorth = REGARD.deeds.help;

export function refuses(p: People, s: S, id: string, spec: GameSpec): boolean {
  if (feels(s, id) > HATES || p.plot.has(id)) return false;
  return !spec.quests.some((q) => s.quests.get(q.id) !== q.stages.length
    && (q.mission?.giver === id || q.stages.some((st) => st.objective.ref === id || st.objective.to === id)));
}

export const giftReady = (p: People, s: S, id: string): string => {
  const gift = p.by.get(id)?.memory?.gift ?? "";
  return gift && p.tracked.has(id) && feels(s, id) >= LOYAL && !s.used.has(`gift:${id}`) ? gift : "";
};

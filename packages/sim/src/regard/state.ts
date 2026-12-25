import { REGARD, REGARD_MAX, mindsOf, plotPeople, regardOf, type Deed, type GameSpec, type Npc, type Regard } from "@gen/spec";
import type { Game } from "../game";
import { mechData } from "../mechanics/systems";

export interface Person {
  v: number;
  n: number;
  because: string;
  greeted: Regard;
  gone: boolean;
  gift: "" | "given" | "stands" | "stood";
  last: Partial<Record<Deed, number>>;
  met?: number;
}

export interface Word {
  to: string;
  from: string;
  deed: Deed;
  good: boolean;
  at: number;
}

export interface RegardData {
  people: Record<string, Person>;
  words: Word[];
  taken: string[];
  helped: string[];
  let?: string[];
}

export const REGARD_ID = "regard";
const USES = '"regard"|"regard_reached"';

const usesRegard = (spec: GameSpec): boolean => new RegExp(`:(?:${USES})`).test(JSON.stringify([spec.rules, spec.dialogues, spec.quests, spec.endings ?? [], spec.shape ?? null, spec.npcs.map((n) => n.barks ?? [])]));

const used = new WeakMap<GameSpec, boolean>();
export function regardOn(spec: GameSpec): boolean {
  let on = used.get(spec);
  if (on === undefined) used.set(spec, (on = spec.npcs.some((n) => n.memory) || usesRegard(spec)));
  return on;
}

const plots = new WeakMap<GameSpec, Set<string>>();
export function inPlot(g: Game, npc: string): boolean {
  let set = plots.get(g.spec);
  if (!set) plots.set(g.spec, (set = plotPeople(g.spec)));
  return set.has(npc);
}

export const data = (g: Game): RegardData => mechData(g, REGARD_ID, () => ({ people: {}, words: [], taken: [], helped: [] }));

export const npcOf = (g: Game, id: string): Npc | undefined => g.spec.npcs.find((n) => n.id === id);

export function person(g: Game, id: string): Person {
  return (data(g).people[id] ??= { v: 0, n: 0, because: "", greeted: "even", gone: false, gift: "", last: {} });
}

export const regardOfNpc = (g: Game, id: string): number => (regardOn(g.spec) ? data(g).people[id]?.n ?? 0 : 0);
export const regardWord = (g: Game, id: string): Regard => regardOf(regardOfNpc(g, id));
export const refuses = (g: Game, id: string): boolean => regardOn(g.spec) && regardWord(g, id) === "hates" && !isBound(g, id);
export const isGone = (g: Game, id: string): boolean => regardOn(g.spec) && !!data(g).people[id]?.gone;

const STORY = new Set(["story", "finale"]);

function neededByOpenStory(g: Game, id: string): boolean {
  return g.spec.quests.some((q) => {
    const state = g.d.quests.find((x) => x.id === q.id)?.state ?? "inactive";
    if (state === "done" || (state !== "active" && !STORY.has(q.mission?.kind ?? "story"))) return false;
    return q.mission?.giver === id || q.stages.some((s) => s.objective.ref === id || s.objective.to === id);
  });
}

export function isBound(g: Game, id: string): boolean {
  if (inPlot(g, id)) return true;
  if (g.spec.open) return neededByOpenStory(g, id);
  return g.spec.quests.some((q) => {
    const state = g.d.quests.find((x) => x.id === q.id)?.state ?? "inactive";
    if (state === "done") return false;
    return q.mission?.giver === id || q.stages.some((s) => s.objective.ref === id || s.objective.to === id);
  });
}

export const minds = (g: Game, id: string, deed: Deed): boolean => mindsOf(npcOf(g, id)?.memory).includes(deed);

export function move(g: Game, id: string, by: number, because: string): void {
  const npc = npcOf(g, id);
  if (!npc) {
    g.warnOnce(`regard:${id}`, `unknown npc "${id}" cannot think of the player`);
    return;
  }
  const p = person(g, id);
  if (p.gone || !by) return;
  const before = p.n;
  p.v = Math.max(-REGARD_MAX, Math.min(REGARD_MAX, p.v + by));
  p.n = Math.trunc(p.v);
  if (p.n === before) return;
  p.because = because;
  g.emit({ t: "remember", npc: id, name: npc.name, n: p.n, because });
  const way = Math.sign(p.n - before);
  for (let n = before + way; n !== p.n + way; n += way) g.signal("regard_reached", id, n);
}

export const REGARD_TOLD = REGARD.told;

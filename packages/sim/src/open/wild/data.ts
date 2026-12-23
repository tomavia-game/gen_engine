import type { Creature, GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

export const WILD_VERSION = 1;

export interface TameRecord {
  uid: string;
  ref: string;
  x: number;
  y: number;
  hx: number;
  hy: number;
  gave: number;
}

export interface FishLine {
  state: "wait" | "bite";
  x: number;
  y: number;
  px: number;
  py: number;
  biteAt: number;
  endAt: number;
}

export interface WildData {
  v: number;
  hunger: number;
  warmth: number;
  said: Record<string, string>;
  crops: Record<string, number>;
  grown: number[];
  tame: TameRecord[];
  tameN: number;
  tamed: Record<string, number>;
  hunted: Record<string, number>;
  caught: Record<string, number>;
  harvested: Record<string, number>;
  eaten: Record<string, number>;
  line: FishLine | null;
  spawnT: number;
  wildN: number;
  bit: Record<string, number>;
  last: { text: string; at: number };
}

export function freshWild(): WildData {
  return {
    v: WILD_VERSION, hunger: 1, warmth: 1, said: {}, crops: {}, grown: [], tame: [], tameN: 0, tamed: {}, hunted: {}, caught: {},
    harvested: {}, eaten: {}, line: null, spawnT: 0, wildN: 0, bit: {}, last: { text: "", at: -1e9 },
  };
}

export function wd(g: Game): WildData {
  return owData<WildData>(g, "wild", freshWild);
}

export function migrateWild(d: WildData): void {
  if (d.v > WILD_VERSION) throw new Error(`sim: wild save version ${d.v} is newer than this engine (${WILD_VERSION})`);
  const fresh = freshWild() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  d.v = WILD_VERSION;
}

export interface WildSpec {
  hunger: number;
  warmth: number;
  creatures: Creature[];
  land: Creature[];
  fish: Creature[];
  food: boolean;
  seeds: boolean;
  rod: boolean;
  any: boolean;
}

const specs = new WeakMap<GameSpec, WildSpec>();

export function wildSpec(spec: GameSpec): WildSpec {
  let w = specs.get(spec);
  if (w) return w;
  const creatures = spec.open ? spec.creatures ?? [] : [];
  const hunger = spec.open ? spec.open.needs?.hunger ?? 0 : 0;
  const warmth = spec.open ? spec.open.needs?.warmth ?? 0 : 0;
  const food = !!spec.open && spec.items.some((i) => i.kind === "food");
  const seeds = !!spec.open && spec.items.some((i) => i.kind === "seed");
  const rod = !!spec.open && spec.items.some((i) => i.kind === "tool" && i.ref === "rod");
  w = {
    hunger, warmth, creatures,
    land: creatures.filter((c) => c.kind !== "fish"),
    fish: creatures.filter((c) => c.kind === "fish"),
    food, seeds, rod,
    any: !!spec.open && (hunger > 0 || warmth > 0 || creatures.length > 0 || food || seeds || rod),
  };
  specs.set(spec, w);
  return w;
}

export function hasWild(g: Game): boolean {
  return wildSpec(g.spec).any;
}

export function creatureDef(g: Game, id: string): Creature | undefined {
  return g.spec.creatures?.find((c) => c.id === id);
}

export interface WildCache {
  live: Entity[];
  crops: number[];
}

const caches = new WeakMap<Game, WildCache>();

export function wcache(g: Game): WildCache {
  let c = caches.get(g);
  if (!c) caches.set(g, (c = { live: [], crops: [] }));
  return c;
}

export function indexCreatures(g: Game): Entity[] {
  const c = wcache(g);
  c.live.length = 0;
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "creature" && !e.gone && e.alive) c.live.push(e);
  return c.live;
}

export function say(g: Game, about: string, text: string, every = 3): void {
  const d = wd(g);
  if (d.last.text === text && g.d.playTime - d.last.at < every) return;
  d.last = { text, at: g.d.playTime };
  g.emit({ t: "hint", about, text });
}

import type { Block, GameSpec, Recipe, RecipeView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

export const SURVIVAL_VERSION = 1;

export interface SurvivalData {
  v: number;
  edits: number[];
  rev: number;
  hit: { cell: number; n: number; need: number; at: number } | null;
  said: { text: string; at: number };
  build: { item: string; last: number; cd: number; mineCd: number } | null;
  learned: string[];
  got: Record<string, number>;
  made: Record<string, number>;
  mined: Record<string, number>;
  placed: Record<string, number>;
  log: number[];
  seq: number;
  boxes: Record<string, Record<string, number>>;
  box: number;
  objT: number;
  taught: string[];
}

export function sv(g: Game): SurvivalData {
  return owData<SurvivalData>(g, "survival", freshSurvival);
}

export function freshSurvival(): SurvivalData {
  return {
    v: SURVIVAL_VERSION, edits: [], rev: 0, hit: null, said: { text: "", at: -1e9 }, build: null, learned: [], got: {}, made: {},
    mined: {}, placed: {}, log: [], seq: 0, boxes: {}, box: -1, objT: 0, taught: [],
  };
}

export function migrateSurvival(d: SurvivalData): void {
  if (d.v > SURVIVAL_VERSION) throw new Error(`sim: survival save version ${d.v} is newer than this engine (${SURVIVAL_VERSION})`);
  const fresh = freshSurvival() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  d.v = SURVIVAL_VERSION;
}

export interface BlockTable {
  ids: string[];
  defs: (Block | undefined)[];
  byId: Map<string, number>;
  placeOf: Map<string, number>;
  dropsOf: Map<string, number[]>;
  recipes: Recipe[];
}

const tables = new WeakMap<GameSpec, Map<readonly string[] | undefined, BlockTable>>();

export function blockTable(g: Game): BlockTable {
  return blockTableOf(g.spec, g.world.blocks);
}

export function blockTableOf(spec: GameSpec, worldBlocks: readonly string[] | undefined): BlockTable {
  let m = tables.get(spec);
  if (!m) tables.set(spec, (m = new Map()));
  let t = m.get(worldBlocks);
  if (t) return t;
  const ids = worldBlocks?.length ? [...worldBlocks] : [""];
  ids[0] = "";
  const specBlocks = spec.blocks ?? [];
  for (const b of specBlocks) if (!ids.includes(b.id)) ids.push(b.id);
  const byId = new Map<string, number>();
  ids.forEach((id, i) => i > 0 && byId.set(id, i));
  const defs = ids.map((id) => (id ? specBlocks.find((b) => b.id === id) : undefined));
  const placeOf = new Map<string, number>();
  const dropsOf = new Map<string, number[]>();
  defs.forEach((b, i) => {
    if (!b) return;
    if (b.item) placeOf.set(b.item, i);
    for (const d of b.drops) {
      const l = dropsOf.get(d.item) ?? [];
      l.push(i);
      dropsOf.set(d.item, l);
    }
  });
  for (const it of spec.items) if (it.kind === "block" && it.ref && byId.has(it.ref) && !placeOf.has(it.id)) placeOf.set(it.id, byId.get(it.ref)!);
  t = { ids, defs, byId, placeOf, dropsOf, recipes: spec.recipes ?? [] };
  m.set(worldBlocks, t);
  return t;
}

export function blockIds(spec: GameSpec, worldBlocks: readonly string[] | undefined): readonly string[] {
  return blockTableOf(spec, worldBlocks).ids;
}

export interface SurvivalCache {
  area: string;
  editAt: Map<number, number>;
  lights: Set<number>;
  beds: Set<number>;
  objects: Map<number, Entity | null>;
  keepClear: Uint8Array | null;
  byBlock: Map<number, number[]>;
  recipeViews: RecipeView[];
  near: Set<string>;
}

const caches = new WeakMap<Game, SurvivalCache>();

export function scache(g: Game): SurvivalCache {
  let c = caches.get(g);
  if (!c) {
    c = { area: "", editAt: new Map(), lights: new Set(), beds: new Set(), objects: new Map(), keepClear: null, byBlock: new Map(), recipeViews: [], near: new Set() };
    caches.set(g, c);
  }
  return c;
}

export function resetSurvivalCache(g: Game): SurvivalCache {
  const prev = caches.get(g);
  caches.delete(g);
  const c = scache(g);
  if (prev && prev.area === g.area.id) {
    c.keepClear = prev.keepClear;
    c.byBlock = prev.byBlock;
  }
  c.area = g.area.id;
  return c;
}

export function forgetBlocks(g: Game): void {
  caches.delete(g);
}

export function hasSurvival(g: Game): boolean {
  return !!g.spec.open && ((g.spec.blocks?.length ?? 0) > 0 || (g.spec.recipes?.length ?? 0) > 0);
}

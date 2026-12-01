/**
 * Survival's saved data (g.d.ow.survival) and its per-Game caches.
 *
 * Saved data is plain JSON and is all a save needs: the block edits of the open area,
 * the mining target in progress, build mode, learned recipes, the counters missions
 * and bots read, storage contents. Caches (block definitions by index, the edit index,
 * light positions, the road mask, live placed objects) are rebuilt by the load hook.
 */
import type { Block, GameSpec, Recipe, RecipeView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when SurvivalData changes shape and add a step to `migrateSurvival`. */
export const SURVIVAL_VERSION = 1;

export interface SurvivalData {
  v: number;
  /**
   * Edits of the open area's block layer, oldest change first: flat triples
   * [cell index, tile, block index]. Also what state.open.edits.cells shows.
   */
  edits: number[];
  /** Increases on every edit (state.open.edits.rev). */
  rev: number;
  /** The block being mined: its cell, hits landed, hits needed, and the play time of the last hit. */
  hit: { cell: number; n: number; need: number; at: number } | null;
  /** Throttle for refusal hints: the last text and when it was shown. */
  said: { text: string; at: number };
  /** Build mode: the block item in hand, the last cell placed on and the cooldowns; null outside build mode. */
  build: { item: string; last: number; cd: number; mineCd: number } | null;
  /** Recipes learned in play (unlock_recipe, blueprints, injection); spec recipes with `known` are known anyway. */
  learned: string[];
  /** Monotonic counters: items gathered by mining, items crafted, blocks mined and placed, by id. */
  got: Record<string, number>;
  made: Record<string, number>;
  mined: Record<string, number>;
  placed: Record<string, number>;
  /** Placement log for build objectives, oldest first: flat triples [sequence, block index, cell], capped. */
  log: number[];
  /** Sequence number of the last placement (0 before any). */
  seq: number;
  /** Storage contents by cell index of the placed storage block. */
  boxes: Record<string, Record<string, number>>;
  /** Cell of the storage box open in the inventory menu, -1 for none. */
  box: number;
  /** Ticks until the next placed-object streaming pass. */
  objT: number;
  /** Tool kinds whose first use has been explained. */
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

/* ------------------------------------------------------------ definitions */

/** Block definitions by block index, for a (spec, world) pair. Never saved. */
export interface BlockTable {
  /** Block id by index; index 0 is "". BuiltWorld.blocks first, then spec blocks it does not list, in spec order. */
  ids: string[];
  /** Spec block by index (undefined at 0 and for ids the spec does not define). */
  defs: (Block | undefined)[];
  byId: Map<string, number>;
  /** Item id to the block index it places (block items). */
  placeOf: Map<string, number>;
  /** Item id to the block indices that drop it. */
  dropsOf: Map<string, number[]>;
  recipes: Recipe[];
}

const tables = new WeakMap<GameSpec, Map<readonly string[] | undefined, BlockTable>>();

/**
 * The block index space. Indices below BuiltWorld.blocks.length are the world's; spec
 * blocks the world does not list (blocks that are only ever placed) follow in spec order,
 * so the same (spec, world) always gives the same indices. Renderers resolving the block
 * index of an edit triple use the same rule (`blockIds`).
 */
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
  // Items of kind "block" name their block by ref, even when the block's own `item` is empty.
  for (const it of spec.items) if (it.kind === "block" && it.ref && byId.has(it.ref) && !placeOf.has(it.id)) placeOf.set(it.id, byId.get(it.ref)!);
  t = { ids, defs, byId, placeOf, dropsOf, recipes: spec.recipes ?? [] };
  m.set(worldBlocks, t);
  return t;
}

/** Block ids by block index for a (spec, world): what edit triples and OpenArea.block index into. */
export function blockIds(spec: GameSpec, worldBlocks: readonly string[] | undefined): readonly string[] {
  return blockTableOf(spec, worldBlocks).ids;
}

/* ----------------------------------------------------------------- caches */

export interface SurvivalCache {
  area: string;
  /** Cell to the offset of its triple in SurvivalData.edits. */
  editAt: Map<number, number>;
  /** Cells holding light blocks now (natural ones not mined, plus placed ones). */
  lights: Set<number>;
  /** Cells of placed beds (rest points that keep spawns away). */
  beds: Set<number>;
  /** Cells holding blocks with an object (placed ones only), and their live entity when streamed in. */
  objects: Map<number, Entity | null>;
  /** Cells inside roads, POI doors and exits, where nothing may be placed; built once per area. */
  keepClear: Uint8Array | null;
  /** Cells of world blocks by block index, built lazily for source searches. */
  byBlock: Map<number, number[]>;
  /** Reused recipe views and station scratch set. */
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
  // The road mask and the world index depend on the area only.
  if (prev && prev.area === g.area.id) {
    c.keepClear = prev.keepClear;
    c.byBlock = prev.byBlock;
  }
  c.area = g.area.id;
  return c;
}

/** True when the game has blocks or recipes: everything in survival is a no-op otherwise. */
export function hasSurvival(g: Game): boolean {
  return !!g.spec.open && ((g.spec.blocks?.length ?? 0) > 0 || (g.spec.recipes?.length ?? 0) > 0);
}

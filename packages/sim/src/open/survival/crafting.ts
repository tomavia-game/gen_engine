/**
 * Crafting: the `craft` UI command takes a recipe's inputs and gives its output when every
 * input is held, the recipe is known and, for a station recipe, a station block of that id
 * is within BLOCKS.stationReach. Crafting is instant. Every refusal has a plain reason.
 */
import { BLOCKS, type Recipe, type RecipeView } from "@gen/spec";
import type { Game } from "../../game";
import { giveItem, takeItem } from "../../logic/items";
import { definite, indefinite, listOf, plural } from "../../guide/words";
import { blockTable, scache, sv } from "./data";
import { blockIdxAt, cellOf, nearestCell } from "./layer";

export function recipeKnown(g: Game, r: Recipe): boolean {
  return r.known !== false || sv(g).learned.includes(r.id);
}

export function findRecipe(g: Game, id: string): Recipe | undefined {
  return (g.spec.recipes ?? []).find((r) => r.id === id);
}

/** Known recipes that make an item, in spec order. */
export function recipesFor(g: Game, item: string, knownOnly = true): Recipe[] {
  return (g.spec.recipes ?? []).filter((r) => r.item === item && (!knownOnly || recipeKnown(g, r)));
}

/** Teach a recipe (unlock_recipe, blueprints, injection). Returns true when it was new. */
export function learnRecipe(g: Game, id: string, quiet = false): boolean {
  const r = findRecipe(g, id);
  const d = sv(g);
  if (!r || recipeKnown(g, r)) return false;
  d.learned.push(id);
  if (!quiet) g.emit({ t: "toast", text: `New recipe: ${itemName(g, r.item)}` });
  return true;
}

export const itemName = (g: Game, id: string) => g.spec.items.find((i) => i.id === id)?.name || id.replace(/_/g, " ");
const blockName = (g: Game, id: string) => g.spec.blocks?.find((b) => b.id === id)?.name || id.replace(/_/g, " ");

/** Station block ids within BLOCKS.stationReach of the player. */
export function stationsNear(g: Game, out = new Set<string>()): Set<string> {
  out.clear();
  if (!g.area.open) return out;
  const p = g.player;
  const R = BLOCKS.stationReach;
  const t = blockTable(g);
  for (let y = Math.floor(p.y - R); y <= Math.floor(p.y + R); y++) {
    for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
      if ((x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2 > (R + 0.5) ** 2) continue;
      const idx = blockIdxAt(g, cellOf(g, x, y));
      const def = idx ? t.defs[idx] : undefined;
      if (def?.kind === "station") out.add(def.id);
    }
  }
  return out;
}

/** The nearest station block of this id in the open area (placed or built by the world), or null. */
export function nearestStation(g: Game, station: string, maxR = 1e6): { x: number; y: number; cell: number } | null {
  const idx = blockTable(g).byId.get(station);
  if (!idx || !g.area.open) return null;
  const cell = nearestCell(g, [idx], g.player.x, g.player.y, maxR);
  if (cell < 0) return null;
  return { x: (cell % g.area.w) + 0.5, y: Math.floor(cell / g.area.w) + 0.5, cell };
}

export interface RecipeStatus {
  id: string;
  item: string;
  n: number;
  known: boolean;
  /** Every input held, known, and the station (if any) in reach: crafting now works. */
  can: boolean;
  /** Inputs still short, with how many more are needed. */
  missing: { item: string; n: number }[];
  station: string;
  near: boolean;
  /** Plain reason when `can` is false, else "". */
  why: string;
}

/**
 * What crafting a recipe needs right now, and what is missing. `explain` false skips the
 * plain reason (`why` stays ""): the per-tick recipe views do not show it, and composing
 * it (names, plurals, the nearest station) is most of the cost.
 */
export function recipeStatus(g: Game, id: string, near?: Set<string>, explain = true): RecipeStatus | null {
  const r = findRecipe(g, id);
  if (!r) return null;
  const inv = g.d.state.player.inventory;
  const missing: { item: string; n: number }[] = [];
  for (const i of r.inputs) {
    const have = inv[i.item] ?? 0;
    if (have < i.n) missing.push({ item: i.item, n: i.n - have });
  }
  const known = recipeKnown(g, r);
  const isNear = !r.station || (near ?? stationsNear(g)).has(r.station);
  let why = "";
  if (!explain) why = "";
  else if (!known) why = `You have not learned to make ${plural(itemName(g, r.item))} yet.`;
  else if (missing.length) why = `You need ${listOf(missing.map((m) => `${m.n} more ${m.n === 1 ? itemName(g, m.item) : plural(itemName(g, m.item))}`))}.`;
  else if (!isNear) why = stationWhy(g, r.station);
  return { id: r.id, item: r.item, n: r.n, known, can: known && !missing.length && isNear, missing, station: r.station, near: isNear, why };
}

/** "Stand by a Workbench." / "Place your Workbench and stand by it." / "You need a Workbench nearby: make one first." */
function stationWhy(g: Game, station: string): string {
  const name = blockName(g, station);
  if (nearestStation(g, station)) return `Stand by ${definite(name)} to make this.`;
  const t = blockTable(g);
  const idx = t.byId.get(station);
  for (const [item, b] of t.placeOf) {
    if (b === idx && (g.d.state.player.inventory[item] ?? 0) > 0) return `Place your ${name} and stand by it to make this.`;
  }
  return `You need ${indefinite(name)} nearby: make one and place it first.`;
}

/**
 * Craft a recipe up to `times` times (the craft UI command). Returns how many outputs were
 * made and, when none or fewer than asked, why.
 */
export function craft(g: Game, id: string, times = 1): { made: number; why: string } {
  const r = findRecipe(g, id);
  if (!r) return { made: 0, why: "There is no such recipe." };
  const d = sv(g);
  const near = stationsNear(g, scache(g).near);
  let made = 0;
  let why = "";
  for (let k = 0; k < Math.max(1, Math.min(99, Math.floor(times))); k++) {
    const st = recipeStatus(g, id, near)!;
    if (!st.can) {
      why = st.why;
      break;
    }
    for (const i of r.inputs) takeItem(g, i.item, i.n);
    giveItem(g, r.item, r.n, undefined, true);
    d.made[r.item] = (d.made[r.item] ?? 0) + r.n;
    made += r.n;
  }
  if (made > 0) {
    g.emit({ t: "craft", recipe: r.id, item: r.item, n: made });
    g.signal("crafted", r.item, made);
  } else g.emit({ t: "hint", about: "craft", text: why });
  return { made, why };
}

/** Fill the recipe views (known recipes in spec order), reusing the view objects. */
export function recipeViews(g: Game, out: RecipeView[]): RecipeView[] {
  const near = stationsNear(g, scache(g).near);
  let n = 0;
  for (const r of g.spec.recipes ?? []) {
    if (!recipeKnown(g, r)) continue;
    const st = recipeStatus(g, r.id, near, false)!;
    const v = (out[n++] ??= { id: "", item: "", n: 0, can: false, station: "", near: false });
    v.id = r.id;
    v.item = r.item;
    v.n = r.n;
    v.can = !st.missing.length;
    v.station = r.station;
    v.near = st.near;
  }
  out.length = n;
  return out;
}

/** The first known recipe the player could craft right now, for the crafting hint. */
export function anyCraftable(g: Game): Recipe | undefined {
  const near = stationsNear(g, scache(g).near);
  return (g.spec.recipes ?? []).find((r) => recipeKnown(g, r) && recipeStatus(g, r.id, near, false)!.can);
}

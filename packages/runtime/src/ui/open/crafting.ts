/**
 * The crafting screen's model: recipes grouped by the station they need, craftable
 * ones first, each with what is missing in plain words. Pure, from the spec, the
 * inventory and `OpenView.recipes` (which says whether a station is in reach).
 */
import type { GameSpec, RecipeView } from "@gen/spec";
import { humanize } from "../notices";

export interface InputLine {
  item: string;
  name: string;
  have: number;
  need: number;
}

export interface RecipeRow {
  recipe: RecipeView;
  name: string;
  inputs: InputLine[];
  /** How many times it can be made from what is held (ignores the station). */
  max: number;
  /** Can be made right now: inputs held and the station (if any) in reach. */
  ready: boolean;
  /** One plain sentence on why not, or what it is for when ready. */
  status: string;
}

export interface RecipeGroup {
  station: string;
  title: string;
  near: boolean;
  rows: RecipeRow[];
}

const itemName = (spec: GameSpec, id: string) => spec.items.find((i) => i.id === id)?.name ?? humanize(id);
export const blockName = (spec: GameSpec, id: string) => spec.blocks?.find((b) => b.id === id)?.name ?? humanize(id);

/** "a Furnace", "an Anvil". */
export function withArticle(name: string): string {
  return /^[aeiou]/i.test(name) ? `an ${name}` : `a ${name}`;
}

export function recipeRow(spec: GameSpec, inv: Record<string, number>, r: RecipeView): RecipeRow {
  const def = spec.recipes?.find((x) => x.id === r.id);
  const inputs = (def?.inputs ?? []).map((i) => ({ item: i.item, name: itemName(spec, i.item), have: inv[i.item] ?? 0, need: i.n }));
  const max = inputs.length ? Math.min(...inputs.map((i) => Math.floor(i.have / i.need))) : 0;
  const can = r.can && max > 0;
  const station = r.station ? blockName(spec, r.station) : "";
  const missing = inputs.filter((i) => i.have < i.need);
  let status: string;
  if (missing.length) {
    status = "You need " + missing.map((m) => `${m.need - m.have} more ${m.name}`).join(" and ") + ".";
  } else if (r.station && !r.near) {
    status = `Needs ${withArticle(station)} nearby. Go to yours, or build one.`;
  } else {
    status = r.station ? `Ready at your ${station}.` : "Ready.";
  }
  return { recipe: r, name: itemName(spec, r.item), inputs, max, ready: can && (!r.station || r.near), status };
}

/** Recipes grouped by station: by hand first, then stations in reach, then the rest; ready rows first. */
export function recipeGroups(spec: GameSpec, inv: Record<string, number>, recipes: readonly RecipeView[]): RecipeGroup[] {
  const by = new Map<string, RecipeGroup>();
  for (const r of recipes) {
    let g = by.get(r.station);
    if (!g) {
      g = { station: r.station, title: r.station ? `At ${withArticle(blockName(spec, r.station))}` : "By hand", near: !r.station || r.near, rows: [] };
      by.set(r.station, g);
    }
    g.near = g.near || r.near;
    g.rows.push(recipeRow(spec, inv, r));
  }
  const rank = (row: RecipeRow) => (row.ready ? 0 : row.max > 0 ? 1 : 2);
  const groups = [...by.values()];
  for (const g of groups) g.rows.sort((a, b) => rank(a) - rank(b));
  const grank = (g: RecipeGroup) => (!g.station ? 0 : g.near ? 1 : 2);
  return groups.sort((a, b) => grank(a) - grank(b));
}

export interface ItemCell {
  item: string;
  name: string;
  n: number;
  kind: string;
  desc: string;
  /** Block items can be placed in build mode. */
  placeable: boolean;
}

/** Inventory as a grid: tools and placeable blocks first, then materials, then the rest; currency excluded. */
export function inventoryCells(spec: GameSpec, inv: Record<string, number>): ItemCell[] {
  const order: Record<string, number> = { tool: 0, weapon: 1, block: 2, material: 3, heal: 4, consumable: 4, ammo: 5, key: 6, quest: 7 };
  const cells: ItemCell[] = [];
  for (const [id, n] of Object.entries(inv)) {
    if (!(n > 0) || id === spec.progression.currency) continue;
    const it = spec.items.find((i) => i.id === id);
    cells.push({
      item: id, name: it?.name ?? humanize(id), n, kind: it?.kind ?? "", desc: it?.desc ?? "",
      placeable: it?.kind === "block",
    });
  }
  return cells.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.name.localeCompare(b.name));
}

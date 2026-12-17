/**
 * A recipe makes what its words name (issue #279; #196 before it).
 *
 * The model writes each recipe's output as an id or a name. When that named an item the game does not have, the
 * output used to fall back to the nearest item by name (`IdTable.resolve`): the ice shelf's "wood pick" became the
 * tier 2 Salvage Pick (#196), and Last Ferry Out's `r_wood_pick` made Scrap, so no pick of tier 1 existed and the
 * first story stage ("Gather 6 Scrap from Scrap Heaps", a pick of tier 1) could not be done by a person (#279).
 *
 * The rule, read before the item table is final (compile registers these items with the rest):
 * - an output that names an item exactly (id or name) makes that item; one naming a block exactly makes the item
 *   that places it (tables.ts `recipeOutput`, unchanged);
 * - an output (or, failing that, the recipe's own id or name) whose head word is a tool of a class some block asks
 *   for ("wood pick", "r_wood_pick", "stone hatchet") makes that tool: an existing tool named exactly so, else a new
 *   tool item of the lowest tier that class needs. The recipe's own words count even when its written output is an
 *   existing material: a recipe called "wood pick" that makes Scrap was written for a pick;
 * - otherwise an output is the same thing as an item only when its head noun is the item's head noun and every
 *   other word of the item's name is in it ("Wooden Planks" is the Plank; "Plank Barricade" is not the Plank, nor
 *   "Roast Gull" the Roast Rat); anything else is dropped with a fix line (tables.ts `buildRecipes`).
 */
import type { Item } from "@gen/spec";
import { IdTable } from "../ids";
import type { Ctx } from "../logic";
import { slug, str } from "../../util/text";
import { titleish, type OpenCtx, type Rec } from "./context";
import { blockNeed } from "./tables";

/** Words a tool class goes by, as the head word of a name. */
const TOOL_WORDS: Record<string, string> = {
  pick: "pick", pickaxe: "pick", picks: "pick", mattock: "pick",
  axe: "axe", axes: "axe", hatchet: "axe",
  shovel: "shovel", spade: "shovel", shovels: "shovel",
};

/** Words of a reference, lower case, a recipe prefix ("r_", "make_", "craft_", "cook_") taken off. */
function headWords(ref: unknown): string[] {
  const ws = str(ref).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  while (ws.length > 1 && ["r", "recipe", "make", "craft", "build"].includes(ws[0]!)) ws.shift();
  return ws;
}

/** The tool class a name's head word reads as, among the classes some block asks for; "" for none. */
export function toolClassOf(ref: unknown, classes: ReadonlyMap<string, number>): string {
  const ws = headWords(ref);
  const cls = TOOL_WORDS[ws[ws.length - 1] ?? ""] ?? "";
  return classes.has(cls) ? cls : "";
}

/** The tool classes the raw blocks ask for (never bare hands), each with the lowest tier of 1 or more it needs. */
export function blockClasses(blocks: readonly Rec[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of blocks) {
    const { tool, tier } = blockNeed(b);
    if (!tool || tool === "hand" || tool === "rod") continue;
    const t = Math.max(1, tier);
    out.set(tool, Math.min(out.get(tool) ?? 5, t));
  }
  return out;
}

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const STEM: Record<string, string> = { wooden: "wood", golden: "gold" };
const stems = (ref: unknown) => str(ref).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1).map((w) => STEM[w] ?? singular(w));

/** An output naming the same thing as an item's id or name in other words (see the file comment). */
export function sameThing(ref: unknown, entry: string): boolean {
  const a = stems(ref);
  const b = stems(entry);
  if (!a.length || !b.length || a[a.length - 1] !== b[b.length - 1]) return false;
  return b.every((w) => a.includes(w));
}

/**
 * Plans what each raw recipe makes when its words name a tool (see the file comment): adds the tool items the game
 * lacks to `rawItems` (before compile registers item ids) and records, per recipe index, the item it makes
 * (`oc.outputs`). Recipes whose output names an existing item exactly and whose own words name no tool are left to
 * `recipeOutput`. Returns the fix lines.
 */
export function planToolOutputs(oc: OpenCtx, ctx: Ctx, rawItems: Rec[]): string[] {
  const fixes: string[] = [];
  const outputs = new Map<number, string>();
  oc.outputs = outputs;
  const classes = blockClasses(oc.raw.blocks);
  if (!classes.size || !oc.raw.recipes.length) return fixes;
  const known = new IdTable("item");
  rawItems.forEach((x, i) => known.add(x.id, x.name, `item_${i + 1}`));
  const kindAt = (id: string) => str(rawItems[known.ids.indexOf(id)]?.kind);
  const exact = (ref: unknown) => known.resolve(ref, undefined, 1.01);
  oc.raw.recipes.forEach((r, i) => {
    const out = str(r.item);
    const hit = exact(out) || "";
    const placesBlock = !hit && !!ctx.t.block.resolve(out, undefined, 1.01);
    if (placesBlock) return;
    // A tool named by the output itself, else by the recipe's own id or name when the output is not one.
    const byOut = toolClassOf(out, classes);
    const ownWords = [str(r.id), str(r.name)].find((w) => toolClassOf(w, classes)) ?? "";
    const byOwn = ownWords ? toolClassOf(ownWords, classes) : "";
    let cls = "";
    let named = "";
    if (hit) {
      // An exact output stays, unless the recipe was written for a tool and the output is a plain material.
      const k = kindAt(hit);
      if (!byOwn || k === "tool" || k === "weapon" || k === "block") return;
      if (headWords(ownWords).some((w) => headWords(out).includes(w))) return;
      cls = byOwn;
      named = headWords(ownWords).join("_");
    } else if (byOut) {
      cls = byOut;
      named = out;
    } else if (byOwn && !rawItems.some((x) => sameThing(out, str(x.id)) || sameThing(out, str(x.name)))) {
      cls = byOwn;
      named = headWords(ownWords).join("_");
    } else return;
    // The tool itself: one named exactly so, else a new one of the lowest tier the class needs.
    const have = exact(named);
    if (have && kindAt(have) === "tool") {
      outputs.set(i, have);
      if (hit) fixes.push(`recipe ${str(r.id) || i + 1}: written for the ${titleish(named)} but made ${hit}; it makes the ${titleish(named)} (issue #279)`);
      return;
    }
    const id = uniqueSlug(known, slug(named, `${cls}_tool`));
    const name = titleish(id);
    const tier = classes.get(cls) ?? 1;
    const tool: Rec = { id, name, kind: "tool", lookTags: name.toLowerCase(), ref: cls, n: tier, desc: "" };
    rawItems.push(tool);
    known.add(id, name);
    outputs.set(i, id);
    fixes.push(`recipe ${str(r.id) || i + 1}: ${hit ? `written for the ${name} but made ${hit}` : `made "${out}", which the game does not have`}; it makes the ${name} now (a ${cls} of tier ${tier}, issue #279)`);
  });
  return fixes;
}

function uniqueSlug(known: IdTable, base: string): string {
  let id = base;
  for (let n = 2; known.has(id) || known.resolve(id, undefined, 1.01); n++) id = `${base}_${n}`;
  return id;
}

/**
 * The text of tools planned here: "Mines Scrap Heap." from the natural blocks and seals of its class it reaches
 * (those that need a tool first), as the rungs write tools (rungs.ts). Only an item with no text yet; run once the
 * blocks' tiers are final.
 */
export function describePlannedTools(oc: OpenCtx, items: Item[], blocks: readonly { name: string; kind: string; tool: string; tier?: number }[]): void {
  const planned = new Set(oc.outputs?.values() ?? []);
  for (const it of items) {
    if (!planned.has(it.id) || it.kind !== "tool" || it.desc) continue;
    const mined = blocks.filter((b) => (MINED.has(b.kind)) && b.tool === it.ref && (b.tier ?? 0) <= it.n);
    const hard = mined.filter((b) => (b.tier ?? 0) >= 1);
    const names = [...new Set((hard.length ? hard : mined).map((b) => b.name))].slice(0, 3);
    if (names.length) it.desc = `Mines ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`}.`.slice(0, 140);
  }
}

const MINED = new Set(["tree", "plant", "rock", "ore", "soil", "seal"]);

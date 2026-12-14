/**
 * What reads an item: the places where holding it matters (Straw Sentinel, round B: a currency that
 * enemies drop and nothing spends, described as filling a level bar). Shared by verify's
 * `item.no_use` and the pipeline's compile repair that turns an unspent currency into a collectible
 * (packages/pipeline/src/compile/currency.ts), so the two agree.
 */
import type { GameSpec } from "@gen/spec";

/** Item kinds whose pickup does nothing by itself: they matter only when something reads them. */
export const PLAIN_KINDS: ReadonlySet<string> = new Set(["currency", "quest"]);

/** Walk every object in a value, depth first. */
function walk(v: unknown, fn: (o: Record<string, unknown>) => void): void {
  if (Array.isArray(v)) for (const x of v) walk(x, fn);
  else if (v && typeof v === "object") {
    fn(v as Record<string, unknown>);
    for (const x of Object.values(v)) walk(x, fn);
  }
}

/**
 * Whether anything reads item `id`: a shop sells it (or, for the game's currency, any shop has a price),
 * a gate needs it, a quest objective or a condition counts it, an action takes it, a rule reacts to its
 * pickup, an altar wants it, or a recipe uses it. Giving it away (drops, chests, give_item) is not a use.
 */
export function itemRead(spec: GameSpec, id: string): boolean {
  const isCurrency = spec.progression?.currency === id;
  for (const n of spec.npcs ?? []) for (const s of n.shop ?? []) if (s.item === id || (isCurrency && (s.price ?? 0) > 0)) return true;
  if ((spec.objects ?? []).some((o) => o.type === "altar" && o.item === id)) return true;
  let read = false;
  const scan = (v: unknown) => walk(v, (o) => {
    if (read || o.ref !== id) return;
    if (o.kind === "key" || o.kind === "items") read = true; // a gate
    else if (o.test === "has_item") read = true; // a condition
    else if (o.do === "take_item") read = true; // an action
    else if (o.on === "item_collected") read = true; // a rule on its pickup
  });
  scan({ regions: spec.regions, objects: spec.objects, rules: spec.rules, dialogues: spec.dialogues, quests: spec.quests, npcs: spec.npcs, open: spec.open });
  if (read) return true;
  for (const q of spec.quests ?? []) for (const st of q.stages ?? []) if (st.objective?.ref === id) return true;
  const recipes = (spec as { recipes?: unknown[] }).recipes ?? [];
  walk(recipes, (o) => { if (o.item === id || o.ref === id) read = true; });
  if (read) return true;
  const properties = (spec as { properties?: { price?: number }[] }).properties ?? [];
  return isCurrency && properties.length > 0;
}

/** The game's currency when nothing spends it (regional games: open worlds keep their own money systems). */
export function unspentCurrency(spec: GameSpec): string | null {
  if (spec.open) return null;
  const id = spec.progression?.currency;
  if (!id || !(spec.items ?? []).some((i) => i.id === id)) return null;
  return itemRead(spec, id) ? null : id;
}

/** A quest item's text that asks the player to do something with it ("Bring it to…", "Show it to…"). */
const ASKS_USE = /\b(bring|show|give|deliver|hand|use|trade|spend|return|take)\b/i;

/**
 * Plain items that nothing reads: a currency always (picking it up should buy something), a quest
 * item only when its text asks the player to do something with it. A keepsake the story hands over
 * ("The Last Letter: It is addressed to you.") is not a fault.
 */
export function unusedItems(spec: GameSpec): string[] {
  return (spec.items ?? [])
    .filter((i) => PLAIN_KINDS.has(i.kind) && (i.kind === "currency" || ASKS_USE.test(i.desc ?? "")) && !itemRead(spec, i.id))
    .map((i) => i.id);
}

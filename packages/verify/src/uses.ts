import type { GameSpec } from "@gen/spec";

export const PLAIN_KINDS: ReadonlySet<string> = new Set(["currency", "quest"]);

function walk(v: unknown, fn: (o: Record<string, unknown>) => void): void {
  if (Array.isArray(v)) for (const x of v) walk(x, fn);
  else if (v && typeof v === "object") {
    fn(v as Record<string, unknown>);
    for (const x of Object.values(v)) walk(x, fn);
  }
}

export function itemRead(spec: GameSpec, id: string): boolean {
  const isCurrency = spec.progression?.currency === id;
  for (const n of spec.npcs ?? []) for (const s of n.shop ?? []) if (s.item === id || (isCurrency && (s.price ?? 0) > 0)) return true;
  if ((spec.objects ?? []).some((o) => o.type === "altar" && o.item === id)) return true;
  let read = false;
  const scan = (v: unknown) => walk(v, (o) => {
    if (read || o.ref !== id) return;
    if (o.kind === "key" || o.kind === "items") read = true;
    else if (o.test === "has_item") read = true;
    else if (o.do === "take_item") read = true;
    else if (o.on === "item_collected") read = true;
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

export function unspentCurrency(spec: GameSpec): string | null {
  if (spec.open) return null;
  const id = spec.progression?.currency;
  if (!id || !(spec.items ?? []).some((i) => i.id === id)) return null;
  return itemRead(spec, id) ? null : id;
}

const ASKS_USE = /\b(bring|show|give|deliver|hand|use|trade|spend|return|take)\b/i;

export function unusedItems(spec: GameSpec): string[] {
  return (spec.items ?? [])
    .filter((i) => PLAIN_KINDS.has(i.kind) && (i.kind === "currency" || ASKS_USE.test(i.desc ?? "")) && !itemRead(spec, i.id))
    .map((i) => i.id);
}

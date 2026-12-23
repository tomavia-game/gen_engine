import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

const SHOW = /(?:^|[.!?]\s+)(Show (?:it|this|them) to ((?:(?:Mr|Mrs|Ms|Dr|St)\.\s+)?[A-Z][^.!?]*?))(?:\s+(?:in|at|on|by|near)\s+[^.!?]*)?[.!?](?=\s|$)/;

export interface UnshownClue {
  item: string;
  npc?: string;
  sentence: string;
}

const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, "").trim();

export function gatedOn(spec: GameSpec, dialogue: string, item: string): boolean {
  const d = spec.dialogues.find((x) => x.id === dialogue);
  if (!d) return false;
  const has = (conds: { test: string; ref: string }[] | undefined) => (conds ?? []).some((c) => c.test === "has_item" && c.ref === item);
  return (d.starts ?? []).some((st) => has(st.if)) || (d.nodes ?? []).some((n) => (n.choices ?? []).some((c) => has(c.if)));
}

export function unshownClues(spec: GameSpec): UnshownClue[] {
  const out: UnshownClue[] = [];
  for (const it of spec.items) {
    const m = SHOW.exec(it.desc ?? "");
    if (!m) continue;
    const who = norm(m[2]!);
    const npc = spec.npcs.find((n) => norm(n.name) === who || who.startsWith(norm(n.name)));
    const sentence = m[0]!.replace(/^[.!?]\s+/, "").trim();
    if (npc && spec.quests.some((q) => q.stages.some((st) => st.objective.type === "deliver" && st.objective.ref === it.id && st.objective.to === npc.id))) continue;
    if (npc?.dialogue && gatedOn(spec, npc.dialogue, it.id)) continue;
    out.push({ item: it.id, ...(npc?.dialogue ? { npc: npc.id } : {}), sentence });
  }
  return out;
}

export function checkUnshownClues(ctx: Ctx): void {
  if (ctx.spec.open) return;
  for (const c of unshownClues(ctx.spec)) {
    const i = ctx.spec.items.findIndex((x) => x.id === c.item);
    ctx.add("item.show_unbuilt", `items[${i}].desc`,
      `${c.item} says "${c.sentence}" but ${c.npc ? `${c.npc}'s conversation has no line for it` : "no such person has a conversation"}: the player can show it to no one.`,
      `Give ${c.npc ?? "that person"} a start or choice with if has_item ${c.item}, or drop the sentence.`);
  }
}

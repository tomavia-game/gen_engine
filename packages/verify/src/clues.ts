/**
 * Clues shown to a suspect (#64). An item whose text tells the player to "show it to X" promises
 * a moment in X's conversation: something X says when the player has the item. With no line
 * gated on `has_item` that item in X's conversation (and no deliver stage handing it to X), the
 * player can show it to no one. Compile builds the line (packages/pipeline/src/compile/clues.ts)
 * or drops the sentence; a stored spec that still has the promise gets a warning.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

/** "Show it to Captain Holt in the Frozen Garden." -> "Captain Holt". */
const SHOW = /(?:^|[.!?]\s+)(Show (?:it|this|them) to ((?:(?:Mr|Mrs|Ms|Dr|St)\.\s+)?[A-Z][^.!?]*?))(?:\s+(?:in|at|on|by|near)\s+[^.!?]*)?[.!?](?=\s|$)/;

export interface UnshownClue {
  item: string;
  /** The person the text names, when the game has them with a conversation. */
  npc?: string;
  /** The sentence that makes the promise, as written. */
  sentence: string;
}

const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, "").trim();

/** Whether `dialogue` has a start or choice gated on holding `item`. */
export function gatedOn(spec: GameSpec, dialogue: string, item: string): boolean {
  const d = spec.dialogues.find((x) => x.id === dialogue);
  if (!d) return false;
  const has = (conds: { test: string; ref: string }[] | undefined) => (conds ?? []).some((c) => c.test === "has_item" && c.ref === item);
  return (d.starts ?? []).some((st) => has(st.if)) || (d.nodes ?? []).some((n) => (n.choices ?? []).some((c) => has(c.if)));
}

/** Items whose text says "show it to X" that X's conversation has nothing for. */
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

/**
 * Showing a clue to a suspect (#64). An item whose text says "Show it to X" gets the moment it
 * promises: a start in X's conversation, played when the player holds the item and has not
 * shown it yet, in which X admits the lie and a flag `caught_<x>` is set (a choice objective, a
 * rule or a door's flag gate can read it). When X has no conversation (or is not in the game),
 * the sentence is dropped from the item text instead. Regional games only.
 *
 * The admission is X's own line when the model wrote one that names the item (a node no start
 * leads to, e.g. a confession nobody could reach); else a plain template.
 */
import type { GameSpec } from "@gen/spec";
import { unshownClues } from "@gen/verify/clues";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];

/** How the creator's line about this repair opens (stages/repair.ts finds it by these words, like compile/deciding.ts). */
export const CLUE_LINE = "Showing a clue now gets an answer";

export function buildClueShowing(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  for (const c of unshownClues(spec)) {
    const item = spec.items.find((i) => i.id === c.item)!;
    const npc = c.npc ? spec.npcs.find((n) => n.id === c.npc) : undefined;
    const d = npc ? spec.dialogues.find((x) => x.id === npc.dialogue) : undefined;
    if (!npc || !d) {
      item.desc = item.desc.replace(c.sentence, "").replace(/\s{2,}/g, " ").trim();
      fix(`item ${item.id}: "${c.sentence}" dropped: nobody it names can be shown it`);
      continue;
    }
    const flag = `caught_${npc.id}`;
    const reached = new Set([...(d.starts ?? []).map((s) => s.node), ...(d.nodes ?? []).flatMap((n) => [n.next, ...(n.choices ?? []).map((ch) => ch.next)])]);
    const own = (d.nodes ?? []).find((n) => n.who === npc.id && !reached.has(n.id) && n.text.toLowerCase().includes(item.name.toLowerCase()));
    const id = own?.id ?? `shown_${item.id}`;
    if (!own) {
      d.nodes.push({
        id, who: npc.id, emote: "sad", next: "end", choices: [],
        text: `The ${item.name.replace(/^the\s+/i, "")}... All right, I lied to you about that night.`,
        do: [],
      } as unknown as Node);
    }
    const node = d.nodes.find((n) => n.id === id)!;
    node.do = [...(node.do ?? []), { do: "set_flag", ref: flag, n: 0, at: "", text: "" } as Node["do"][number]];
    d.starts = [{ node: id, if: [{ test: "has_item", ref: item.id, op: "ge", n: 1 }, { test: "flag", ref: flag, op: "not", n: 0 }] } as Dialogue["starts"][number], ...(d.starts ?? [])];
    fix(`${CLUE_LINE}: ${npc.name} answers when shown the ${item.name.replace(/^the\s+/i, "")}.`);
    fix(`dialogue ${d.id}: ${npc.id} now answers when shown ${item.id} (${own ? "their own line" : "a plain admission"}), setting ${flag}`);
  }
}

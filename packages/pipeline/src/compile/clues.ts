import type { GameSpec } from "@gen/spec";
import { unshownClues } from "@gen/verify/clues";

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];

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

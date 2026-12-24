import type { GameSpec } from "@gen/spec";
import { spentAdvances } from "@gen/verify/spent";

export const SPENT_LINE = "Removed an action the engine ignored";

export function dropSpentAdvances(spec: GameSpec, fix: (msg: string) => void): void {
  const found = spentAdvances(spec).reverse();
  for (const s of found) {
    const list = listAt(spec, s.list);
    if (!list) continue;
    list.splice(s.index, 1);
    fix(`${SPENT_LINE}: ${s.npc}'s greeting in ${s.dialogue} no longer advances ${s.quest}; talking to ${s.npc} already passes that stage, and the engine ignored the action.`);
  }
}

function listAt(spec: GameSpec, path: string): unknown[] | undefined {
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\](?:\.choices\[(\d+)\])?\.do$/.exec(path);
  if (!m) return undefined;
  const node = spec.dialogues[Number(m[1])]?.nodes[Number(m[2])];
  if (!node) return undefined;
  return m[3] === undefined ? node.do : node.choices[Number(m[3])]?.do;
}

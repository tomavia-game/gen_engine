/**
 * Remove conversation actions the engine would ignore (#35). Models write advance_quest in the
 * conversation of the person a talk stage of that quest names, meaning "this is how the talk stage
 * passes". Talking already passes it, and the engine runs a conversation's advance_quest only on
 * the stage current when the conversation opened (packages/sim/src/logic/dialogue.ts), so the
 * action is dead; before that rule it passed the next stage too. New games carry none.
 */
import type { GameSpec } from "@gen/spec";
import { spentAdvances } from "@gen/verify/spent";

/**
 * Opening of the build note for a removed spent advance. It is a build note (the report's
 * compile.repair issues and a run note), not a Job.changes line: removing an action the engine
 * ignored changes nothing the player can do, so the creator is not told their game changed.
 * Kept out of CREATOR_LINES (stages/repair.ts) on purpose.
 */
export const SPENT_LINE = "Removed an action the engine ignored";

export function dropSpentAdvances(spec: GameSpec, fix: (msg: string) => void): void {
  // Last first, so earlier indices in the same list stay valid.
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

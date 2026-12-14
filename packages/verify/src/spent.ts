/**
 * Spent conversation actions (#35). The engine runs a conversation's advance_quest only on the
 * stage that was current when the conversation opened (packages/sim/src/logic/dialogue.ts).
 * Models write advance_quest in the conversation of the person a talk stage of that quest names,
 * meaning "this is how the talk stage passes"; the engine passes that stage itself when the
 * conversation opens, so the action is spent and does nothing. Compile removes such actions
 * (packages/pipeline/src/compile/spent.ts); a stored spec that still carries one gets a warning.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

export interface SpentAdvance {
  /** Path of the action list holding it, e.g. dialogues[2].nodes[0].do. */
  list: string;
  /** Index of the action in that list. */
  index: number;
  dialogue: string;
  quest: string;
  npc: string;
}

/** advance_quest actions in a conversation of a person a talk stage of the same quest names. */
export function spentAdvances(spec: GameSpec): SpentAdvance[] {
  const talkers = new Map<string, Set<string>>();
  for (const q of spec.quests) {
    for (const st of q.stages) if (st.objective.type === "talk") (talkers.get(q.id) ?? talkers.set(q.id, new Set()).get(q.id)!).add(st.objective.ref);
  }
  const people = new Map<string, string[]>();
  for (const n of spec.npcs) if (n.dialogue) (people.get(n.dialogue) ?? people.set(n.dialogue, []).get(n.dialogue)!).push(n.id);
  const out: SpentAdvance[] = [];
  spec.dialogues.forEach((d, di) => {
    const who = people.get(d.id) ?? [];
    if (!who.length) return;
    const scan = (list: GameSpec["dialogues"][number]["nodes"][number]["do"], path: string) =>
      list.forEach((a, index) => {
        if (a.do !== "advance_quest") return;
        const npc = who.find((p) => talkers.get(a.ref)?.has(p));
        if (npc) out.push({ list: path, index, dialogue: d.id, quest: a.ref, npc });
      });
    d.nodes.forEach((n, ni) => {
      // Compile runs this on a spec before its final parse, so lists may still be missing.
      scan(n.do ?? [], `dialogues[${di}].nodes[${ni}].do`);
      (n.choices ?? []).forEach((c, ci) => scan(c.do ?? [], `dialogues[${di}].nodes[${ni}].choices[${ci}].do`));
    });
  });
  return out;
}

export function checkSpentAdvances(ctx: Ctx): void {
  for (const s of spentAdvances(ctx.spec)) {
    ctx.add("quest.action_spent", `${s.list}[${s.index}]`,
      `advance_quest ${s.quest} in the conversation of ${s.npc}, whom a talk stage of that quest names: talking passes that stage, so the engine ignores this action.`,
      "Remove the action; the talk stage completes when the conversation opens.");
  }
}

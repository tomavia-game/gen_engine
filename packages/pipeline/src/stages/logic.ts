/**
 * The logic rung of the regional ladder: when every blocking issue is a logic fault (the win or a quest stage
 * cannot be reached, a choice flag nothing sets), geometry rungs (new world seeds, simpler layouts) cannot help,
 * and cutting content would ship another game. This rung keeps the content and removes what can never hold:
 * conditions on a conversation's start or option that nothing in the game makes true in any order of play (a flag
 * the solver never sees set, more of an item than it ever holds). Each removal is logged as a plain change.
 */
import { parseSpec, type Cond, type GameSpec, type Issue } from "@gen/spec";
import { buildModel, search } from "@gen/verify";
import type { Fix } from "./fixes";

const LOGIC = new Set(["win.unreachable", "quest.stage_unreachable", "progress.circular", "quest.choice_flag_unset", "flag.never_set"]);
/** Playtest findings that follow from a logic fault on the same game: the bot cannot do what the solver cannot. */
const FOLLOWS = new Set(["playtest.softlock", "inject.quest_stage", "balance.failed"]);

/** Every blocking issue is a logic fault (or a playtest stall that follows from one). */
export function logicOnly(issues: Issue[]): boolean {
  return issues.some((i) => LOGIC.has(i.code)) && issues.every((i) => LOGIC.has(i.code) || FOLLOWS.has(i.code));
}

export const logicFix: Fix = {
  name: "logic",
  apply(spec) {
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const u = search(buildModel(s)).union;
    // Flags a quest stage sets when it passes (compile's gates: the accusation waits for its stages,
    // compile/questioning.ts) are kept: the stage sets them, and stripping one would open the gate early.
    const stageFlags = new Set(s.quests.flatMap((q) => q.stages.flatMap((st) => st.then.filter((a) => a.do === "set_flag").map((a) => a.ref))));
    const never = (c: Cond): string | null => {
      if (c.test === "flag" && c.op !== "not" && !u.flags.has(c.ref) && !stageFlags.has(c.ref)) return `flag ${c.ref}, which nothing sets`;
      if (c.test === "has_item" && ["ge", "gt", "eq"].includes(c.op)) {
        const need = c.op === "gt" ? c.n + 1 : c.n;
        if ((u.items.get(c.ref) ?? 0) < need) return `${need} ${c.ref}, more than the player can ever hold`;
      }
      return null;
    };
    const changes: string[] = [];
    const prune = (conds: Cond[], where: string): Cond[] => conds.filter((c) => {
      const why = never(c);
      if (why) changes.push(`${where} no longer waits for ${why}`);
      return !why;
    });
    for (const d of s.dialogues) {
      d.starts.forEach((st, i) => { st.if = prune(st.if, `conversation ${d.id} (start ${i + 1}, ${st.node})`); });
      for (const n of d.nodes) n.choices.forEach((c) => { c.if = prune(c.if, `the option "${c.text}" in ${d.id}`); });
    }
    return { spec: changes.length ? parseSpec(s) : spec, changes };
  },
};

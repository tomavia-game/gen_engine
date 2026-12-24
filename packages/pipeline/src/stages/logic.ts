import { parseSpec, type Cond, type GameSpec, type Issue } from "@gen/spec";
import { buildModel, search } from "@gen/verify";
import type { Fix } from "./fixes";

const LOGIC = new Set(["win.unreachable", "quest.stage_unreachable", "progress.circular", "quest.choice_flag_unset", "flag.never_set"]);
const FOLLOWS = new Set(["playtest.softlock", "inject.quest_stage", "balance.failed"]);

export function logicOnly(issues: Issue[]): boolean {
  return issues.some((i) => LOGIC.has(i.code)) && issues.every((i) => LOGIC.has(i.code) || FOLLOWS.has(i.code));
}

export const logicFix: Fix = {
  name: "logic",
  apply(spec) {
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const u = search(buildModel(s)).union;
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

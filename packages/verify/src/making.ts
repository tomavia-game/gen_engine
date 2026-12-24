import type { ChecklistItem, GameSpec } from "@gen/spec";
import { staticSupply } from "./supply";

type Action = GameSpec["rules"][number]["do"][number];
type Cond = GameSpec["rules"][number]["if"][number];

export const MAKE_CHECK = "makes_item" satisfies ChecklistItem["check"];

export const promisesMaking = (spec: Pick<GameSpec, "brief">): ChecklistItem | undefined => spec.brief.checklist.find((c) => c.check === MAKE_CHECK);

export interface MadeItem {
  item: string;
  from: string[];
}

const uniq = (xs: string[]) => [...new Set(xs)];
const given = (list: readonly Action[]) => uniq(list.filter((a) => a.do === "give_item" && a.ref).map((a) => a.ref));
const holds = (conds: readonly Cond[], item: string) => conds.some((c) => c.test === "has_item" && c.ref === item && ((c.op === "ge" && c.n >= 1) || (c.op === "gt" && c.n >= 0) || (c.op === "is" && c.n >= 1)));

export function madeItems(spec: GameSpec): MadeItem[] {
  const atStart = new Set(spec.player.items.map((i) => i.item));
  const handed = (item: string, after?: { quest: string; stage: number }) =>
    spec.quests.some((q) => q.stages.some((s, i) => s.objective.type === "deliver" && s.objective.ref === item && !(after && q.id === after.quest && i <= after.stage)));
  const out: MadeItem[] = [];
  const add = (item: string, taken: string[], after?: { quest: string; stage: number }) => {
    const from = uniq(taken).filter((x) => x !== item && !atStart.has(x));
    if (from.length >= 2 && staticSupply(spec, item).sources === 1 && handed(item, after)) out.push({ item, from });
  };
  for (const q of spec.quests) {
    const last = q.stages.length - 1;
    q.stages.forEach((s, i) => {
      const takers = new Map<string, string[]>();
      for (const { objective: o } of q.stages.slice(0, i + 1)) if (o.type === "deliver" && o.to) takers.set(o.to, [...(takers.get(o.to) ?? []), o.ref]);
      for (const item of given(i === last ? [...s.then, ...q.rewards] : s.then)) for (const taken of takers.values()) add(item, taken, { quest: q.id, stage: i });
    });
  }
  const swap = (list: readonly Action[], conds: readonly (readonly Cond[])[]) => {
    const taken = list.filter((a) => a.do === "take_item" && conds.length > 0 && conds.every((c) => holds(c, a.ref))).map((a) => a.ref);
    for (const item of given(list)) add(item, taken);
  };
  for (const r of spec.rules) swap(r.do, [r.if]);
  for (const d of spec.dialogues) for (const n of d.nodes) {
    const led = d.nodes.some((x) => x.next === n.id || x.choices.some((c) => c.next === n.id));
    if (!led) swap(n.do, d.starts.filter((s) => s.node === n.id).map((s) => s.if));
    for (const c of n.choices) swap(c.do, [c.if]);
  }
  return out;
}

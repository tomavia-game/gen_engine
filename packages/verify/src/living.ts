import type { GameSpec } from "@gen/spec";

type Spec = GameSpec;
type Action = Spec["rules"][number]["do"][number];
type Dialogue = Spec["dialogues"][number];

function spokenNodes(d: Dialogue, flags: ReadonlySet<string>): Set<string> {
  const possible = (conds: Dialogue["starts"][number]["if"]) => !conds.some((c) => c.test === "flag" && c.op !== "not" && !flags.has(c.ref));
  const last = d.starts.findIndex((s) => !s.if.length);
  const queue = (last < 0 ? d.starts : d.starts.slice(0, last + 1)).filter((s) => possible(s.if)).map((s) => s.node);
  const seen = new Set<string>();
  while (queue.length) {
    const id = queue.pop()!;
    const n = seen.has(id) ? undefined : d.nodes.find((x) => x.id === id);
    if (!n) continue;
    seen.add(id);
    queue.push(...(n.choices.length ? n.choices.filter((c) => possible(c.if)).map((c) => c.next) : [n.next]));
  }
  return seen;
}

export function livingSpec(spec: Spec): Spec {
  if (spec.open) return spec;
  const opened = new Set(spec.npcs.map((n) => n.dialogue).filter(Boolean));
  const flags = new Set(spec.objects.map((o) => o.flag).filter(Boolean));
  const rules = new Set<string>();
  const run = (list: readonly Action[]) => list.forEach((a) => {
    if (a.do === "set_flag") flags.add(a.ref);
    if (a.do === "start_dialogue") opened.add(a.ref);
  });
  for (const q of spec.quests) (run(q.rewards), q.stages.forEach((st) => run([...st.then, ...(st.begin ?? [])])));
  const alive = (r: Spec["rules"][number]) => !(r.on === "flag_set" && !flags.has(r.ref)) && !r.if.some((c) => c.test === "flag" && c.op !== "not" && !flags.has(c.ref));
  for (let size = -1; size !== opened.size + flags.size + rules.size; ) {
    size = opened.size + flags.size + rules.size;
    for (const d of spec.dialogues) {
      if (!opened.has(d.id)) continue;
      const spoken = spokenNodes(d, flags);
      for (const n of d.nodes) if (spoken.has(n.id)) run([...n.do, ...n.choices.flatMap((c) => c.do)]);
    }
    for (const r of spec.rules) if (alive(r)) (rules.add(r.id), run(r.do));
  }
  return {
    ...spec,
    rules: spec.rules.filter((r) => rules.has(r.id)),
    dialogues: spec.dialogues.filter((d) => opened.has(d.id)).map((d) => {
      const spoken = spokenNodes(d, flags);
      return { ...d, nodes: d.nodes.filter((n) => spoken.has(n.id)) };
    }),
  };
}

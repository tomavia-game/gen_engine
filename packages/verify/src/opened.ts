import type { Cond, GameSpec } from "@gen/spec";
import { startAfterWin } from "./afterwin";

type Action = GameSpec["rules"][number]["do"][number];
type Dialogue = GameSpec["dialogues"][number];

/** What a player can bring about: the conversations they can open, the flags that can be set, the rules that can fire. */
export interface Reach { dialogues: Set<string>; flags: Set<string>; deadRules: Set<string> }

/**
 * A fixed point from what is certainly reachable: people's own conversations, quest stages and rewards (a quest
 * is assumed to run), objects that carry a flag, and rules whose trigger is not a flag. A rule that waits for a
 * flag fires only once that flag can be set; a conversation opens once a reachable action starts it.
 */
export function reach(spec: GameSpec): Reach {
  const placed = new Set(spec.regions.flatMap((r) => [r.id, ...r.beats.filter((b) => b.beat === "npc" || b.beat === "shop").map((b) => `beat:${b.ref}`)]));
  const dialogues = new Set(spec.npcs.filter((n) => n.dialogue && (placed.has(n.region) || placed.has(`beat:${n.id}`))).map((n) => n.dialogue));
  const flags = new Set(spec.objects.map((o) => o.flag).filter(Boolean) as string[]);
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if (st.do === "set_flag" && st.ref) flags.add(st.ref);
  const live = new Set<string>();
  const run = (list: readonly Action[] | undefined) => {
    for (const a of list ?? []) {
      if (a.do === "set_flag" && a.ref) flags.add(a.ref);
      if (a.do === "start_dialogue" && a.ref) dialogues.add(a.ref);
    }
  };
  for (;;) {
    const before = dialogues.size + flags.size + live.size;
    for (const q of spec.quests) {
      run(q.rewards);
      for (const st of q.stages) { run(st.then); run(st.begin); }
    }
    for (const d of spec.dialogues) {
      if (!dialogues.has(d.id)) continue;
      for (const n of d.nodes) { run(n.do); for (const c of n.choices ?? []) run(c.do); }
    }
    for (const r of spec.rules) {
      const waits = r.on === "flag_set" && !!r.ref && !flags.has(r.ref);
      if (!spec.open && (waits || neverHolds(r.if, flags))) continue;
      live.add(r.id);
      run(r.do);
    }
    if (dialogues.size + flags.size + live.size === before) break;
  }
  return { dialogues, flags, deadRules: new Set(spec.rules.filter((r) => !live.has(r.id)).map((r) => r.id)) };
}

const neverHolds = (conds: readonly Cond[], flags: Set<string>) => conds.some((c) => c.test === "flag" && c.op === "is" && !!c.ref && !flags.has(c.ref));

function shownNodes(spec: GameSpec, d: Dialogue, flags: Set<string>): Dialogue["nodes"] {
  const byId = new Map(d.nodes.map((n) => [n.id, n] as const));
  const di = spec.dialogues.indexOf(d);
  const starts = d.starts.filter((s, i) => i === d.starts.length - 1 || !!spec.open || !(neverHolds(s.if, flags) || startAfterWin(spec, di, i)));
  const seen = new Set<string>();
  const queue = starts.map((s) => s.node);
  while (queue.length) {
    const id = queue.pop()!;
    const n = byId.get(id);
    if (!n || seen.has(id)) continue;
    seen.add(id);
    queue.push(...(n.choices.length ? n.choices.map((c) => c.next) : [n.next]));
  }
  return d.nodes.filter((n) => seen.has(n.id));
}

export function choiceNodes(spec: GameSpec): { offered: string[]; unopened: string[] } {
  const r = reach(spec);
  const offered: string[] = [];
  const unopened: string[] = [];
  for (const d of spec.dialogues) {
    const shown = new Set(r.dialogues.has(d.id) ? shownNodes(spec, d, r.flags).map((n) => n.id) : []);
    for (const n of d.nodes) if (n.choices.length >= 2) (shown.has(n.id) ? offered : unopened).push(`${d.id}.${n.id}`);
  }
  return { offered, unopened };
}

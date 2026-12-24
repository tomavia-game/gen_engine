import type { Action, Cond, GameSpec } from "@gen/spec";
import { staticSupply } from "@gen/verify/supply";
import { collectRefs, refExists } from "./refs";

type Dialogue = GameSpec["dialogues"][number];
type DialogueNode = Dialogue["nodes"][number];
type Guarded = { if: Cond[] };

export function holdsWithout(c: Cond): boolean {
  const amount = (): boolean => {
    switch (c.op) {
      case "not": return true;
      case "ne": return c.n !== 0;
      case "lt": return 0 < c.n;
      case "le": return 0 <= c.n;
      case "gt": return 0 > c.n;
      case "ge": return 0 >= c.n;
      case "eq": return c.n === 0;
      default: return false;
    }
  };
  if (c.test === "quest") return c.op === "inactive" || c.op === "not";
  if (c.test === "has_item" || c.test === "rep") return amount();
  return c.op === "not";
}

const nextOf = (n: DialogueNode): string[] => (n.choices.length ? n.choices.map((c) => c.next) : [n.next]);

function reachedNodes(d: Dialogue): Set<string> {
  const seen = new Set<string>();
  const queue = d.starts.map((s) => s.node);
  while (queue.length) {
    const id = queue.pop()!;
    const n = seen.has(id) ? undefined : d.nodes.find((x) => x.id === id);
    if (n) (seen.add(id), queue.push(...nextOf(n)));
  }
  return seen;
}

function allActions(s: GameSpec): Action[] {
  return [
    ...s.rules.flatMap((r) => r.do),
    ...s.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]),
    ...s.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)])),
  ];
}

const allGates = (s: GameSpec) => [...s.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...s.objects.map((o) => o.gate), ...s.quests.flatMap((q) => q.mission?.requires ?? [])];

export function storyNeeds(rest: GameSpec, a: Action, seen = new Set<string>()): boolean {
  const others = allActions(rest);
  const elsewhere = others.some((x) => x.do === a.do && x.ref === a.ref);
  switch (a.do) {
    case "win": return !elsewhere;
    case "start_quest": return !elsewhere && rest.quests.some((q) => q.id === a.ref && !q.auto && !q.mission && !rest.quests.some((x) => x.next === q.id));
    case "advance_quest": return !elsewhere && rest.quests.some((q) => q.id === a.ref);
    case "open": return !elsewhere && rest.objects.some((o) => o.id === a.ref && !!o.gate);
    case "reveal": return !elsewhere && rest.objects.some((o) => o.id === a.ref && o.hidden);
    case "give_item": case "spawn_item": {
      const asked = Math.max(0, ...rest.quests.flatMap((q) => q.stages.map((st) => (st.objective.ref === a.ref ? st.objective.n : 0))),
        ...allGates(rest).map((g) => (g && (g.kind === "key" || g.kind === "items") && g.ref === a.ref ? Math.max(1, g.n) : 0)));
      if (!asked) return false;
      const s = staticSupply(rest, a.ref);
      return !s.renewable && !s.scatter && s.finite < asked;
    }
    case "set_flag": {
      if (elsewhere || seen.has(a.ref) || rest.objects.some((o) => o.flag === a.ref)) return false;
      seen.add(a.ref);
      return rest.quests.some((q) => q.stages.some((st) => st.objective.type === "choice" && st.objective.ref === a.ref))
        || allGates(rest).some((g) => g?.kind === "flag" && g.ref === a.ref)
        || rest.rules.some((r) => r.on === "flag_set" && r.ref === a.ref && r.do.some((x) => storyNeeds({ ...rest, rules: rest.rules.filter((y) => y !== r) }, x, seen)));
    }
    default: return false;
  }
}

export function settleCutGuards(spec: GameSpec, log: (m: string) => void): void {
  const gone = new Map<string, string>();
  for (const u of collectRefs(spec)) if (/\.if\[\d+\]\.ref$/.test(u.path) && !refExists(spec, u.table, u.ref)) gone.set(u.path, `${u.table} "${u.ref}"`);
  if (!gone.size) return;
  const dead = new Map<Guarded, string>();
  const settle = (g: Guarded, path: string): void => {
    const lost = g.if.map((c, i) => ({ c, name: gone.get(`${path}.if[${i}].ref`) }));
    const never = lost.find((x) => x.name && !holdsWithout(x.c));
    if (never) dead.set(g, `${path} waited on ${never.name}, which was cut`);
    const names = lost.filter((x) => x.name).map((x) => x.name);
    if (!names.length) return;
    g.if = lost.filter((x) => !x.name).map((x) => x.c);
    if (!never) log(`${path}: the condition on ${names.join(", ")}, which was cut, always holds now; removed`);
  };
  spec.rules.forEach((r, i) => settle(r, `rules[${i}]`));
  spec.dialogues.forEach((d, i) => {
    d.starts.forEach((s, j) => settle(s, `dialogues[${i}].starts[${j}]`));
    d.nodes.forEach((n, j) => n.choices.forEach((c, k) => settle(c, `dialogues[${i}].nodes[${j}].choices[${k}]`)));
  });
  if (!dead.size) return;

  for (const r of [...spec.rules]) {
    const why = dead.get(r);
    if (!why) continue;
    const rules = spec.rules.filter((x) => x !== r);
    if (r.do.some((a) => storyNeeds({ ...spec, rules }, a))) log(`${why}; the story needs what it does, so it no longer waits`);
    else (spec.rules = rules, log(`${why}; removed`));
  }
  const drop = (d: Dialogue, why: string, take: () => void, own: Action[], undo: () => void): void => {
    const before = reachedNodes(d);
    const nodes = d.nodes;
    take();
    const after = reachedNodes(d);
    const lost = nodes.filter((n) => before.has(n.id) && !after.has(n.id));
    d.nodes = nodes.filter((n) => !lost.includes(n));
    const acts = [...own, ...lost.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)])];
    if (d.starts.length && !acts.some((a) => storyNeeds(spec, a))) return log(`${why}; removed`);
    const opens = d.starts.length > 0;
    d.nodes = nodes;
    undo();
    log(`${why}; ${opens ? "the story needs what it does" : "nothing else opens the conversation"}, so it no longer waits`);
  };
  for (const d of spec.dialogues) {
    for (const s of [...d.starts]) {
      const why = dead.get(s);
      if (!why) continue;
      const starts = d.starts;
      drop(d, why, () => (d.starts = starts.filter((x) => x !== s)), [], () => (d.starts = starts));
    }
    for (const n of [...d.nodes]) for (const c of [...n.choices]) {
      const why = dead.get(c);
      if (!why || !d.nodes.includes(n)) continue;
      const choices = n.choices;
      drop(d, why, () => (n.choices = choices.filter((x) => x !== c)), c.do, () => (n.choices = choices));
    }
  }
}

import type { Action, Cond, GameSpec, Gate } from "./spec";

interface Producer {
  gives: string[];
  needs: string[];
}

const TESTED: Record<string, string> = { flag: "flag", var: "var", has_item: "item", quest: "quest", has_ability: "ability", scarred: "scar" };
const FIRED: Record<string, string> = {
  item_collected: "item", flag_set: "flag", quest_done: "quest", quest_stage: "quest", quest_started: "started", interact: "object", dialogue_ended: "dialogue",
  var_reached: "var", scarred: "scar", object_destroyed: "object",
};
const DONE: Record<string, string> = {
  set_flag: "flag", set_var: "var", add_var: "var", give_item: "item", spawn_item: "item", open: "opened", reveal: "object", start_quest: "started",
  advance_quest: "quest", start_dialogue: "dialogue", grant_ability: "ability", scar: "scar",
};

const ofCond = (c: Cond): string[] => (TESTED[c.test] && c.op !== "not" ? [`${TESTED[c.test]}:${c.ref}`] : []);
const ofAction = (a: Action): string[] => (a.do === "win" ? ["win:"] : DONE[a.do] ? [`${DONE[a.do]}:${a.ref}`] : []);
const ofGate = (g: Gate | undefined): string[] => {
  if (!g) return [];
  const kind = { key: "item", items: "item", ability: "ability", flag: "flag", quest: "quest" }[g.kind as string];
  return kind ? [`${kind}:${g.ref}`] : [];
};

function shapeNeeds(spec: GameSpec): string[] {
  const s = spec.shape;
  switch (s?.kind) {
    case "heist":
      return [`item:${s.target}`, ...s.approaches.flatMap((a) => (a.item ? [`item:${a.item}`] : [])), ...s.intel.flatMap((i) => (i.from ? [`person:${i.from}`] : []))];
    case "clock":
      return [...s.moments.flatMap((m) => (m.saved ? [`flag:${m.saved}`] : [])), ...s.keep.map((k) => `flag:${k}`)];
    case "case":
      return [`person:${s.hearer}`, ...s.clues.map((c) => `${c.from === "person" ? "person" : "object"}:${c.ref}`)];
    case "hold":
      return [`object:${s.heart}`];
    default:
      return [];
  }
}

export function plotPeople(spec: GameSpec): Set<string> {
  const people = new Set(spec.npcs.map((n) => n.id));
  const producers = new Map<string, Producer[]>();
  const add = (gives: string[], needs: string[]) => {
    for (const g of gives) {
      const list = producers.get(g) ?? [];
      list.push({ gives, needs });
      producers.set(g, list);
    }
  };
  const named = (ref: string): string[] => (ref ? [`person:${ref}`, `item:${ref}`, `object:${ref}`, `flag:${ref}`, `scar:${ref}`] : []);

  for (const q of spec.quests) {
    const stages = q.stages.flatMap((s) => [...named(s.objective.ref), ...named(s.objective.to)]);
    const asked = q.auto || q.main ? [] : [`started:${q.id}`];
    const needs = [...stages, ...asked, ...(q.mission?.giver ? [`person:${q.mission.giver}`] : []), ...(q.mission?.requires ?? []).flatMap(ofGate)];
    const gives = [q.rewards, ...q.stages.flatMap((s) => [s.then, s.begin ?? []])].flat().flatMap(ofAction);
    add([`quest:${q.id}`, ...gives, ...(q.next ? [`started:${q.next}`] : [])], needs);
  }
  for (const d of spec.dialogues) {
    const owners = spec.npcs.filter((n) => n.dialogue === d.id).map((n) => `person:${n.id}`);
    const conds = d.starts.flatMap((s) => s.if.flatMap(ofCond));
    const via = [`dialogue:${d.id}`];
    add(via, [...owners]);
    for (const n of d.nodes) {
      if (n.do.length) add(n.do.flatMap(ofAction), [...via, ...conds]);
      for (const c of n.choices) if (c.do.length) add(c.do.flatMap(ofAction), [...via, ...conds, ...c.if.flatMap(ofCond)]);
    }
  }
  for (const r of spec.rules) {
    const from = FIRED[r.on] ? [`${FIRED[r.on]}:${r.ref}`] : [];
    const spoken = r.on === "interact" && people.has(r.ref) ? [`person:${r.ref}`] : [];
    add(r.do.flatMap(ofAction), [...from, ...spoken, ...r.if.flatMap(ofCond)]);
  }
  for (const n of spec.npcs) if (n.memory?.gift) add([`item:${n.memory.gift}`, `opened:${n.memory.gift}`], [`person:${n.id}`]);
  for (const n of spec.npcs) for (const s of n.shop) add([`item:${s.item}`], [`person:${n.id}`]);
  for (const i of spec.items) if (i.kind === "ability") add([`ability:${i.ref}`], [`item:${i.id}`]);
  for (const o of spec.objects) add([...(o.flag ? [`flag:${o.flag}`] : []), ...(o.item ? [`item:${o.item}`] : [])], [`object:${o.id}`]);
  for (const o of spec.objects) if (o.gate) add([`object:${o.id}`], [...ofGate(o.gate), `opened:${o.id}`]);

  const purse = new Set(spec.items.filter((i) => i.kind === "currency").map((i) => `item:${i.id}`));
  const start = [
    ...(spec.win.kind === "quest" ? [`quest:${spec.win.ref}`] : spec.win.kind === "flag" ? [`flag:${spec.win.ref}`] : []),
    ...spec.quests.filter((q) => q.main).map((q) => `quest:${q.id}`),
    ...spec.regions.flatMap((r) => r.connections.flatMap((c) => ofGate(c.gate))),
    ...spec.objects.filter((o) => o.type === "door").flatMap((o) => ofGate(o.gate)),
    ...shapeNeeds(spec),
    "win:",
  ];
  const seen = new Set<string>(start);
  const queue = [...seen];
  while (queue.length) {
    const t = queue.pop()!;
    if (purse.has(t)) continue;
    for (const p of producers.get(t) ?? [])
      for (const n of p.needs) if (!seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
  }
  return new Set([...seen].filter((t) => t.startsWith("person:")).map((t) => t.slice(7)).filter((id) => people.has(id)));
}

export function questGiver(spec: GameSpec, quest: string): string {
  const q = spec.quests.find((x) => x.id === quest);
  if (q?.mission?.giver) return q.mission.giver;
  const starts = (list: readonly { do: string; ref: string }[]) => list.some((a) => a.do === "start_quest" && a.ref === quest);
  const talk = spec.dialogues.find((d) => d.nodes.some((n) => starts(n.do) || n.choices.some((c) => starts(c.do))));
  return talk ? spec.npcs.find((n) => n.dialogue === talk.id)?.id ?? "" : "";
}

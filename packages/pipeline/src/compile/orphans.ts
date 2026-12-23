import type { GameSpec } from "@gen/spec";
import { staticSupply } from "@gen/verify";

type Action = GameSpec["rules"][number]["do"][number];

export interface Reach { dialogues: Set<string>; flags: Set<string>; deadRules: Set<string> }

export function reach(spec: GameSpec): Reach {
  const dialogues = new Set(spec.npcs.map((n) => n.dialogue).filter(Boolean) as string[]);
  const flags = new Set(spec.objects.map((o) => o.flag).filter(Boolean) as string[]);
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
      for (const st of q.stages) { run(st.then); run((st as { begin?: Action[] }).begin); }
    }
    for (const d of spec.dialogues) {
      if (!dialogues.has(d.id)) continue;
      for (const n of d.nodes) { run(n.do); for (const c of n.choices ?? []) run(c.do); }
    }
    for (const r of spec.rules) {
      const waits = r.on === "flag_set" && !!r.ref && !flags.has(r.ref);
      const blocked = r.if.some((c) => c.test === "flag" && c.op === "is" && !!c.ref && !flags.has(c.ref));
      if (waits || blocked) continue;
      live.add(r.id);
      run(r.do);
    }
    if (dialogues.size + flags.size + live.size === before) break;
  }
  return { dialogues, flags, deadRules: new Set(spec.rules.filter((r) => !live.has(r.id)).map((r) => r.id)) };
}

export function reachableDialogues(spec: GameSpec): Set<string> {
  return reach(spec).dialogues;
}

export function flagSettable(spec: GameSpec, flag: string, r = reach(spec)): boolean {
  return r.flags.has(flag);
}

const tokens = (id: string) => id.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function attachOrphans(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const open = reach(spec).dialogues;
  const win = (spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined) ?? spec.quests.find((q) => q.main);
  const landmarks = spec.regions.flatMap((r) => r.landmarks.map((l) => l.id));
  const ruleId = (base: string) => { let id = base.slice(0, 40); for (let k = 2; spec.rules.some((r) => r.id === id); k++) id = `${base.slice(0, 37)}_${k}`; return id; };
  const lastStage = win?.stages[win.stages.length - 1];
  const finalFlag = lastStage?.objective.type === "choice" ? lastStage.objective.ref : "";
  const decides = (d: GameSpec["dialogues"][number]) => !!finalFlag && d.nodes.some((n) => [...(n.do ?? []), ...(n.choices ?? []).flatMap((c) => c.do ?? [])].some((a) => a.do === "set_flag" && a.ref === finalFlag));
  for (const d of spec.dialogues) {
    if (open.has(d.id) || decides(d)) continue;
    const obj = spec.objects.filter((o) => o.id.length >= 4 && d.id.includes(o.id)).sort((a, b) => b.id.length - a.id.length)[0];
    if (obj) {
      spec.rules.push({ id: ruleId(`open_${d.id}`), on: "interact", ref: obj.id, n: 0, if: [], once: false, do: [{ do: "start_dialogue", ref: d.id, n: 0, at: "", text: "" }] } as GameSpec["rules"][number]);
      fix(`dialogue ${d.id}: nobody could open it; using ${obj.id}, which it is named for, now opens it`);
      continue;
    }
    const words = new Set(tokens(d.id));
    const byLast = landmarks.filter((l) => { const t = tokens(l).pop() ?? ""; return t.length >= 4 && words.has(t); });
    if (byLast.length === 1 && win) {
      spec.rules.push({ id: ruleId(`open_${d.id}`), on: "enter_landmark", ref: byLast[0]!, n: 0, if: [{ test: "quest", ref: win.id, op: "active", n: 0 }], once: false, do: [{ do: "start_dialogue", ref: d.id, n: 0, at: "", text: "" }] } as GameSpec["rules"][number]);
      fix(`dialogue ${d.id}: nobody could open it; reaching ${byLast[0]}, which it is named for, now opens it`);
      continue;
    }
    const elsewhere = JSON.stringify({ ...spec, dialogues: spec.dialogues.filter((x) => x.id !== d.id) });
    let made = 0;
    for (const st of d.starts) {
      const node = d.nodes.find((n) => n.id === st.node);
      const acts = (node?.do ?? []).filter((a) => a.do !== "start_dialogue");
      if (!node || !acts.length) continue;
      if (acts.every((a) => a.do === "set_flag" && !!a.ref && !elsewhere.includes(`"${a.ref}"`))) continue;
      const text = (node.text ?? "").trim();
      spec.rules.push({
        id: ruleId(`auto_${d.id}_${node.id}`), on: "timer", ref: "", n: 1, if: st.if.map((c) => ({ ...c })), once: true,
        do: [...acts.map((a) => ({ ...a })), ...(text ? [{ do: "toast", ref: "", n: 0, at: "", text: text.slice(0, 240) }] : [])],
      } as GameSpec["rules"][number]);
      made++;
    }
    if (made) fix(`dialogue ${d.id}: nobody could open it; what ${made === 1 ? "its line does" : `${made} of its lines do`} now happens by itself when the same conditions hold`);
  }
}

export function dropHollowChoices(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  for (const q of spec.quests) {
    for (let i = q.stages.length - 2; i >= 0; i--) {
      const st = q.stages[i]!;
      if (st.objective.type !== "choice" || !st.objective.ref || q.stages.length < 2) continue;
      if (flagSettable(spec, st.objective.ref)) continue;
      const then = st.then ?? [];
      q.stages.splice(i, 1);
      const prev = q.stages[i - 1];
      if (then.length) (prev ?? q.stages[0]!).then = [...((prev ?? q.stages[0]!).then ?? []), ...then];
      for (const r of spec.rules) if (r.on === "quest_stage" && r.ref === q.id && r.n > i) r.n -= 1;
      fix(`quest ${q.id}: stage ${i + 1} waited on a choice (${st.objective.ref}) that nothing the player can reach offers; left out`);
    }
  }
}

function placeOf(spec: GameSpec, q: GameSpec["quests"][number], at: number): string {
  const regionOf = (o: GameSpec["quests"][number]["stages"][number]["objective"]): string => {
    if (o.type === "reach") return spec.regions.find((r) => r.id === o.ref || r.landmarks.some((l) => l.id === o.ref))?.id ?? "";
    if (o.type === "talk") return spec.npcs.find((n) => n.id === o.ref)?.region ?? "";
    if (o.type === "deliver") return spec.npcs.find((n) => n.id === o.to)?.region ?? "";
    if (o.type === "activate") return spec.objects.find((x) => x.id === o.ref)?.region ?? "";
    return "";
  };
  for (let i = at - 1; i >= 0; i--) { const r = regionOf(q.stages[i]!.objective); if (r) return r; }
  for (let i = at + 1; i < q.stages.length; i++) { const r = regionOf(q.stages[i]!.objective); if (r) return r; }
  return spec.regions[0]?.id ?? "";
}

export function sourceNeededItems(spec: GameSpec, fix: (msg: string) => void): void {
  if (spec.open) return;
  const r0 = reach(spec);
  if (spec.dialogues.every((d) => r0.dialogues.has(d.id)) && !r0.deadRules.size) return;
  const reachable = { ...spec, dialogues: spec.dialogues.filter((d) => r0.dialogues.has(d.id)), rules: spec.rules.filter((r) => !r0.deadRules.has(r.id)) } as GameSpec;
  for (const q of spec.quests) {
    q.stages.forEach((st, i) => {
      const o = st.objective;
      if ((o.type !== "collect" && o.type !== "deliver") || !o.ref || !spec.items.some((it) => it.id === o.ref)) return;
      if (staticSupply(reachable, o.ref).sources > 0) return;
      const region = spec.regions.find((r) => r.id === placeOf(spec, q, i));
      if (!region) return;
      const at = region.beats.findIndex((b) => b.beat === "boss" || b.beat === "exit");
      region.beats.splice(at >= 0 ? at : region.beats.length, 0, { beat: "treasure", ref: o.ref });
      (reachable.regions.find((r) => r.id === region.id) ?? region).beats = region.beats;
      fix(`item ${o.ref}: quest ${q.id} stage ${i + 1} asks for it and nothing the player can reach gave it (a conversation nobody can open, or a rule that waits on one); now in a chest in ${region.id}`);
    });
  }
}

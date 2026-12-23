import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { hasSource } from "./promises";

export interface SpentAdvance {
  list: string;
  index: number;
  dialogue: string;
  quest: string;
  npc: string;
}

const PLAYED = new Set(["defeat", "survive", "defend", "clear"]);
const SELF = new Set(["talk", "reach", "choice", ...PLAYED]);

type Stage = GameSpec["quests"][number]["stages"][number];

function passesAlone(spec: GameSpec, st: Stage, sources: (item: string) => boolean): boolean {
  const o = st.objective;
  if (SELF.has(o.type)) return true;
  if (o.type === "collect" || o.type === "deliver") return sources(o.ref);
  if (o.type === "activate") return (spec.objects ?? []).some((x) => x.id === o.ref || (x as { tag?: string }).tag === o.ref);
  return false;
}

export function spentAdvances(spec: GameSpec): SpentAdvance[] {
  const talkers = new Map<string, Set<string>>();
  for (const q of spec.quests) {
    for (const st of q.stages) if (st.objective.type === "talk") (talkers.get(q.id) ?? talkers.set(q.id, new Set()).get(q.id)!).add(st.objective.ref);
  }
  const people = new Map<string, string[]>();
  for (const n of spec.npcs) if (n.dialogue) (people.get(n.dialogue) ?? people.set(n.dialogue, []).get(n.dialogue)!).push(n.id);
  const known = new Map<string, boolean>();
  const sources = (item: string) => {
    if (!known.has(item)) {
      let ok = false;
      try { ok = hasSource(spec, item); } catch { ok = false; }
      known.set(item, ok);
    }
    return known.get(item)!;
  };
  const othersPassAlone = (qid: string, npc: string) => {
    const q = spec.quests.find((x) => x.id === qid);
    return !!q && q.stages.every((st) => (st.objective.type === "talk" && st.objective.ref === npc) || passesAlone(spec, st, sources));
  };
  const out: SpentAdvance[] = [];
  spec.dialogues.forEach((d, di) => {
    const who = people.get(d.id) ?? [];
    if (!who.length) return;
    const starts = d.starts ?? [];
    const greetings = new Set(starts.length ? starts.filter((s) => !(s.if ?? []).length).map((s) => s.node) : [d.nodes[0]?.id]);
    d.nodes.forEach((n, ni) => {
      if (!greetings.has(n.id)) return;
      (n.do ?? []).forEach((a, index) => {
        if (a.do !== "advance_quest") return;
        const npc = who.find((p) => talkers.get(a.ref)?.has(p));
        if (npc && othersPassAlone(a.ref, npc)) out.push({ list: `dialogues[${di}].nodes[${ni}].do`, index, dialogue: d.id, quest: a.ref, npc });
      });
    });
  });
  return out;
}

export function checkSpentAdvances(ctx: Ctx): void {
  for (const s of spentAdvances(ctx.spec)) {
    ctx.add("quest.action_spent", `${s.list}[${s.index}]`,
      `advance_quest ${s.quest} in the greeting of ${s.npc}: talking to ${s.npc} already passes this stage; the engine ignores the action there, and on any other stage it would only skip one that passes by its own objective.`,
      "Remove the action; the talk stage completes when the conversation opens.");
  }
}

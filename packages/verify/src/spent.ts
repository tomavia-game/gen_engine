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
import { hasSource } from "./promises";

export interface SpentAdvance {
  /** Path of the action list holding it, e.g. dialogues[2].nodes[0].do. */
  list: string;
  /** Index of the action in that list. */
  index: number;
  dialogue: string;
  quest: string;
  npc: string;
}

/** Stages a conversation can never complete (packages/sim/src/logic/dialogue.ts, PLAYED). */
const PLAYED = new Set(["defeat", "survive", "defend", "clear"]);
/** Stages that pass by their own objective whatever the conversation does. */
const SELF = new Set(["talk", "reach", "choice", ...PLAYED]);

type Stage = GameSpec["quests"][number]["stages"][number];

/** Whether a stage can pass without any conversation's advance_quest: by its own objective, with what it needs in the game. */
function passesAlone(spec: GameSpec, st: Stage, sources: (item: string) => boolean): boolean {
  const o = st.objective;
  if (SELF.has(o.type)) return true;
  if (o.type === "collect" || o.type === "deliver") return sources(o.ref);
  if (o.type === "activate") return (spec.objects ?? []).some((x) => x.id === o.ref || (x as { tag?: string }).tag === o.ref);
  return false;
}

/**
 * advance_quest actions that are spent in every situation they can fire, so removing them
 * cannot make the game unwinnable:
 * - the conversation belongs to a person X that a talk stage of quest Q names (talking to X
 *   passes that stage itself, which is what the model meant by the action);
 * - the action sits in a start node with no conditions, the greeting of the first conversation
 *   (a later node, reached on another visit or after a flag, may be the one way a stage passes);
 * - every other stage of Q passes by its own objective (a talk, reach, choice, a played stage,
 *   or a collect, deliver or activate whose item has a source or whose object exists). The
 *   greeting fires on whatever stage is current when X is spoken to, so any stage it could have
 *   completed must be able to pass without it.
 * Anything else is kept: the engine may still pass a stage by it.
 */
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
      // Compile runs this on a spec before its final parse; a supply count that cannot run keeps the action.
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

/**
 * A giver's repeat line that follows the quest (#138). A giver's conversation is written once:
 * its repeat line gives the step that came after the giver's own stage, and every later visit
 * plays that same, stale instruction ("find the Torn Glove" long after it was shown to Lady
 * Vane). With no engine condition on a quest's current stage, the quest itself marks its
 * progress: each later stage's `then` sets an internal flag `<quest>_s<n>_done` (n 1-based, like
 * the story doors' `<door>_opened`; nothing reads it for progress), and the giver gets one start
 * per such flag, latest first, whose line is that next stage's own step line. A start for the
 * finished quest comes first: the model's own line when one exists, else a plain closing line,
 * unless that quest wins the game (nobody could hear it).
 * At most `REPEAT_CAP` stages per giver. Regional games only.
 */
import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";

export const REPEAT_CAP = QUEST_STAGES_MAX - 2;

type Dialogue = GameSpec["dialogues"][number];
type Node = Dialogue["nodes"][number];
type Start = Dialogue["starts"][number];

const sentence = (t: string) => {
  const s = t.trim().replace(/\s+/g, " ");
  return s ? `${s[0]!.toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? "" : "."}` : "";
};

export const followStart = (s: Pick<Start, "node">) => /^follow_\w+_(?:\d+|done)$/.test(s.node);

const asksForChoice = (q: GameSpec["quests"][number], s: Start) =>
  s.if.some((c) => c.test === "flag" && c.op === "not" && q.stages.some((st) => st.objective.type === "choice" && st.objective.ref === c.ref))
  && s.if.some((c) => c.test === "flag" && c.op === "is" && q.stages.some((st) => st.then.some((a) => a.do === "set_flag" && a.ref === c.ref)));

export function servedGiverRepeats(spec: GameSpec, fix: (msg: string) => void): void {
  followingRepeats(spec, fix, (q, k, d, npc) => {
    const next = q.stages[k + 1]!.objective;
    if (next.type !== "deliver" || next.to !== npc) return false;
    const repeats = d.starts.filter((s) => s.if.length && !asksForChoice(q, s) && !s.if.some((c) => c.test === "quest" && c.op === "done"));
    return repeats.length > 0 && repeats.every((s) => {
      const seen = new Set<string>();
      for (let id = s.node; id && id !== "end" && !seen.has(id);) {
        seen.add(id);
        const n = d.nodes.find((x) => x.id === id);
        if (!n || n.do.length || n.choices.length) return !n;
        id = n.next;
      }
      return true;
    });
  });
}

export function followingRepeats(spec: GameSpec, fix: (msg: string) => void, only?: (q: GameSpec["quests"][number], k: number, d: Dialogue, npc: string) => boolean): void {
  if (spec.open) return;
  const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
  if (!q) return;
  for (const npc of spec.npcs) {
    const d = spec.dialogues.find((x) => x.id === npc.dialogue);
    if (!d || !(d.starts ?? []).length) continue;
    const k = q.stages.findIndex((st) => st.objective.type === "talk" && st.objective.ref === npc.id);
    if (k < 0 || k + 2 >= q.stages.length || (only && !only(q, k, d, npc.id))) continue;
    // Stages that pass after the giver's next one, each followed by a step the giver can name.
    const later: number[] = [];
    for (let j = k + 1; j < q.stages.length - 1 && later.length < REPEAT_CAP; j++) later.push(j);
    const added: Start[] = [];
    for (const j of [...later].reverse()) {
      const next = q.stages[j + 1]!;
      const line = sentence(next.text);
      if (!line) continue;
      const flag = `${q.id}_s${j + 1}_done`;
      const st = q.stages[j]!;
      if (!st.then.some((a) => a.do === "set_flag" && a.ref === flag)) st.then = [...st.then, { do: "set_flag", ref: flag, n: 0, at: "", text: "" } as Node["do"][number]];
      const id = `follow_${q.id}_${j + 2}`;
      if (!d.nodes.some((n) => n.id === id)) d.nodes.push({ id, who: npc.id, text: line, emote: "neutral", next: "end", choices: [], do: [] } as unknown as Node);
      added.push({ node: id, if: [{ test: "flag", ref: flag, op: "is", n: 0 }] } as Start);
    }
    if (!added.length) continue;
    const doneStart = (d.starts ?? []).find((s) => s.if.some((c) => c.test === "quest" && c.ref === q.id && c.op === "done"));
    const head: Start[] = [];
    if (!doneStart && !(spec.win.kind === "quest" && spec.win.ref === q.id)) {
      const id = `follow_${q.id}_done`;
      if (!d.nodes.some((n) => n.id === id)) d.nodes.push({ id, who: npc.id, text: "Thank you. You did everything I asked.", emote: "happy", next: "end", choices: [], do: [] } as unknown as Node);
      head.push({ node: id, if: [{ test: "quest", ref: q.id, op: "done", n: 0 }] } as Start);
    }
    const asking = d.starts.filter((s) => s !== doneStart && asksForChoice(q, s));
    const rest = d.starts.filter((s) => s !== doneStart && !asking.includes(s) && !added.some((a) => a.node === s.node));
    d.starts = [...(doneStart ? [doneStart] : head), ...asking, ...added, ...rest];
    fix(`dialogue ${d.id}: ${npc.id}'s repeat line follows ${q.id} through ${added.length} later stages`);
  }
}

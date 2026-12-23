/**
 * Choices that decide nothing (issue #36).
 *
 * A `choice <flag>` stage of the quest the win depends on is finished by whichever
 * dialogue option sets the flag. When those options also set different flags of
 * their own (an "outcome": `chose_finch`, `chose_wrong_guest`) the model meant the
 * choice to matter, but if nothing reads those flags and every option leads to the
 * same result, every option wins: the choice decides nothing. Regional games have no
 * ending system, so the only way a choice can decide is a `lose` (with its own text)
 * on the wrong options, or a later read of the outcome flag.
 *
 * Open worlds are skipped: their endings (`set_ending`, `open.story.endings`) are
 * checked by the open-world passes.
 */
import type { Action, DialogueChoice, GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { flagUses } from "./dialogue";
import { endingPerOptionHint, optionEnds, type ChoiceKind } from "./choice-ends";

/** Actions that only show or sound: two options differing only in these end the same way. */
const COSMETIC = new Set<string>(["toast", "banner", "hint", "shake", "set_music", "set_weather", "set_lighting", "slow_time", "mark", "unmark", "call"]);

/** A bracketed consequence in an option label: "Accuse Mr. Finch (the pearls go back to Mrs. Hale)". */
export const LABEL_SPOILER = /\s*\([^()]{3,}\)\s*/g;

export interface ChoiceOptionInfo {
  /** Index of the option in the node's choices. */
  index: number;
  path: string;
  text: string;
  /** Flags this option sets besides the stage's flag. */
  outcomeFlags: string[];
  /** The node it leads to ("end" or "" for none). */
  next: string;
  /** It sets the stage's flag, so picking it finishes the stage. */
  finishes: boolean;
  /** Consequential actions of the option and the nodes it leads to, as a comparable key. */
  result: string;
  /** The option (or a node it leads to) ends the game in defeat or victory. */
  loses: boolean;
  wins: boolean;
}

export interface StageChoice {
  quest: string;
  questIndex: number;
  stageIndex: number;
  flag: string;
  dialogue: string;
  dialogueIndex: number;
  node: string;
  nodeIndex: number;
  /** Every option of the node (at least one of them sets the stage's flag). */
  options: ChoiceOptionInfo[];
  /** The options set different outcome flags: the model meant the choice to matter. */
  meant: boolean;
  /** Among the options that finish the stage: more than one, setting different outcome flags. */
  meantFinishing: boolean;
  /** Some outcome flag is read by something (a rule, a condition, a gate, the win, an objective). */
  read: boolean;
  /** The finishing options lead to more than one result (a lose on some, a different quest path...). */
  differs: boolean;
  kind: ChoiceKind;
  endsApart: boolean;
}

/** Quests the win depends on: the win quest and any quest whose completion a rule turns into a win. */
export function winningQuests(spec: GameSpec): Set<string> {
  const ids = new Set<string>();
  if (spec.win.kind === "quest" && spec.win.ref) ids.add(spec.win.ref);
  for (const r of spec.rules) if (r.on === "quest_done" && r.ref && r.do.some((a) => a.do === "win")) ids.add(r.ref);
  return ids;
}

const setsFlag = (acts: Action[], flag: string) => acts.some((a) => a.do === "set_flag" && a.ref === flag);

/** Every `choice` stage of a winning quest, with the options that finish it and what they lead to. */
export function stageChoices(spec: GameSpec): StageChoice[] {
  if (spec.open) return [];
  const read = new Set(flagUses(spec).reads.map((r) => r.flag));
  const winners = winningQuests(spec);
  const out: StageChoice[] = [];
  spec.quests.forEach((q, qi) => {
    if (!winners.has(q.id)) return;
    q.stages.forEach((st, si) => {
      if (st.objective.type !== "choice" || !st.objective.ref) return;
      const flag = st.objective.ref;
      spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
        if (!n.choices.some((c) => setsFlag(c.do, flag))) return;
        const options = n.choices.map((c, ci) => optionInfo(spec, di, ni, c, ci, flag, read));
        const finishing = options.filter((o) => o.finishes);
        const outcome = (o: ChoiceOptionInfo) => [...o.outcomeFlags].sort().join(",");
        const meant = new Set(options.map(outcome)).size > 1;
        const meantFinishing = finishing.length > 1 && new Set(finishing.map(outcome)).size > 1;
        // An outcome flag read anywhere (a rule, a condition, a gate...) is what makes the options differ later.
        const isRead = finishing.flatMap((o) => o.outcomeFlags).some((f) => read.has(f));
        const differs = new Set(finishing.map((o) => o.result)).size > 1;
        out.push({ quest: q.id, questIndex: qi, stageIndex: si, flag, dialogue: d.id, dialogueIndex: di, node: n.id, nodeIndex: ni, options, meant, meantFinishing, read: isRead, differs, ...endsOf(spec, qi, flag, di, ni) });
      }));
    });
  });
  return out;
}

function endsOf(spec: GameSpec, qi: number, flag: string, di: number, ni: number): Pick<StageChoice, "kind" | "endsApart"> {
  const { kind, endsApart } = optionEnds(spec, qi, flag, di, ni);
  return { kind, endsApart };
}

export const isDecidedFate = (c: StageChoice): boolean => c.kind === "fate" && c.endsApart;

export function decidesNothingHint(c: StageChoice): string {
  if (c.kind === "fate") return endingPerOptionHint(c.quest, c.dialogue, c.node, c.flag);
  const perOption = c.kind === "unclear" ? ` If the question has no right or wrong answer: ${endingPerOptionHint(c.quest, c.dialogue, c.node, c.flag)}` : "";
  return `Make the choice decide: give each wrong option in dialogue ${c.dialogue} node ${c.node} a { do: "lose", text: "<what went wrong, then what to try>" } action and remove its set_flag "${c.flag}", so only the right option finishes the stage; or make a rule or condition read the outcome flag.${perOption}`;
}

function optionInfo(spec: GameSpec, di: number, ni: number, c: DialogueChoice, ci: number, flag: string, read: Set<string>): ChoiceOptionInfo {
  const d = spec.dialogues[di]!;
  const acts: Action[] = [...c.do];
  // The nodes this option leads to within the conversation (every branch after it).
  const seen = new Set<string>();
  const queue = [c.next];
  while (queue.length) {
    const id = queue.shift()!;
    if (!id || id === "end" || seen.has(id)) continue;
    seen.add(id);
    const node = d.nodes.find((x) => x.id === id);
    if (!node) continue;
    acts.push(...node.do);
    queue.push(node.next, ...node.choices.map((x) => x.next));
  }
  const key = acts
    .filter((a) => !COSMETIC.has(a.do))
    .filter((a) => !((a.do === "set_flag" || a.do === "clear_flag") && (a.ref === flag || !read.has(a.ref))))
    .map((a) => `${a.do}:${a.ref}:${a.n}:${a.at}`)
    .sort()
    .join("|");
  return {
    index: ci,
    path: `dialogues[${di}].nodes[${ni}].choices[${ci}]`,
    text: c.text,
    finishes: setsFlag(c.do, flag),
    outcomeFlags: c.do.filter((a) => a.do === "set_flag" && a.ref && a.ref !== flag).map((a) => a.ref),
    next: c.next,
    result: key,
    loses: acts.some((a) => a.do === "lose"),
    wins: acts.some((a) => a.do === "win"),
  };
}

/** Choice stages whose options were meant to matter and all end the same way. */
export function idleChoices(spec: GameSpec): StageChoice[] {
  return stageChoices(spec).filter((c) => c.meantFinishing && !c.read && !c.differs && !isDecidedFate(c));
}

/** Labels of a meant choice that state the consequence in brackets. */
export function spoilingLabels(spec: GameSpec): { choice: StageChoice; option: ChoiceOptionInfo }[] {
  const hits: { choice: StageChoice; option: ChoiceOptionInfo }[] = [];
  for (const c of stageChoices(spec)) {
    if (!c.meant) continue;
    for (const o of c.options) if (o.text.replace(LABEL_SPOILER, " ").trim() !== o.text.trim()) hits.push({ choice: c, option: o });
  }
  return hits;
}

export function checkChoices(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const c of idleChoices(spec)) {
    const q = spec.quests[c.questIndex]!;
    const labels = c.options.filter((o) => o.finishes).map((o) => `"${o.text}"`).join(", ");
    ctx.add("choice.decides_nothing", `quests[${c.questIndex}].stages[${c.stageIndex}].objective`,
      `Quest "${q.title}" ends on choice "${c.flag}" (dialogue ${c.dialogue}, node ${c.node}), but every option (${labels}) sets "${c.flag}" and leads to the same result: the flags that tell them apart (${[...new Set(c.options.filter((o) => o.finishes).flatMap((o) => o.outcomeFlags))].join(", ")}) are read by nothing, so every option wins${c.kind === "fate" ? ` with the same ending; the ending of each option belongs in the rules (rules[${spec.rules.length}] and after)` : ""}.`,
      decidesNothingHint(c));
  }
  for (const { choice, option } of spoilingLabels(spec)) {
    ctx.add("choice.label_spoils", option.path,
      `Option "${option.text}" of dialogue ${choice.dialogue} states its consequence in brackets, which gives the answer away.`,
      `Name only the action ("${option.text.replace(LABEL_SPOILER, " ").trim()}").`);
  }
}

import type { Action, Cond, DialogueChoice, DialogueNode, GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { flagUses } from "./dialogue";

export type ChoiceKind = "test" | "fate" | "unclear";

const ACCUSES = /\b(accus\w*|blam\w*|culprit|killer|murderer|thief|guilty|traitor|impostor|liar)\b/i;
const ASKS_FOR_THE_ANSWER = /\b(who (did|took|stole|killed|is|was|broke|hid|lied|has)\b[^.!?]*\?|(tell me|say|decide|point to) who|name (the|them|him|her|who)|riddle|password|passphrase|the (right|correct|real|true) (one|answer|name|word|door|person)|which (one )?is (right|correct|real|true))(?!\w)/i;
const WRONG_FLAG = /\b(wrong|incorrect|mistaken|innocent|false|answer\w*|guess\w*)\b/i;
const WRONG_REPLY = /(?<!nothing )\bwrong\b|\b(incorrect|mistaken|innocent|(try|guess|think|look) again|not (that|quite|this one|the one|right|correct)|that( is|'s| was) not|that (isn't|wasn't)|isn't (it|right|that))\b/i;
const FACT_QUESTION = /\b(which|what|who|whose|where|when|why|how)\b[^.!?]*\?/i;
const YOUR_DECISION = /\b(you|your|we|our|us|should|shall|will)\b/i;
const ASKS_WHAT_YOU_KNOW = /\byou (think|know|remember|recall|believe|guess)\b/i;
const DECLINES = /^(not (yet|now|sure|ready)|no,? (not|wait)|later|maybe later|wait|let me|give me|i need|i am not (sure|ready)|i'm not (sure|ready)|never ?mind|goodbye|bye|come back|ask|tell me|look|check|read|examine|inspect|talk|hear|listen|think|someone else|something else)\b|\?\s*$/i;
const COSMETIC: ReadonlySet<string> = new Set(["toast", "banner", "hint", "shake", "set_music", "set_weather", "set_lighting", "slow_time", "mark", "unmark", "call"]);
const OPENS_MORE_PLAY: ReadonlySet<string> = new Set(["start_quest", "spawn_enemy", "spawn_item", "open", "reveal", "teleport"]);
const words = (id: string) => id.replace(/_/g, " ");
const flagsSet = (acts: readonly Action[]) => acts.filter((a) => a.do === "set_flag" && a.ref).map((a) => a.ref);

function repliesTo(nodes: readonly DialogueNode[], c: DialogueChoice): string {
  const said = (acts: readonly Action[]) => acts.filter((a) => a.do !== "win" && a.do !== "lose").map((a) => a.text);
  const out = said(c.do);
  const seen = new Set<string>();
  for (let n = nodes.find((x) => x.id === c.next); n && !seen.has(n.id) && !n.choices.length; n = nodes.find((x) => x.id === n!.next)) {
    seen.add(n.id);
    out.push(n.text, ...said(n.do));
  }
  return out.join(" ");
}

export function choiceKind(spec: GameSpec, dialogue: number, node: DialogueNode): ChoiceKind {
  const nodes = spec.dialogues[dialogue]!.nodes;
  const asked = node.text.match(/[^.!?]+[.!?]*/g)?.slice(-2).join(" ") ?? node.text;
  if (ACCUSES.test(words(node.id)) || ACCUSES.test(asked) || ASKS_FOR_THE_ANSWER.test(asked)) return "test";
  const question = asked.match(FACT_QUESTION)?.[0];
  if (question && (!YOUR_DECISION.test(question) || ASKS_WHAT_YOU_KNOW.test(question))) return "test";
  for (const c of node.choices) {
    const flags = flagsSet(c.do).map(words).join(" ");
    if (ACCUSES.test(c.text) || ACCUSES.test(flags) || WRONG_FLAG.test(flags) || WRONG_REPLY.test(repliesTo(nodes, c))) return "test";
  }
  return everyAnswerDecides(node) ? "fate" : "unclear";
}

function everyAnswerDecides(node: DialogueNode): boolean {
  const answers = node.choices.filter((c) => !DECLINES.test(c.text.trim()));
  const common = commonFlags(answers.map((c) => flagsSet(c.do)));
  return answers.length > 1 && common.length > 0
    && answers.every((c) => c.do.some((a) => !COSMETIC.has(a.do) && a.do !== "lose" && !(a.do === "set_flag" && common.includes(a.ref))));
}

const commonFlags = (lists: readonly string[][]): string[] => (lists[0] ?? []).filter((f) => lists.every((l) => l.includes(f)));

export interface OptionEnd {
  index: number;
  path: string;
  text: string;
  flags: string[];
  setsStageFlag: boolean;
  ends: boolean;
  result: "won" | "lost" | "";
  closing: string;
  dead: boolean;
  asksMore: boolean;
}

export interface FinalChoice {
  quest: string;
  questIndex: number;
  stageIndex: number;
  flag: string;
  dialogue: string;
  dialogueIndex: number;
  node: string;
  nodeIndex: number;
  kind: ChoiceKind;
  options: OptionEnd[];
  endsApart: boolean;
}

interface Walk {
  flags: Set<string>;
  acts: Action[];
  end: { result: "won" | "lost"; text: string } | null;
  questDone: boolean;
  shown: string[];
  spoke: boolean;
  asksMore: boolean;
  looped: boolean;
}

function walkOption(spec: GameSpec, qi: number, flag: string, di: number, node: DialogueNode, choice: DialogueChoice): Walk {
  const quest = spec.quests[qi]!;
  const last = quest.stages[quest.stages.length - 1]!;
  const decided = new Set(node.choices.flatMap((c) => flagsSet(c.do)));
  const w: Walk = { flags: new Set(), acts: [], end: null, questDone: false, shown: [], spoke: false, asksMore: false, looped: false };
  const fired = new Set<string>();
  const holds = (c: Cond): boolean => {
    if (c.test !== "flag") return true;
    if (c.op === "not") return !w.flags.has(c.ref);
    return w.flags.has(c.ref) || !decided.has(c.ref);
  };
  const signal = (on: string, ref: string, n = 0) => {
    for (const r of spec.rules) {
      if (r.on !== on || (r.ref && r.ref !== ref) || fired.has(r.id) || (on === "quest_stage" && r.n && r.n !== n) || !r.if.every(holds)) continue;
      fired.add(r.id);
      run(r.do);
    }
  };
  const finish = (result: "won" | "lost", text: string) => { w.end ??= { result, text }; };
  const finishQuest = () => {
    if (w.questDone) return;
    w.questDone = true;
    run(last.then);
    signal("quest_stage", quest.id, quest.stages.length);
    run(quest.rewards);
    signal("quest_done", quest.id);
  };
  const run = (acts: readonly Action[]) => {
    for (const a of acts) {
      w.acts.push(a);
      if (a.do === "win") finish("won", a.text || spec.win.text);
      else if (a.do === "lose") finish("lost", a.text || spec.lose.text);
      else if (a.do === "set_flag" && a.ref && !w.flags.has(a.ref)) {
        w.flags.add(a.ref);
        if (a.ref === flag) finishQuest();
        signal("flag_set", a.ref);
      } else if (a.do === "clear_flag") w.flags.delete(a.ref);
      else if (a.do === "advance_quest" && a.ref === quest.id) finishQuest();
      else if (a.do === "give_item") signal("item_collected", a.ref);
      else if (a.do === "set_var" || a.do === "add_var") signal("var_reached", a.ref);
      else if (a.do === "start_dialogue") openDialogue(a.ref);
      else if ((a.do === "banner" || a.do === "toast" || a.do === "hint") && a.text) {
        w.spoke = true;
        if (a.do === "banner" && !w.shown.includes(a.text)) w.shown.push(a.text);
      }
    }
  };
  const seen = new Set<string>();
  const visit = (d: GameSpec["dialogues"][number], id: string) => {
    if (d === spec.dialogues[di] && id === node.id) { w.looped = true; return; }
    const n = d.nodes.find((x) => x.id === id);
    if (!n || seen.has(`${d.id}.${id}`)) return;
    seen.add(`${d.id}.${id}`);
    w.spoke = true;
    run(n.do);
    if (!n.choices.length) return visit(d, n.next);
    w.asksMore = true;
    for (const c of n.choices) { run(c.do); visit(d, c.next); }
  };
  const openDialogue = (id: string) => {
    const d = spec.dialogues.find((x) => x.id === id);
    for (const s of d?.starts ?? []) visit(d!, s.node);
  };
  run(choice.do);
  visit(spec.dialogues[di]!, choice.next);
  signal("dialogue_ended", spec.dialogues[di]!.id);
  if (w.questDone && spec.win.kind === "quest" && spec.win.ref === quest.id) finish("won", spec.win.text);
  if (spec.win.kind === "flag" && w.flags.has(spec.win.ref)) finish("won", spec.win.text);
  return w;
}

const winsGame = (spec: GameSpec, id: string) =>
  (spec.win.kind === "quest" && spec.win.ref === id) || spec.rules.some((r) => r.on === "quest_done" && r.ref === id && r.do.some((a) => a.do === "win"));

export function optionEnds(spec: GameSpec, qi: number, flag: string, di: number, ni: number): Pick<FinalChoice, "kind" | "options" | "endsApart"> {
  const node = spec.dialogues[di]!.nodes[ni]!;
  const kind = choiceKind(spec, di, node);
  const here = `dialogues[${di}].nodes[${ni}].`;
  const endsLater = spec.rules.some((r) => r.do.some((a) => a.do === "win" || a.do === "lose"))
    || flagUses(spec).sets.some((s) => s.flag === flag && !s.path.startsWith(here));
  const options = node.choices.map((c, ci): OptionEnd => {
    const w = walkOption(spec, qi, flag, di, node, c);
    const ends = !!w.end || w.questDone;
    const commits = w.acts.some((a) => !COSMETIC.has(a.do));
    const playsOn = endsLater && w.acts.some((a) => OPENS_MORE_PLAY.has(a.do));
    const refused = !commits || (kind === "test" && w.spoke);
    return {
      index: ci, path: `${here}choices[${ci}]`, text: c.text,
      flags: [...new Set(flagsSet(c.do))].filter((f) => f !== flag),
      setsStageFlag: flagsSet(c.do).includes(flag),
      ends, result: w.end?.result ?? "",
      closing: JSON.stringify([w.end?.result ?? "", w.end?.text ?? "", ...w.shown]),
      dead: !ends && !refused && !playsOn && !DECLINES.test(c.text.trim()),
      asksMore: w.asksMore,
    };
  });
  return { kind, options, endsApart: new Set(options.filter((o) => o.ends).map((o) => o.closing)).size > 1 };
}

export function finalChoices(spec: GameSpec): FinalChoice[] {
  if (spec.open) return [];
  const out: FinalChoice[] = [];
  spec.quests.forEach((q, qi) => {
    const si = q.stages.length - 1;
    const o = q.stages[si]?.objective;
    if (!o || o.type !== "choice" || !o.ref || !winsGame(spec, q.id)) return;
    spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
      if (n.choices.length < 2 || !n.choices.some((c) => flagsSet(c.do).includes(o.ref))) return;
      out.push({ quest: q.id, questIndex: qi, stageIndex: si, flag: o.ref, dialogue: d.id, dialogueIndex: di, node: n.id, nodeIndex: ni, ...optionEnds(spec, qi, o.ref, di, ni) });
    }));
  });
  return out;
}

export function sharedChoiceFlag(c: FinalChoice): string {
  const answers = c.options.filter((o) => o.ends || o.dead);
  if (answers.every((o) => o.setsStageFlag)) return c.flag;
  return commonFlags(answers.map((o) => o.flags))[0] ?? `${c.quest.slice(0, 33)}_choice_made`;
}

const wrongOrRightHint = (flag: string) => `If the option is a wrong answer, give it { do: "lose", text: "<what went wrong, then what to try>" }, or let its reply say it is wrong and to try again. If it is a right answer, give it { do: "set_flag", ref: "${flag}" }.`;

export function endingPerOptionHint(quest: string, dialogue: string, node: string, flag: string): string {
  return `No answer to this question is wrong, so do not make an option lose: every option ends the game, each with its own ending. In dialogue ${dialogue} node ${node} every option sets the flag "${flag}" and a flag of its own (chose_<option>), and the last stage of quest ${quest} is choice "${flag}". For each option add a rule { on: "quest_done", ref: "${quest}", if: [{ test: "flag", ref: "chose_<option>", op: "is" }], do: [{ do: "win", text: "<what the player chose and what came of it>" }] }, with a different text for each.`;
}

export function checkChoiceEnds(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const c of finalChoices(spec)) {
    for (const o of c.options) {
      if (!o.dead) continue;
      const stage = `quests[${c.questIndex}].stages[${c.stageIndex}]`;
      const perOption = endingPerOptionHint(c.quest, c.dialogue, c.node, sharedChoiceFlag(c));
      ctx.add("choice.option_no_end", o.path,
        `Option "${o.text}" at ${o.path} (dialogue ${c.dialogue}, node ${c.node}) ends nothing: the last stage of quest "${spec.quests[c.questIndex]!.title}" (${stage}) waits on "${c.flag}", which this option does not set, so the game goes on and asks the same question again${c.kind !== "test" ? `; the ending of each option belongs in the rules (rules[${spec.rules.length}] and after)` : ""}.`,
        c.kind === "fate" ? perOption : c.kind === "test" ? wrongOrRightHint(c.flag) : `${wrongOrRightHint(c.flag)} If the question has no right or wrong answer: ${perOption}`);
    }
  }
}

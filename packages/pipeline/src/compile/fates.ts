import { parseSpec, type GameSpec } from "@gen/spec";
import { flagUses } from "@gen/verify/dialogue";
import { finalChoices, LABEL_SPOILER, sharedChoiceFlag, startsWithVerb, type FinalChoice, type OptionEnd } from "@gen/verify";
import { stepPhrase } from "../text/templates";
import { clip, slug } from "../util/text";

type Action = GameSpec["rules"][number]["do"][number];

const CLOSING_MAX = 200;
const FATE_VERBS = /^(accept|refuse|spare|forgive|share|donate|destroy|join|side|stay|let|hand|turn|send|put|make|become|walk|drop|throw|swear|serve|betray|trust|release|marry|offer|call|set)\b/i;
const YOURS: readonly [RegExp, string][] = [
  [/\bI'm\b/g, "you are"], [/\bI am\b/g, "you are"], [/\bI'll\b/g, "you will"], [/\bI've\b/g, "you have"], [/\bI\b/g, "you"],
  [/\bmyself\b/gi, "yourself"], [/\bmy\b/gi, "your"], [/\bmine\b/gi, "yours"], [/\bme\b/gi, "you"], [/\bour\b/gi, "your"],
];

const act = (a: Partial<Action> & { do: string }): Action => ({ ref: "", n: 0, at: "", text: "", ...a }) as Action;
const answersOf = (c: FinalChoice): OptionEnd[] => c.options.filter((o) => o.ends || o.dead);
const settled = (c: FinalChoice): boolean => {
  const answers = answersOf(c);
  return answers.every((o) => o.ends) && new Set(answers.map((o) => o.closing)).size === answers.length;
};

const freeFlag = (want: string, taken: ReadonlySet<string>): string => {
  const base = want.slice(0, 40).replace(/_+$/, "");
  for (let i = 1; ; i++) {
    const id = i === 1 ? base : `${base}_${i}`;
    if (!taken.has(id)) return id;
  }
};

export function closingLine(label: string): string {
  const plain = label.replace(LABEL_SPOILER, " ").replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
  const yours = YOURS.reduce((s, [re, to]) => s.replace(re, to), plain);
  const line = startsWithVerb(plain) || FATE_VERBS.test(plain)
    ? `You chose to ${yours.charAt(0).toLowerCase()}${yours.slice(1)}.`
    : `Your choice: ${yours.charAt(0).toUpperCase()}${yours.slice(1)}.`;
  return clip(line, CLOSING_MAX);
}

function dropSharedWins(spec: GameSpec, c: FinalChoice, flag: string): void {
  const quest = spec.quests[c.questIndex]!;
  const last = quest.stages[c.stageIndex]!;
  const own = new Set(c.options.flatMap((o) => o.flags));
  const keep = (acts: Action[]) => acts.filter((a) => a.do !== "win");
  last.then = keep(last.then);
  quest.rewards = keep(quest.rewards);
  for (const r of spec.rules) {
    const onEnd = (r.on === "quest_done" && r.ref === quest.id) || (r.on === "quest_stage" && r.ref === quest.id && r.n === quest.stages.length) || (r.on === "flag_set" && r.ref === flag);
    if (onEnd && !r.if.some((x) => x.test === "flag" && own.has(x.ref))) r.do = keep(r.do);
  }
  spec.rules = spec.rules.filter((r) => r.do.length);
}

function mendOne(spec: GameSpec, c: FinalChoice): GameSpec | null {
  const answers = answersOf(c);
  if (c.kind !== "fate" || answers.length < 2 || answers.some((o) => o.asksMore) || settled(c)) return null;
  const quest = spec.quests[c.questIndex]!;
  if (spec.win.kind !== "quest" || spec.win.ref !== quest.id) return null;
  const s: GameSpec = structuredClone(spec);
  const flag = sharedChoiceFlag(c);
  const node = s.dialogues[c.dialogueIndex]!.nodes[c.nodeIndex]!;
  const taken = new Set([...flagUses(s).sets, ...flagUses(s).reads].map((u) => u.flag));
  const ownFlag = new Map<number, string>();
  const flagsOf = (o: OptionEnd) => node.choices[o.index]!.do.filter((a) => a.do === "set_flag" && a.ref !== flag).map((a) => a.ref);
  for (const o of answers) {
    const own = flagsOf(o).find((f) => answers.every((x) => x === o || !flagsOf(x).includes(f))) ?? freeFlag(`chose_${slug(o.text)}`, taken);
    taken.add(own);
    ownFlag.set(o.index, own);
  }
  for (const o of answers) {
    if (o.result === "lost") continue;
    const opt = node.choices[o.index]!;
    const own = ownFlag.get(o.index)!;
    const others = [...ownFlag.values()].filter((f) => f !== own);
    const flags = opt.do.filter((a) => a.do === "set_flag" && a.ref !== flag && a.ref !== own);
    opt.do = [...others.map((ref) => act({ do: "clear_flag", ref })), ...flags, act({ do: "set_flag", ref: own }), act({ do: "set_flag", ref: flag }), ...opt.do.filter((a) => a.do !== "set_flag")];
  }
  if (flag !== c.flag) {
    const stage = s.quests[c.questIndex]!.stages[c.stageIndex]!;
    stage.objective = { ...stage.objective, ref: flag };
    stage.text = stepPhrase(s, stage.objective);
  }
  const again = finalOf(s, c);
  if (!again) return null;
  if (settled(again)) return s;
  const same = answersOf(again).filter((o) => o.result !== "lost" && answersOf(again).some((x) => x !== o && x.closing === o.closing));
  if (same.length) dropSharedWins(s, again, flag);
  const ids = new Set(s.rules.map((r) => r.id));
  for (const o of same) {
    const own = ownFlag.get(o.index)!;
    const opt = node.choices[o.index]!;
    opt.do = opt.do.filter((a) => a.do !== "win");
    const id = freeFlag(`ending_${own.replace(/^chose_/, "")}`, ids);
    ids.add(id);
    s.rules.push({ id, on: "quest_done", ref: quest.id, n: 0, if: [{ test: "flag", ref: own, op: "is", n: 0 }], do: [act({ do: "win", text: closingLine(o.text) })], once: true });
  }
  const done = finalOf(s, c);
  return done && settled(done) ? s : null;
}

const finalOf = (s: GameSpec, c: FinalChoice): FinalChoice | undefined =>
  finalChoices(s).find((x) => x.quest === c.quest && x.dialogue === c.dialogue && x.node === c.node);

export function endEveryOption(spec: GameSpec, fix: (msg: string) => void = () => {}): void {
  if (spec.open) return;
  const asked = finalChoices(spec);
  if (asked.length !== 1) return;
  const c = asked[0]!;
  const mended = mendOne(spec, c);
  if (!mended) return;
  spec.quests = mended.quests;
  spec.dialogues = mended.dialogues;
  spec.rules = mended.rules;
  fix(`quest ${c.quest}: the final choice in ${c.dialogue} has no wrong answer; every option now ends the game with its own closing line (${answersOf(c).map((o) => `"${o.text}"`).join(", ")})`);
}

export function mendFinalFate(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const s: GameSpec = structuredClone(spec);
  const changes: string[] = [];
  endEveryOption(s, (m) => changes.push(m));
  return changes.length ? { spec: parseSpec(s), changes } : { spec, changes };
}

import type { Cond, GameSpec, Quest } from "@gen/spec";
import { storyOrder } from "@gen/verify";
import { missionGiver } from "./open";
import { stepPhrase } from "./templates";
import { hasNotMet } from "./whole";

type Spec = GameSpec;

export interface Job {
  n: number;
  quest: Quest;
  optional: boolean;
}

export function jobsOf(spec: Spec): Job[] {
  const order = storyOrder(spec);
  const main = order.length ? order.map((i) => spec.quests[i]!) : spec.quests.filter((q) => q.main);
  const rest = spec.quests.filter((q) => !main.includes(q));
  return [...main.map((quest) => ({ quest, optional: false })), ...rest.map((quest) => ({ quest, optional: true }))].map((j, i) => ({ ...j, n: i + 1 }));
}

const stepId = (job: Job, stage: number) => `${job.n}.${stage + 1}`;

const chosen = (spec: Spec, flag: string): string => {
  for (const d of spec.dialogues) for (const n of d.nodes) for (const c of n.choices) if (c.do.some((a) => a.do === "set_flag" && a.ref === flag)) return c.text;
  return "";
};

const setBy = (spec: Spec, jobs: readonly Job[], flag: string): string => {
  const sets = (list: readonly { do: string; ref: string }[]) => list.some((a) => a.do === "set_flag" && a.ref === flag);
  const talk = spec.dialogues.find((d) => d.nodes.some((n) => sets(n.do)));
  if (talk) return `the first talk with ${spec.npcs.find((n) => n.dialogue === talk.id)?.name ?? "them"}`;
  const rule = spec.rules.find((r) => sets(r.do));
  const foe = rule?.on === "boss_defeated" ? spec.bosses.find((b) => b.id === rule.ref) : undefined;
  if (foe) return `the fight with ${foe.name}`;
  for (const j of jobs) {
    const stage = j.quest.stages.findIndex((s) => sets(s.then) || (s.objective.type === "choice" && s.objective.ref === flag));
    if (stage >= 0) return `step ${stepId(j, stage)}`;
    if (sets(j.quest.rewards)) return `job ${j.n}`;
  }
  return "";
};

function conditionText(spec: Spec, jobs: readonly Job[], c: Cond): string {
  if (c.test === "quest") {
    const j = jobs.find((x) => x.quest.id === c.ref);
    const job = j ? `job ${j.n} ("${j.quest.title}")` : c.ref;
    return c.op === "done" ? `${job} is done` : c.op === "active" ? `the player is doing ${job}` : `${job} has not started`;
  }
  if (c.test === "flag") {
    const choice = chosen(spec, c.ref);
    if (choice) return c.op === "not" ? `the player has not chosen "${choice}"` : `the player chose "${choice}"`;
    if (hasNotMet([{ ...c, op: "not" }])) return c.op === "not" ? "they have never met" : "they have met before";
    const by = setBy(spec, jobs, c.ref);
    return by ? `${by} ${c.op === "not" ? "has not happened yet" : "is over"}` : `${c.ref.replace(/_/g, " ")} is ${c.op === "not" ? "not true" : "true"}`;
  }
  return [c.test, c.ref, c.op, c.n || ""].filter((x) => x !== "").join(" ").replace(/_/g, " ");
}

export const conditionsText = (spec: Spec, list: readonly Cond[], jobs = jobsOf(spec)): string => list.map((c) => conditionText(spec, jobs, c)).join(" and ");

export function timeline(spec: Spec): string {
  return jobsOf(spec).map((j) => {
    const giver = missionGiver(spec, j.quest)?.name;
    const steps = j.quest.stages.map((s, i) => `${stepId(j, i)} ${stepPhrase(spec, s.objective)}`).join("; ");
    return `${j.n}. "${j.quest.title}"${giver ? `, asked by ${giver}` : ""}${j.optional ? ", optional" : ""}: ${steps}.`;
  }).join("\n");
}

const CARRIED: ReadonlySet<string> = new Set(["escort"]);

export function freedIn(spec: Spec, npc: string): string {
  for (const j of jobsOf(spec)) {
    const stage = j.quest.stages.findIndex((s) => CARRIED.has(s.objective.type) && s.objective.ref === npc);
    if (stage >= 0) return stepId(j, stage);
  }
  return "";
}

const dialogueAt = (spec: Spec, path: string) => {
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]/.exec(path);
  const d = m ? spec.dialogues[Number(m[1])] : undefined;
  return d && { d, node: d.nodes[Number(m![2])]! };
};

export function isFirstMeeting(spec: Spec, path: string): boolean {
  const at = dialogueAt(spec, path);
  if (!at || !/\.nodes\[\d+\]\.text$/.test(path)) return false;
  const start = at.d.starts.find((s) => s.node === at.node.id);
  return !!start && (hasNotMet(start.if) || (!start.if.length && !at.d.starts.some((s) => hasNotMet(s.if))));
}

export const opensTalk = (spec: Spec, path: string): boolean => {
  const at = dialogueAt(spec, path);
  return !!at && at.d.starts.some((s) => s.node === at.node.id);
};

const ANY_TIME = "heard at any time, so it says nothing about what has just happened";

function stepWith(spec: Spec, jobs: readonly Job[], npc: string): string {
  for (const j of jobs) {
    const stage = j.quest.stages.findIndex((s) => s.objective.to === npc || (s.objective.type === "talk" && s.objective.ref === npc));
    if (stage >= 0) return `${stepId(j, stage)} ${stepPhrase(spec, j.quest.stages[stage]!.objective)}`;
  }
  return "";
}

function talkMoment(spec: Spec, path: string): string {
  const { d, node } = dialogueAt(spec, path)!;
  const jobs = jobsOf(spec);
  const start = d.starts.find((s) => s.node === node.id);
  if (/\.choices\[/.test(path)) return `the player answers "${node.text}"`;
  const answered = d.nodes.flatMap((n) => n.choices.filter((c) => c.next === node.id).map((c) => c.text))[0];
  const before = d.nodes.filter((n) => n.next === node.id).map((n) => n.text)[0];
  const said: string[] = [];
  if (answered) said.push(`the player has just answered "${answered}"`);
  else if (before) said.push(`straight after "${before}"`);
  if (start && isFirstMeeting(spec, path)) {
    const id = spec.npcs.find((n) => n.dialogue === d.id)?.id ?? "";
    const first = jobs.find((j) => missionGiver(spec, j.quest)?.id === id);
    const visit = id && !spec.open ? stepWith(spec, jobs, id) : "";
    const freed = freedIn(spec, id);
    said.push("first meeting", first ? `before job ${first.n}` : visit ? `at step ${visit}` : freed ? `may be heard before or after ${freed}, so it fits both` : ANY_TIME);
  } else if (start) said.push(start.if.length ? conditionsText(spec, start.if, jobs) : `a later visit, ${ANY_TIME}`);
  return said.join("; ");
}

const after = (spec: Spec, jobs: readonly Job[], quest: Quest, stage: number): string => {
  const j = jobs.find((x) => x.quest === quest)!;
  const next = quest.stages[stage + 1];
  const following = jobs.find((x) => x.n === j.n + 1 && !x.optional);
  const then = next ? `next is ${stepId(j, stage + 1)} ${stepPhrase(spec, next.objective)}` : following ? `next is job ${following.n}` : "the end of the game follows";
  return `${stage < 0 ? `the player has just taken job ${j.n}` : `the player has just done ${stepId(j, stage)} ${stepPhrase(spec, quest.stages[stage]!.objective)}`}; ${then}`;
};

function ruleMoment(spec: Spec, i: number): string {
  const r = spec.rules[i]!;
  const jobs = jobsOf(spec);
  const j = jobs.find((x) => x.quest.id === r.ref);
  const base = (() => {
    switch (r.on) {
      case "boss_phase": {
        const b = spec.bosses.find((x) => x.id === r.ref);
        const attacks = [...new Set((b?.phases[r.n - 1]?.attacks ?? []).map((a) => a.pattern.replace(/_/g, " ")))];
        return `${b?.name ?? r.ref} starts phase ${r.n}${attacks.length ? ` (${attacks.join(", ")})` : ""}; say what the player does about it`;
      }
      case "quest_stage": return j ? after(spec, jobs, j.quest, Math.min(j.quest.stages.length, r.n) - 1) : "";
      case "quest_done": return j ? after(spec, jobs, j.quest, j.quest.stages.length - 1) : "";
      case "quest_started": return j ? after(spec, jobs, j.quest, -1) : "";
      case "enter_region": return `the player walks into ${spec.regions.find((x) => x.id === r.ref)?.name ?? "a new place"}`;
      case "flag_set": return conditionsText(spec, [{ test: "flag", ref: r.ref, op: "is", n: 0 }], jobs);
      case "act_began": return `act ${r.n} begins`;
      default: return `when ${r.on.replace(/_/g, " ")} ${r.ref.replace(/_/g, " ")}${r.n ? ` ${r.n}` : ""}`.trim();
    }
  })();
  return [base, r.if.length ? conditionsText(spec, r.if, jobs) : ""].filter(Boolean).join("; ");
}

export function momentOf(spec: Spec, path: string): string {
  if (dialogueAt(spec, path)) return talkMoment(spec, path);
  let m = /^quests\[(\d+)\]\.(?:stages\[(\d+)\]\.(begin|then)|(rewards))/.exec(path);
  if (m) {
    const quest = spec.quests[Number(m[1])]!;
    return after(spec, jobsOf(spec), quest, m[4] ? quest.stages.length - 1 : Number(m[2]) - (m[3] === "begin" ? 1 : 0));
  }
  m = /^rules\[(\d+)\]/.exec(path);
  if (m) return ruleMoment(spec, Number(m[1]));
  m = /^npcs\[(\d+)\]\.barks\[(\d+)\]/.exec(path);
  if (m) {
    const when = conditionsText(spec, spec.npcs[Number(m[1])]?.barks?.[Number(m[2])]?.if ?? []);
    return when || ANY_TIME;
  }
  m = /^bosses\[(\d+)\]\.(intro|defeat|phases)/.exec(path);
  if (m) {
    const id = spec.bosses[Number(m[1])]!.id;
    const job = jobsOf(spec).find((j) => j.quest.stages.some((s) => s.objective.ref === id));
    const when = m[2] === "intro" ? "face to face, before the first blow" : m[2] === "defeat" ? "just beaten" : "in the middle of the fight";
    return `${when}${job ? `, in job ${job.n}` : ""}`;
  }
  m = /^open\.story\.endings\[(\d+)\]/.exec(path);
  if (m) {
    const e = spec.open!.story!.endings[Number(m[1])]!;
    return `the game is won${e.if.length ? `; ${conditionsText(spec, e.if)}` : ", in every other case"}`;
  }
  return "";
}

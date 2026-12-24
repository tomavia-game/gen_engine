import { placeInSentence, wholeSentences, type Cond, type GameSpec, type Quest } from "@gen/spec";
import { forEachActionList, storyOrder } from "@gen/verify";
import { finalBoss } from "../stages/fixes";
import { missionGiver } from "./open";
import { stepPhrase, the } from "./templates";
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

const placeName = (spec: Spec, id: string): string => spec.regions.flatMap((r) => [{ id: r.id, name: r.name }, ...r.landmarks]).find((p) => p.id === id)?.name ?? "";

function stepDetail(spec: Spec, stage: Quest["stages"][number]): string {
  if (!wholeSentences(spec.meta.text)) return "";
  const out = (stage.begin ?? []).flatMap((a) => {
    const place = placeName(spec, a.at);
    const where = place ? ` at ${the(place)}` : "";
    if (a.do === "give_vehicle") return [`in the ${spec.vehicles?.find((v) => v.id === a.ref)?.name ?? "vehicle"} the player is given for it${where}`];
    if (!["spawn_vehicle", "spawn_enemy", "spawn_item"].includes(a.do) || !where) return [];
    const thing = [...(spec.vehicles ?? []), ...spec.enemies, ...spec.items].find((x) => x.id === a.ref)?.name;
    return thing ? [`${thing}${where}`] : [];
  });
  return out.length ? ` (${out.join("; ")})` : "";
}

export function standsAt(spec: Spec, path: string): string {
  const m = /^(dialogues|npcs)\[(\d+)\]/.exec(path);
  if (!m) return "";
  const npc = m[1] === "npcs" ? spec.npcs[Number(m[2])] : spec.npcs.find((n) => n.dialogue === spec.dialogues[Number(m[2])]?.id);
  if (!npc) return "";
  const region = placeName(spec, npc.region);
  const spot = placeName(spec, npc.at ?? "");
  const moves = freedIn(spec, npc.id);
  return `${npc.name} and the player are both at ${spot ? `${the(spot)} in ` : ""}${placeInSentence(region)}${moves ? `, until step ${moves}` : ""}`;
}

export function timeline(spec: Spec): string {
  return jobsOf(spec).map((j) => {
    const giver = missionGiver(spec, j.quest)?.name;
    const steps = j.quest.stages.map((s, i) => `${stepId(j, i)} ${stepPhrase(spec, s.objective)}${stepDetail(spec, s)}`).join("; ");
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

const ANY_TIME = "heard at any time, even before the first job, so nothing on the list has to have happened yet and the line speaks of none of it as done";

function stepWith(spec: Spec, jobs: readonly Job[], npc: string): string {
  for (const j of jobs) {
    const stage = j.quest.stages.findIndex((s) => s.objective.to === npc || (s.objective.type === "talk" && s.objective.ref === npc));
    if (stage >= 0) return `${stepId(j, stage)} ${stepPhrase(spec, j.quest.stages[stage]!.objective)}`;
  }
  return "";
}

function stillAhead(spec: Spec, jobs: readonly Job[], list: readonly Cond[]): string {
  const main = jobs.filter((j) => !j.optional).flatMap((j) => j.quest.stages.map((s, stage) => ({ j, stage, s })));
  const last = Math.max(-1, ...list.map((c) => {
    if (c.op === "not") return -1;
    if (c.test === "quest") return c.op === "done" ? main.findLastIndex((x) => x.j.quest.id === c.ref) : -1;
    if (c.test !== "flag") return -1;
    const foe = spec.rules.find((r) => r.on === "boss_defeated" && r.do.some((a) => a.do === "set_flag" && a.ref === c.ref))?.ref;
    const met = spec.npcs.find((n) => spec.dialogues.find((d) => d.nodes.some((x) => x.do.some((a) => a.do === "set_flag" && a.ref === c.ref)))?.id === n.dialogue)?.id;
    if (met) return main.findIndex((x) => x.s.objective.to === met || (x.s.objective.type === "talk" && x.s.objective.ref === met));
    return main.findLastIndex((x) => foe ? x.s.objective.type === "defeat" && x.s.objective.ref === foe : x.s.then.some((a) => a.do === "set_flag" && a.ref === c.ref));
  }));
  const next = last < 0 ? undefined : main[last + 1];
  return next ? `can be heard before ${stepId(next.j, next.stage)} ${stepPhrase(spec, next.s.objective)}, so that has not happened yet` : "";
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
    said.push("first meeting", first ? `before job ${first.n}: that job and everything after it are still ahead` : visit ? `at step ${visit}` : freed ? `may be heard before or after ${freed}, so it fits both` : ANY_TIME);
  } else if (start) said.push(start.if.length ? [conditionsText(spec, start.if, jobs), stillAhead(spec, jobs, start.if)].filter(Boolean).join("; ") : `a later visit, ${ANY_TIME}`);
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

const nobodyWon = (spec: Spec): string => {
  const boss = spec.bosses.find((b) => b.id === finalBoss(spec));
  return `the player has LOST: ${spec.player.name} fell${boss ? `, ${boss.name} is not beaten` : ""}, and nothing the goal promises has come true`;
};
const WON = "the player has WON: every job on the list that is not optional is done";

function endsGame(spec: Spec, path: string): string {
  if (path === "win.text") return WON;
  if (path === "lose.text") return nobodyWon(spec);
  let how = "";
  forEachActionList(spec, (list, at) => (list as { do: string }[]).forEach((a, i) => { if (`${at}[${i}].text` === path) how = a.do; }));
  return how === "win" ? WON : how === "lose" ? nobodyWon(spec) : "";
}

export function momentOf(spec: Spec, path: string): string {
  const end = endsGame(spec, path);
  if (end) return end;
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
    const list = spec.npcs[Number(m[1])]?.barks?.[Number(m[2])]?.if ?? [];
    const jobs = jobsOf(spec);
    return list.length ? [conditionsText(spec, list, jobs), stillAhead(spec, jobs, list)].filter(Boolean).join("; ") : ANY_TIME;
  }
  m = /^bosses\[(\d+)\]\.(intro|defeat|phases)/.exec(path);
  if (m) {
    const id = spec.bosses[Number(m[1])]!.id;
    const job = jobsOf(spec).find((j) => j.quest.stages.some((s) => s.objective.ref === id));
    const when = m[2] === "intro" ? "face to face, before the first blow" : m[2] === "defeat" ? "just beaten" : "in the middle of the fight";
    const at = job ? job.quest.stages.findIndex((s) => s.objective.ref === id) : -1;
    return `${when}${job ? `, at step ${stepId(job, at)}, with everything before it done` : ""}; said to ${spec.player.name}, so "you" is ${spec.player.name} and nobody else, and what the opponent did is "I"`;
  }
  m = /^open\.story\.endings\[(\d+)\]/.exec(path);
  if (m) {
    const e = spec.open!.story!.endings[Number(m[1])]!;
    return `the game is won${e.if.length ? `; ${conditionsText(spec, e.if)}` : ", in every other case"}`;
  }
  return "";
}

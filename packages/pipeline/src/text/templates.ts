import { bossInSentence, bossIsPerson, firstSentence, inPlace, placeInSentence, shapeStages, splitSentences, wholeSentences, writtenTextStyle, type GameSpec } from "@gen/spec";
import { itemRead } from "@gen/verify/uses";
import { collectRegions, factLines, itemOpensOrCounts, CROSSING, DODGE_CONTEXT, PLAIN_LIMITS, TIC, bannerSentences, maskNames, namedEntities, doubleToasts, foeDirections, foeKind, GOAL_VERB, xpPromiseSentences, XP_PROMISE, accusingSentences, runPromiseSentences, draftPromiseSentences, draftTruth, isFiller, isFoe, selfNamedSentences, sentencesNamingUnknownPlaces, keptTextIssues, recipientOf, stageLineFits, startsWithVerb, stepsGivenBy, targetOf, type PlainIssue, type QuestStep, several, wrongCounts } from "@gen/verify";
import { clip } from "../util/text";
import { restoreFacts } from "./facts";
import { readingLines, restoreReadings } from "./readings";
import { closeCards } from "./cards";
import { getText, limits, setText } from "./keys";
import { RUN_TRUTH } from "./loops";
import { openStepName, openStepPhrase } from "./open";
import { cutToStyle } from "./cut";
import { engineItemText, nodeAt, plainTalk, settleWhole } from "./whole";

type Spec = GameSpec;
type Objective = Spec["quests"][number]["stages"][number]["objective"];

const isLandmarkName = (spec: Spec, name: string) => spec.regions.some((r) => r.landmarks.some((l) => l.name === name));
const mid = (name: string) => name.replace(/^The\s/, "the ");
const at = (spec: Spec, place: string, self = "") =>
  !place || place.toLowerCase().replace(/^the /, "") === self.toLowerCase().replace(/^the /, "") ? "" : isLandmarkName(spec, place) ? ` at ${the(place)}` : ` ${inPlace(place)}`;
const startsWithArticle = (s: string) => /^(the|a|an)\s/i.test(s) || /'s\b/.test(s) || /^\d/.test(s);
export const the = (name: string) => (startsWithArticle(name) ? mid(name) : `the ${name}`);
const many = (n: number, name: string, spec?: Spec) => `${n} ${several(name, spec ? thingNames(spec) : [])}`;
const thingNames = (spec: Spec) => [...spec.items.map((i) => i.name), ...spec.enemies.map((e) => e.name), ...spec.objects.map((o) => o.name ?? "")];
export const bossSay = (spec: Spec, b: { id: string; name: string }) => bossInSentence(b.name, { person: bossIsPerson(b, spec.npcs) });
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface PhraseForm {
  place?: boolean;
  recipient?: boolean;
}

export const LONG_FORM: PhraseForm = {};

export function formOf(spec: Spec): PhraseForm {
  const style = writtenTextStyle(spec);
  return style ? { place: false, recipient: style.density !== "bare" } : LONG_FORM;
}

function shortStep(spec: Spec, o: Objective, form: PhraseForm): string {
  const t = targetOf(spec, o);
  const n = Math.max(1, o.n || 1);
  const thing = () => (n > 1 ? many(n, t.name, spec) : the(t.name));
  switch (o.type) {
    case "talk": return t.name ? `Talk to ${mid(t.name)}` : stepPhrase(spec, o);
    case "reach": return t.name ? `Reach ${t.kind === "landmark" ? the(t.name) : placeInSentence(t.name)}` : stepPhrase(spec, o);
    case "collect": return t.name ? `Find ${thing()}` : stepPhrase(spec, o);
    case "deliver": {
      const r = recipientOf(spec, o);
      return t.name ? `Bring ${thing()}${r.name && form.recipient !== false ? ` to ${mid(r.name)}` : ""}` : stepPhrase(spec, o);
    }
    case "defeat": return t.kind === "boss" ? `Defeat ${bossSay(spec, { id: t.id, name: t.name })}` : t.name ? `Defeat ${thing()}` : stepPhrase(spec, o);
    case "activate": return t.name ? `Use ${the(t.name)}` : stepPhrase(spec, o);
    case "defend": return t.name ? `Defend ${the(t.name)}` : stepPhrase(spec, o);
    case "clear": return t.name ? `Clear ${placeInSentence(t.name)}` : stepPhrase(spec, o);
    case "choice": {
      const who = chooserOf(spec, o.ref);
      return who ? `Talk to ${mid(who.name)} and choose` : stepPhrase(spec, o);
    }
    case "survive": return stepPhrase(spec, o);
    default: return openStepName(spec, o) || stepPhrase(spec, o);
  }
}

export const stepText = (spec: Spec, o: Objective): string => shapeLine(spec, o) || stepPhrase(spec, o, formOf(spec));

const either = (spec: Spec, whole: string, old: string) => (wholeSentences(spec.meta.text) ? whole : old);

export const shapeLine = (spec: Spec, o: Objective): string => shapeStages(spec).find((s) => s.objective.type === o.type && s.objective.ref === o.ref)?.text ?? "";

const ownLine = (spec: Spec, o: Objective): string => spec.quests.flatMap((q) => (q.main ? q.stages : [])).find((s) => s.objective.type === o.type && s.objective.ref === o.ref)?.text.trim() ?? "";

export function stepPhrase(spec: Spec, o: Objective, form: PhraseForm = LONG_FORM): string {
  const shaped = shapeLine(spec, o);
  if (shaped) return (form.place !== false && ownLine(spec, o)) || shaped;
  if (form.place === false) return shortStep(spec, o, form);
  const t = targetOf(spec, o);
  const n = Math.max(1, o.n || 1);
  switch (o.type) {
    case "talk": return t.name ? `Talk to ${mid(t.name)}${at(spec, t.place, t.name)}` : either(spec, "Talk to somebody here", "Talk to the townsfolk");
    case "reach": return t.name ? (t.kind === "landmark" ? `Reach ${the(t.name)}${at(spec, t.place, t.name)}` : `Reach ${placeInSentence(t.name)}`) : "Reach the exit";
    case "collect": {
      const spread = t.name ? collectRegions(spec, o.ref, n) : null;
      if (spread?.length === 2) return `Find ${many(n, t.name, spec)} ${inPlace(spread[0]!.name)} and ${inPlace(spread[1]!.name)}`;
      return t.name ? `Find ${n > 1 ? `${many(n, t.name, spec)}` : the(t.name)}${at(spec, t.place, t.name)}` : "Find the lost items";
    }
    case "deliver": {
      const r = recipientOf(spec, o);
      return t.name ? `Bring ${n > 1 ? `${many(n, t.name, spec)}` : the(t.name)}${r.name ? ` to ${mid(r.name)}` : ""}${at(spec, r.place, r.name || t.name)}` : "Deliver the package";
    }
    case "defeat":
      if (t.kind === "boss") return `Defeat ${bossSay(spec, { id: t.id, name: t.name })}${at(spec, t.place, t.name)}`;
      return t.name ? `Defeat ${n > 1 ? `${many(n, t.name, spec)}` : the(t.name)}${at(spec, t.place, t.name)}` : "Defeat the enemies";
    case "activate": return t.name ? `Use ${the(t.name)}${at(spec, t.place, t.name)}` : "Use the switches";
    case "defend": return t.name ? `Defend ${the(t.name)}${at(spec, t.place, t.name)}` : either(spec, "Hold them off", "Defend your post");
    case "clear": return t.name ? `Clear the enemies ${inPlace(t.name)}` : "Clear the enemies";
    case "survive": return "Survive until the end";
    case "choice": {
      const who = chooserOf(spec, o.ref);
      return who ? `Talk to ${mid(who.name)}${at(spec, who.place, who.name)} and choose` : either(spec, "Make your choice", "Decide what to do");
    }
    default: return openStepPhrase(spec, o) || either(spec, "Keep going", "Press on");
  }
}

const CARRIES = /\b(?:carry|carries|carrying)\b/i;

function saysOtherwise(spec: Spec, s: { text: string; objective: Objective }): boolean {
  const o = s.objective;
  if (o.type === "escort") return CARRIES.test(s.text);
  const name = spec.items.find((i) => i.id === o.ref)?.name ?? "";
  return !!spec.open && o.type === "collect" && !!name && !/\bor\b/i.test(name) && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s? or \\w`, "i").test(s.text);
}

function chooserOf(spec: Spec, flag: string): { name: string; place: string } | null {
  const d = spec.dialogues.find((x) => x.nodes.some((n) => n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === flag))));
  const npc = d && spec.npcs.find((n) => n.dialogue === d.id);
  if (!npc) return null;
  return { name: npc.name, place: spec.regions.find((r) => r.id === npc.region)?.name ?? "" };
}

const goalVerb = (spec: Spec, b: Spec["bosses"][number]) => GOAL_VERB[foeKind({ name: b.name, title: b.title, looks: b.look.tags })];

function shortGoal(spec: Spec): string {
  const w = spec.win;
  const boss = w.kind === "boss" ? spec.bosses.find((x) => x.id === w.ref) : undefined;
  if (boss) return wholeSentences(spec.meta.text) ? `${goalVerb(spec, boss)} ${bossSay(spec, boss)}.` : `Defeat ${bossSay(spec, boss)}.`;
  if (w.kind === "survive") return "Survive until the end.";
  const task = goalStage(spec);
  const foe = wholeSentences(spec.meta.text) && task?.objective.type === "defeat" ? spec.bosses.find((b) => b.id === task.objective.ref) : undefined;
  if (foe) return `${goalVerb(spec, foe)} ${bossSay(spec, foe)}.`;
  return `${task ? stepPhrase(spec, task.objective, { place: false }) : `Reach ${the(spec.regions[spec.regions.length - 1]?.name ?? "the end")}`}.`;
}

function goalStage(spec: Spec): Spec["quests"][number]["stages"][number] | undefined {
  const w = spec.win;
  const q = (w.kind === "quest" ? spec.quests.find((x) => x.id === w.ref) : undefined) ?? spec.quests.find((x) => x.main);
  const back = [...(q?.stages ?? [])].reverse();
  const boss = back.find((s) => s.objective.type === "defeat" && spec.bosses.some((b) => b.id === s.objective.ref));
  return boss ?? (back[0]?.objective.type === "choice" ? back.find((s) => !["talk", "reach", "choice"].includes(s.objective.type)) : undefined) ?? back[0];
}

export function goalTemplate(spec: Spec, form: PhraseForm = formOf(spec)): string {
  if (form.place === false) return shortGoal(spec);
  const w = spec.win;
  if (w.kind === "boss") {
    const b = spec.bosses.find((x) => x.id === w.ref);
    const r = spec.regions.find((x) => x.boss === w.ref);
    if (b) return `Defeat ${bossSay(spec, b)}${at(spec, r?.name ?? "")}.`;
  }
  if (w.kind === "survive") {
    const last = spec.regions[spec.regions.length - 1];
    return `Survive${last ? ` ${inPlace(last.name)}` : ""} until the end.`;
  }
  const q = (w.kind === "quest" ? spec.quests.find((x) => x.id === w.ref) : undefined) ?? spec.quests.find((x) => x.main);
  if (!q || !q.stages.length) return `Reach ${the(spec.regions[spec.regions.length - 1]?.name ?? "the end")}.`;
  const last = q.stages[q.stages.length - 1]!;
  const boss = [...q.stages].reverse().find((s) => s.objective.type === "defeat" && spec.bosses.some((b) => b.id === s.objective.ref));
  const task = boss ?? (last.objective.type === "choice" ? [...q.stages].reverse().find((s) => !["talk", "reach", "choice"].includes(s.objective.type)) : undefined) ?? last;
  const parts = [stepPhrase(spec, task.objective)];
  if (task !== last) parts.push(lowerFirst(stepPhrase(spec, last.objective)));
  return clip(`${parts.join(", then ")}.`, PLAIN_LIMITS.goal);
}

export function questTitleTemplate(spec: Spec, qi: number): string {
  const q = spec.quests[qi]!;
  const strong = [...q.stages].reverse().find((s) => !["talk", "reach", "choice"].includes(s.objective.type)) ?? q.stages[q.stages.length - 1];
  const phrase = strong ? stepText(spec, strong.objective) : "Finish the job";
  const spans = namedEntities(spec).filter((e) => e.kind !== "quest").map((e) => e.name).filter((n) => n && phrase.includes(n))
    .flatMap((n) => { const out: [number, number][] = []; for (let i = phrase.indexOf(n); i >= 0; i = phrase.indexOf(n, i + 1)) out.push([i, i + n.length]); return out; });
  const place = [...phrase.matchAll(/ (?:at|in|on) (?=\S)/g)].map((m) => m.index!).find((i) => !spans.some(([a, b]) => i >= a && i < b)) ?? -1;
  return clip(phrase.length > PLAIN_LIMITS.questTitle && place > 0 ? phrase.slice(0, place) : phrase, PLAIN_LIMITS.questTitle);
}

export function stepLine(spec: Spec, st: QuestStep): string {
  const q = spec.quests.find((x) => x.id === st.quest);
  const o = q?.stages[st.stage]?.objective;
  return o ? `${stepText(spec, o)}.` : `${st.text}.`;
}

const KIND_EFFECT: Record<string, string> = {
  heal: "heals you", consumable: "helps you in a pinch", key: "opens a locked gate", weapon: "is a new weapon",
  upgrade: "makes you stronger", collectible: "counts toward your collection", currency: "is money", quest: "is needed for a quest",
};

export function itemEffect(spec: Spec, itemId: string): string {
  const it = spec.items.find((i) => i.id === itemId);
  if (!it) return "";
  const first = firstSentence(it.desc);
  if (first && first.length <= 70 && !isFiller(first)) return lowerFirst(first.replace(/[.!?]+$/, ""));
  if (it.kind === "ability" && it.ref) return `lets you ${it.ref.replace(/_/g, " ")}`;
  if (it.kind === "currency" && !itemRead(spec, it.id)) return KIND_EFFECT.collectible!;
  return KIND_EFFECT[it.kind] ?? "is useful";
}

const SHORT_EFFECT: Record<string, string> = {
  heal: "Heals you.", consumable: "Good for one use.", key: "Opens a locked gate.", weapon: "A new weapon.",
  upgrade: "Makes you stronger.", collectible: "One for the collection.", currency: "Spends like money.", quest: "Somebody needs this.",
};

export function honestItemText(spec: Spec, it: Spec["items"][number]): string {
  if (wholeSentences(spec.meta.text)) return engineItemText(spec, it) ?? "";
  if (writtenTextStyle(spec)) {
    if (it.kind === "ability" && it.ref) return `Lets you ${it.ref.replace(/_/g, " ")}.`;
    return SHORT_EFFECT[it.kind === "currency" && !itemRead(spec, it.id) ? "collectible" : it.kind] ?? "Something to carry.";
  }
  const effect = it.kind === "currency" && !itemRead(spec, it.id) ? KIND_EFFECT.collectible! : it.kind === "ability" && it.ref ? `lets you ${it.ref.replace(/_/g, " ")}` : it.kind === "key" && !itemOpensOrCounts(spec)(it) ? "is something to carry" : KIND_EFFECT[it.kind] ?? "is something to carry";
  const dropped = spec.enemies.some((e) => e.drops.some((d) => d.item === it.id)) || spec.bosses.some((b) => b.drops.some((d) => d.item === it.id));
  return `${upperFirst(`${the(it.name)} ${effect}`)}.${dropped ? " Enemies drop it." : ""}`;
}

export function shopLine(spec: Spec, npcId: string): string {
  const npc = spec.npcs.find((n) => n.id === npcId);
  const sold = (npc?.shop ?? []).map((s) => spec.items.find((i) => i.id === s.item)).filter((x): x is Spec["items"][number] => !!x).slice(0, 3);
  if (!sold.length) return "";
  if (writtenTextStyle(spec)) return "Have a look at what I've got.";
  const names = sold.map((i) => i.name);
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const eff = itemEffect(spec, sold[0]!.id);
  const cur = spec.items.find((i) => i.id === spec.progression.currency);
  return clip(`I sell ${list}.${eff ? ` ${upperFirst(sold[0]!.name)}: ${eff}.` : ""}${cur ? ` Pay in ${cur.name}.` : ""}`, PLAIN_LIMITS.dialogue);
}

export function foeLine(spec: Spec, npcId: string): string {
  const npc = spec.npcs.find((n) => n.id === npcId);
  if (!npc) return "";
  if (writtenTextStyle(spec)) return either(spec, "Leave now, or I'll make you.", "You shouldn't have come here.");
  const boss = spec.bosses.find((b) => bossIsPerson(b, [npc]));
  const lair = boss && spec.regions.find((r) => r.boss === boss.id);
  if (lair) return `I wait ${inPlace(lair.name)}. Come and try.`;
  if (boss) return "Come and find me. I will be ready.";
  const faction = (spec.factions ?? []).find((f) => f.id === npc.faction);
  return faction ? `${upperFirst(placeInSentence(faction.name))} will stop you. Turn back while you can.` : "You are in my way. Turn back while you can.";
}

export function directionLine(spec: Spec, npcId: string): string {
  const npc = spec.npcs.find((n) => n.id === npcId);
  if (npc && isFoe(spec, npc.id)) return foeLine(spec, npc.id);
  const i = spec.regions.findIndex((r) => r.id === npc?.region);
  const here = spec.regions[i];
  const next = spec.regions[i + 1];
  if (!here) return "";
  if (writtenTextStyle(spec)) {
    const lair = !next && spec.bosses.find((b) => b.id === here.boss);
    return lair ? `${upperFirst(bossSay(spec, lair))} is here.` : next ? wholeSentences(spec.meta.text) ? `You can get to ${placeInSentence(next.name)} from here.` : `${upperFirst(placeInSentence(next.name))} is past here.` : `This is ${placeInSentence(here.name)}.`;
  }
  if (!next) {
    const boss = spec.bosses.find((b) => b.id === here.boss);
    return boss ? `${upperFirst(bossSay(spec, boss))} waits here ${inPlace(here.name)}. Be ready.` : `You have come a long way. ${upperFirst(placeInSentence(here.name))} is the last stop.`;
  }
  const c = here.connections.find((x) => x.to === next.id);
  const g = c?.gate;
  const need = g?.kind === "key" || g?.kind === "items" ? spec.items.find((it) => it.id === g.ref)?.name : g?.kind === "boss" ? spec.bosses.find((b) => b.id === g.ref)?.name : "";
  return clip(`Head on to ${placeInSentence(next.name)} next.${need ? ` ${g?.kind === "boss" ? `Defeat ${need}` : `You need ${the(need)}`} to get through.` : ""}`, PLAIN_LIMITS.dialogue);
}

export function noJump(text: string, spec?: Spec): string {
  return splitSentences(text).map((sentence) => {
    const masked = spec ? maskNames(spec, sentence) : sentence;
    if (!DODGE_CONTEXT.test(masked) || CROSSING.test(masked)) return sentence;
    return sentence.replace(/\b([Jj])ump(s|ed|ing)?\b/g, (m: string, j: string, end = "", at: number) =>
      masked.slice(at, at + m.length) !== m ? m : `${j === "J" ? "D" : "d"}odg${end === "s" ? "es" : end === "ed" ? "ed" : end === "ing" ? "ing" : "e"}`);
  }).join(" ");
}

export function cleanTics(text: string): string {
  return text
    .replace(/\b([A-Za-z])-(?=\1)/gi, "")
    .replace(/\s*(\.\.\.|…)+\s*/g, ". ")
    .replace(/^\.\s*/, "")
    .replace(/([.!?])\s*\.\s*/g, "$1 ")
    .replace(/\.\s+([a-z])/g, (_m, c: string) => `. ${c.toUpperCase()}`)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^([a-z])/, (c) => c.toUpperCase());
}

export function trimToSentences(text: string, max: number): string {
  if (text.length <= max) return text;
  const sentences = splitSentences(text);
  let out = "";
  for (const s of sentences) {
    if ((out ? `${out} ${s}` : s).length > max) break;
    out = out ? `${out} ${s}` : s;
  }
  return out || clip(text, max);
}

function instructionNode(spec: Spec, di: number, st?: QuestStep): number {
  const d = spec.dialogues[di]!;
  if (st) {
    const i = d.nodes.findIndex((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "start_quest" && a.ref === st.quest));
    if (i >= 0) return d.nodes[i]!.who === "player" ? Math.max(0, i - 1) : i;
  }
  const entry = d.starts.find((s) => !s.if.some((c) => (c.test === "quest" && c.op === "done") || (c.test === "flag" && c.op === "is"))) ?? d.starts[d.starts.length - 1];
  const i = d.nodes.findIndex((n) => n.id === entry?.node);
  const from = i >= 0 ? i : 0;
  const spoken = d.nodes.findIndex((n, k) => k >= from && n.who !== "player");
  return spoken >= 0 ? spoken : from;
}

const gist = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
function sameAsk(sentence: string, instruction: string): boolean {
  const ask = gist(instruction).split(" ");
  const verb = ask[0];
  const thing = ask.slice(1).join(" ").split(/ (?:at|in|on|to|from) /)[0]!;
  const said = gist(sentence);
  return !!verb && !!thing && new RegExp(`\\b${verb} ${thing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(said);
}

function lead(instruction: string, rest: string, max: number): string {
  const kept = rest && !isFiller(rest) ? splitSentences(cleanTics(rest)).filter((x) => !sameAsk(x, instruction)).join(" ") : "";
  const keep = kept;
  const both = keep ? `${instruction} ${keep}` : instruction;
  return both.length <= max ? both : trimToSentences(both, max).length >= instruction.length ? trimToSentences(both, max) : clip(instruction, max);
}

export const SMALL_TALK = /^npcs\[\d+\]\.barks\[\d+\]\.text$|^peds\[\d+\]\.lines\[\d+\]$/;
const STORY_TEXT = /^open\.story\.(acts|endings)\[\d+\]\.(title|intro|text)$/;

function firstOfAct(spec: Spec, act: number): Spec["quests"][number] | undefined {
  return spec.quests.find((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale") && (q.mission.act ?? 1) === act);
}

export function wonLine(spec: Spec): string {
  if (!writtenTextStyle(spec)) return clip(`You did it: ${lowerFirst(goalTemplate(spec).replace(/\.$/, ""))}.`, PLAIN_LIMITS.ending);
  if (spec.win.kind === "survive") return "You lasted until the end.";
  const beaten = spec.bosses.find((b) => b.id === (spec.win.kind === "boss" ? spec.win.ref : goalStage(spec)?.objective.ref));
  return beaten ? `${upperFirst(bossSay(spec, beaten))} is beaten.` : "The job is done.";
}

const lostLine = (spec: Spec) => (writtenTextStyle(spec) ? "You didn't make it." : "You did not make it. Try again.");

function callFiller(spec: Spec, path: string, o: Objective | undefined): string {
  if (o) return `${stepText(spec, o)}.`;
  if (!writtenTextStyle(spec)) return "Good work. Keep going.";
  if (/\.rewards\[/.test(path)) return "That job is done.";
  const caller = spec.npcs.find((n) => n.id === actionAt(spec, path)?.ref);
  return caller ? `This is ${mid(caller.name)} calling.` : "This call is for you.";
}

export function storyTemplate(spec: Spec, path: string): string {
  const m = /^open\.story\.(acts|endings)\[(\d+)\]\.(title|intro|text)$/.exec(path);
  if (!m) return "";
  const k = Number(m[2]);
  if (m[1] === "acts") {
    if (m[3] === "title") return `Act ${k + 1}`;
    if (writtenTextStyle(spec)) return "";
    const q = firstOfAct(spec, k + 1);
    const st = q?.stages[0];
    return st ? `Next: ${lowerFirst(stepPhrase(spec, st.objective))}.` : "";
  }
  if (m[3] === "title") return "The End";
  return wonLine(spec);
}

function actionAt(spec: Spec, textPath: string): { do: string; ref?: string } | undefined {
  const keys = textPath.replace(/\.text$/, "").match(/[^.[\]]+/g) ?? [];
  let cur: unknown = spec;
  for (const k of keys) cur = cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined;
  return cur && typeof cur === "object" && "do" in cur ? (cur as { do: string; ref?: string }) : undefined;
}

export function dropSmallTalk(spec: Spec): string[] {
  const bad = keptTextIssues(spec).filter((i) => SMALL_TALK.test(i.path) && (i.code === "text.filler_line" || i.code === "text.small_talk")).map((i) => i.path);
  const out: string[] = [];
  const idx = (p: string) => (p.match(/\d+/g) ?? []).map(Number);
  for (const p of [...new Set(bad)].sort((a, b) => { const x = idx(a), y = idx(b); return y[0]! - x[0]! || y[1]! - x[1]!; })) {
    const [a, b] = idx(p) as [number, number];
    if (p.startsWith("npcs")) spec.npcs[a]?.barks?.splice(b, 1);
    else spec.peds?.[a]?.lines?.splice(b, 1);
    out.push(`${p}: small talk that gave an instruction or said nothing, left out`);
  }
  return out;
}

function isOwnTemplate(spec: Spec, path: string, text: string): boolean {
  const m = path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/);
  const o = m ? spec.quests[Number(m[1])]?.stages[Number(m[2])]?.objective : undefined;
  return !!o && text === stepPhrase(spec, o);
}

export interface Enforced {
  rewrites: string[];
}

export function enforcePlainText(spec: Spec): Enforced {
  const rewrites: string[] = [];
  const facts = factLines(spec);
  const read = readingLines(spec);
  const written = writtenTextStyle(spec) !== null;
  const max = limits(spec);
  const set = (path: string, text: string, why: string) => {
    const before = getText(spec, path);
    const t = clip(text, max.get(path) ?? 240);
    if (!t || before === t) return;
    if (setText(spec, path, t)) rewrites.push(`${path}: ${why}`);
  };
  const dropsLines = wholeSentences(spec.meta.text);
  const issues: PlainIssue[] = keptTextIssues(spec);
  const owner = (di: number) => spec.npcs.find((n) => n.dialogue === spec.dialogues[di]!.id);

  for (const i of issues) {
    let m: RegExpMatchArray | null;
    if (i.code === "text.goal_missing" || i.code === "text.goal_vague" || (i.code === "text.cut_off" && i.path === "text.goal")) set("text.goal", goalTemplate(spec), "goal from the win condition");
    else if (i.path === "text.goal" && i.code === "text.wordy") set("text.goal", trimToSentences(spec.text.goal, PLAIN_LIMITS.goal), "goal shortened");
    else if ((m = i.path.match(/^quests\[(\d+)\]\.title$/))) {
      set(i.path, i.code === "text.wordy" ? trimToSentences(getText(spec, i.path) ?? "", PLAIN_LIMITS.questTitle) : questTitleTemplate(spec, Number(m[1])), "quest title as an instruction");
    } else if ((m = i.path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/))) {
      const o = spec.quests[Number(m[1])]!.stages[Number(m[2])]!.objective;
      set(i.path, stepText(spec, o), "stage line from its objective");
    } else if (i.code === "text.region_intro" && (m = i.path.match(/^regions\[(\d+)\]/))) {
      const r = spec.regions[Number(m[1])]!;
      const line = r.intro.trim();
      set(i.path, `${r.name}: ${line}`.length <= 80 && !isFiller(line) ? `${r.name}: ${line}` : r.name, "banner starts with the region name");
    } else if (i.code === "text.cut_off" && (m = i.path.match(/^regions\[(\d+)\]/))) {
      const whole = splitSentences(getText(spec, i.path) ?? "").slice(0, -1).join(" ");
      set(i.path, whole || spec.regions[Number(m[1])]!.name, "banner ends at its last whole sentence");
    } else if (i.code === "text.quest_giver_vague" && (m = i.path.match(/^dialogues\[(\d+)\]$/))) {
      const di = Number(m[1]);
      for (const st of stepsGivenBy(spec, spec.dialogues[di]!.id)) {
        const ni = instructionNode(spec, di, st);
        const p = `dialogues[${di}].nodes[${ni}].text`;
        set(p, lead(stepLine(spec, st), getText(spec, p) ?? "", PLAIN_LIMITS.dialogue), "quest-giver names the step's target and place");
      }
    } else if (i.code === "text.shop_vague" && (m = i.path.match(/^dialogues\[(\d+)\]$/))) {
      const di = Number(m[1]);
      const o = owner(di);
      const line = o ? shopLine(spec, o.id) : "";
      if (line) {
        const ni = instructionNode(spec, di);
        const p = `dialogues[${di}].nodes[${ni}].text`;
        set(p, lead(line, getText(spec, p) ?? "", PLAIN_LIMITS.dialogue), "shopkeeper names what is sold");
      }
    }
  }

  for (const i of keptTextIssues(spec)) {
    const m = i.path.match(/^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/);
    const cur = getText(spec, i.path) ?? "";
    if (SMALL_TALK.test(i.path) && (i.code === "text.filler_line" || i.code === "text.small_talk")) {
      if (i.code === "text.filler_line" && TIC.test(cur) && !isFiller(cleanTics(cur))) set(i.path, cleanTics(cur), "ellipses and stammers removed");
      continue;
    }
    if (i.code === "text.filler_line" && STORY_TEXT.test(i.path)) {
      const cleaned = cleanTics(cur);
      const next = cleaned && !isFiller(cleaned) && !TIC.test(cleaned) ? cleaned : storyTemplate(spec, i.path);
      if (!next && /\.intro$/.test(i.path)) { if (setText(spec, i.path, "")) rewrites.push(`${i.path}: emptied, nothing plain to say`); }
      else set(i.path, next, "story text written plainly");
      continue;
    }
    if (i.code === "text.filler_line" && /\.text$/.test(i.path) && /(begin|then|rewards|do)\[\d+\]\.text$/.test(i.path)) {
      const cleaned = cleanTics(cur);
      const st = i.path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]/);
      const o = st ? spec.quests[Number(st[1])]?.stages[Number(st[2])]?.objective : undefined;
      set(i.path, cleaned && !isFiller(cleaned) ? cleaned : callFiller(spec, i.path, o), "call written plainly");
      continue;
    }
    if (i.code === "text.filler_line" && /^items\[\d+\]\.desc$/.test(i.path)) {
      set(i.path, cleanTics(cur), "ellipses removed");
      continue;
    }
    if (i.code === "text.filler_line" && m) {
      const di = Number(m[1]);
      const cleaned = TIC.test(cur) ? cleanTics(cur) : cur;
      if (cleaned !== cur && !isFiller(cleaned)) { set(i.path, cleaned, "ellipses and stammers removed"); continue; }
      const o = owner(di);
      const step = stepsGivenBy(spec, spec.dialogues[di]!.id)[0];
      const useful = dropsLines ? plainTalk(spec, nodeAt(spec, i.path)) : step ? stepLine(spec, step) : (o?.shop.length ? shopLine(spec, o.id) : "") || (o ? directionLine(spec, o.id) : "");
      if (useful) set(i.path, useful, "filler line replaced with a useful one");
    } else if (i.code === "text.filler_line" && /^text\.intro\[\d+\]$/.test(i.path)) set(i.path, cleanTics(cur), "ellipses removed");
    else if (i.code === "text.wordy" && !/^text\.goal$|^quests\[\d+\]\.title$/.test(i.path) && !isOwnTemplate(spec, i.path, cur)) {
      const call = /(begin|then|rewards|do)\[\d+\]\.text$/.test(i.path) && /^call$/.test(actionAt(spec, i.path)?.do ?? "");
      const lim = SMALL_TALK.test(i.path) ? PLAIN_LIMITS.bark : /^open\.story\.endings/.test(i.path) ? PLAIN_LIMITS.ending : call ? PLAIN_LIMITS.call
        : /^dialogues/.test(i.path) ? PLAIN_LIMITS.dialogue : /^text\.intro/.test(i.path) ? PLAIN_LIMITS.intro : /stages\[\d+\]\.text$/.test(i.path) ? PLAIN_LIMITS.stage : PLAIN_LIMITS.feedback;
      set(i.path, trimToSentences(cur, lim), "shortened");
    }
  }
  for (const i of keptTextIssues(spec)) {
    const cur = getText(spec, i.path) ?? "";
    if (i.code === "text.no_such_move") set(i.path, noJump(cur, spec), "jump said as dodge (top view has no jump)");
    else if (i.code === "text.sign_repeats_banner") {
      const o = spec.objects[Number(/^objects\[(\d+)\]/.exec(i.path)?.[1])];
      const r = spec.regions.find((x) => x.id === o?.region);
      const said = r ? bannerSentences(cur, r.intro, r.name) : [];
      const rest = splitSentences(cur).filter((x) => !said.includes(x)).join(" ");
      if (rest && !/\b(it|its|them|they|this|these|those|he|she|him|her)\b/i.test(rest)) set(i.path, rest, "sentence the banner already says dropped");
      else if (r) {
        const ri = spec.regions.indexOf(r);
        if (setText(spec, `regions[${ri}].intro`, r.name)) rewrites.push(`regions[${ri}].intro: name only, the sign says the rest`);
      }
    }
  }
  for (const i of keptTextIssues(spec)) {
    if (i.code !== "text.self_named" && i.code !== "text.foe_directions") continue;
    const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/.exec(i.path);
    if (!m) continue;
    const d = spec.dialogues[Number(m[1])]!;
    const node = d.nodes[Number(m[2])]!;
    const speaker = spec.npcs.find((x) => x.id === node.who) ?? owner(Number(m[1]));
    if (!speaker) continue;
    const cur = node.text;
    const bad = new Set([...selfNamedSentences(cur, speaker.name), ...(isFoe(spec, speaker.id) ? foeDirections(cur) : [])]);
    const all = splitSentences(cur);
    const rest = all.filter((x, k) => !bad.has(x) && !(k > 0 && bad.has(all[k - 1]!) && /^be ready\b/i.test(x))).join(" ");
    const threat = isFoe(spec, speaker.id) ? foeLine(spec, speaker.id) : "";
    const next = threat && !rest.includes(threat) ? `${threat}${rest ? ` ${rest}` : ""}` : rest;
    if (next) set(i.path, next, "speaker no longer sends the player to themselves or gives a foe's directions");
  }
  const emptiedIntro: number[] = [];
  for (const i of keptTextIssues(spec)) {
    if (i.code !== "text.unknown_place") continue;
    const cur = getText(spec, i.path) ?? "";
    const gone = new Set(sentencesNamingUnknownPlaces(spec, cur));
    const rest = splitSentences(cur).filter((x) => !gone.has(x)).join(" ");
    let m: RegExpMatchArray | null;
    if (rest) set(i.path, rest, "sentence naming a place the game does not have dropped");
    else if ((m = i.path.match(/^regions\[(\d+)\]\.intro$/))) set(i.path, spec.regions[Number(m[1])]!.name, "banner names a place the game does not have: name only");
    else if ((m = i.path.match(/^text\.intro\[(\d+)\]$/))) emptiedIntro.push(Number(m[1]));
    else if ((m = i.path.match(/^dialogues\[(\d+)\]\.nodes\[\d+\]\.text$/))) {
      const di = Number(m[1]);
      const o = owner(di);
      const step = stepsGivenBy(spec, spec.dialogues[di]!.id)[0];
      const useful = dropsLines ? plainTalk(spec, nodeAt(spec, i.path)) : step ? stepLine(spec, step) : (o?.shop.length ? shopLine(spec, o.id) : "") || (o ? directionLine(spec, o.id) : "");
      if (useful) set(i.path, useful, "line naming a place the game does not have replaced");
    }
  }
  if (emptiedIntro.length) {
    spec.text.intro = spec.text.intro.filter((_, k) => !emptiedIntro.includes(k));
    rewrites.push(`text.intro: ${emptiedIntro.length} lines naming places the game does not have dropped`);
  }
  for (const i of keptTextIssues(spec)) {
    if (i.code !== "text.xp_promise") continue;
    const cur = getText(spec, i.path) ?? "";
    const im = /^items\[(\d+)\]\.desc$/.exec(i.path);
    if (im) {
      const it = spec.items[Number(im[1])];
      if (it) set(i.path, honestItemText(spec, it), "item text says what the item does (no item gives experience)");
      continue;
    }
    const gone = new Set(xpPromiseSentences(spec, cur));
    const lastClause = (x: string) => {
      const k = x.lastIndexOf(", ");
      const head = k > 0 ? x.slice(0, k) : "";
      return head && !XP_PROMISE.test(head) ? `${head}.` : "";
    };
    const rest = splitSentences(cur).map((x) => (gone.has(x) ? lastClause(x) : x)).filter(Boolean).join(" ");
    if (rest) set(i.path, rest, "sentence tying a pickup to levelling up dropped");
  }
  for (const i of keptTextIssues(spec)) {
    if (i.code !== "text.run_promise" && i.code !== "text.draft_promise") continue;
    const cur = getText(spec, i.path) ?? "";
    if (i.code === "text.run_promise") {
      const gone = new Set(runPromiseSentences(cur));
      const rest = splitSentences(cur).filter((x) => !gone.has(x)).join(" ");
      set(i.path, rest || (i.path === "text.goal" ? goalTemplate(spec) : written ? "Fall and the run starts over." : RUN_TRUTH), "no other rooms on a new run: every run is the same world");
    } else {
      const bad = new Set(draftPromiseSentences(spec, cur));
      const next = splitSentences(cur).map((x) => (bad.has(x) ? draftTruth(x) : x)).filter((x) => !draftPromiseSentences(spec, x).length).join(" ");
      if (next) set(i.path, next, "the choice of three comes on a level-up, not after every room");
    }
  }
  for (const i of keptTextIssues(spec)) {
    if (i.code !== "text.ending_act") continue;
    const cur = getText(spec, i.path) ?? "";
    const gone = new Set(accusingSentences(cur));
    const rest = splitSentences(cur).filter((x) => !gone.has(x) && !accusingSentences(x).length).join(" ");
    set(i.path, rest || (i.path === "win.text" ? wonLine(spec) : lostLine(spec)), "the ending no longer speaks of an accusation the game does not hold");
  }
  const doubled = new Set(doubleToasts(spec).map((d) => d.path));
  spec.rules.forEach((r, ri) => {
    const kept = r.do.filter((_, ai) => !doubled.has(`rules[${ri}].do[${ai}].text`));
    if (kept.length === r.do.length) return;
    if (kept.length) {
      r.do = kept;
      rewrites.push(`rules[${ri}]: toast dropped, the stage already says it`);
    } else {
      const st = spec.quests.find((q) => q.id === r.ref)?.stages[r.n - 1];
      if (st) st.then = st.then.filter((a) => a.do !== "toast");
      rewrites.push(`rules[${ri}]: the stage's toast dropped, the rule says it`);
    }
  });
  rewrites.push(...dropSmallTalk(spec));
  spec.quests.forEach((q, qi) => q.stages.forEach((s, si) => {
    if (!stageLineFits(spec, s) || saysOtherwise(spec, s)) set(`quests[${qi}].stages[${si}].text`, stepText(spec, s.objective), "stage line from its objective");
  }));
  restoreFacts(spec, facts);
  restoreReadings(spec, read);
  if (dropsLines) for (const c of wrongCounts(spec)) {
    const m = /^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/.exec(c.path);
    if (m) set(c.path, stepText(spec, spec.quests[Number(m[1])]!.stages[Number(m[2])]!.objective), "the count the step asks for");
  }
  if (written) rewrites.push(...(wholeSentences(spec.meta.text) ? settleWhole(spec) : cutToStyle(spec)));
  if (closeCards(spec)) rewrites.push("quests: cards nobody wrote left empty");
  return { rewrites };
}

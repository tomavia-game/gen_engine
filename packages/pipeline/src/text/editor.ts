import { ENEMY_ARCHETYPES, wholeSentences, wordCount, type GameSpec } from "@gen/spec";
import { castHand, voiceBlock } from "@gen/design";
import { ENEMY_ANSWERS, callsToStep, foeIn, hasPlayerName, mayWarn, nameCounter, plainTextIssues, plainTip, several, textKinds, writtenLimits, type KindedText } from "@gen/verify";
import type { Models } from "../providers/types";
import { stageSkills } from "../prompts/skills";
import { S, type Infer } from "../schema/builder";
import { characterBriefing } from "./briefing";
import { keyForPath } from "./keys";
import { freedIn, isFirstMeeting, momentOf, opensTalk, standsAt, timeline } from "./moment";
import { lawName, unwrittenCards } from "./cards";
import { answersFor } from "./phases";
import { neverShown, saidOnCard } from "./shown";
import { settleVisits, unwrittenTalk } from "./visits";
import { LONG_FORM, goalTemplate, stepPhrase } from "./templates";
import { canLeaveOut } from "./whole";

type Spec = GameSpec;

const SHARED = `- Use only names from the facts, spelled exactly. Never invent a place, person, item, reward or rule the player could look for.
- Never change what the game does: who gives which mission, what a step asks, what an item does, what a choice sets, who won.
- The brackets say when a line is heard: what the player has just done or chosen, and what comes next. The line fits that moment. Nobody offers what they do not have yet, asks for what the player has already decided, knows what they could not have heard, or refuses a thing that then happens. A line that may be heard at any time says nothing about what has just happened.
- One thought a line, in the length given. Most lines are one or two short whole sentences. A fact with ", and" or ", but" and a feeling or a threat behind it is two thoughts: say the better one. "Because" and "so" are rare.
- Nobody names their own feeling. They say what they did, what they want, or they ask after somebody: "Never mind me. Has anybody fed the dog?"
- Every line makes sense to a stranger who hears only that line. The first line to mention a person or a thing says in three or four words who or what it is; no later line explains it again.
- Each person keeps to their own card. Their way of speaking shows in some of their lines and is never forced into all of them: a person who asks questions also answers, and nobody is quaint on purpose.
- The player's name is said three times in the whole game at most: in one first meeting, by the opponent, and in one alarm. Everybody else says "you".
- Most lines state, claim, refuse or accuse; at most one line in four is a question. Nobody recites the step, a price, a button or a place with its district. Nobody talks about their trade, their tools, the weather or a small mishap.
- The opponent has three or four lines in the whole game. Each one is about the one thing that happened between them and the player, or is a plain threat. They never beg, never say what they did for the player, never talk of trust, and never say how they fight.
- A first meeting says who is in trouble and what this person fears or wants, clearly enough that a stranger could repeat it. What they want done goes on the job's card. A line the brackets call heard on every visit is true before, during and after every job, so it never asks for one.
- A job's card, under its title, says in one plain sentence why the job matters to somebody or what the player gains by it. The step under it says what to do.
- A line before a choice names the thing being chosen and asks. The reply fits every answer the brackets name.
- A tip about an enemy is a whole line and nothing else is in it: the enemy, and the habit and the answer the facts give for it, in that person's own manner. Nobody invents a way to beat something. "The bulls only run straight. Stand somewhere else."
- A call brings news: something has just happened to somebody. A return visit says what has changed for that person. Neither tells the player where to go next. Without news, leave it out.
- A stage line stays a verb and its target's exact name. The goal stays one sentence. It names the last opponent, or the one thing that wins, and says who is saved or what is stopped by it. It never lists steps, never says who to talk to and never names a district. The choices of one conversation stay easy to tell apart.
- A title is the name of a job. It is never a sentence about somebody, never a moral and never the player's own choice put as an order.
- A line under a title is wanted only when the title does not say who is in trouble. Otherwise leave it out.
- Words the game itself shows are plain. A hint says what the button does. A toast says what changed. A banner in a boss fight says what to do, verb first. None of them sets a mood.
- An ending is one visible thing that one named person now does. It is not a list of who died and who got what.
- "" leaves a line out. Only lines marked "may go" can be left out. Leave one out whenever it would only fill a gap, repeat a title or say again what somebody has said. Fewer lines are better.
- Never use names of existing games, characters or franchises.`;

export const REWRITER_SYSTEM = `You are a writer brought in to go over all the words of a finished game. The game plays well and nothing about it changes except its text. Most of the old text reads as if a machine wrote it. Use it to learn what each line is for and what it has to be true to. Where the old text is about papers, accounts, errands or tools, write about the person it hurts.

Return every line you are given: a new line, or "" to leave it out. A line marked "may stay" has already passed the checks. When it is something only this person would say, and it is true at that moment, return it word for word; a good old line is better than a new one. Before you write a line, look at the speaker's card and at the moment, and ask what they want from the player right then. Write that, and stop.
${SHARED}

${stageSkills("text_repair")}`;

export const COLD_READ_SYSTEM = `You are an impatient player with this game in front of you for the first time. You skip conversations. You have read a great deal and you stop playing when people in a game talk like a machine. First you get what the player does, in order. Then you get every line of the game with the speaker's name and, in brackets, when it is heard.

Judge each line by itself, then all of them together, and return the ones that fail with the fault:
- false: it does not fit its moment. It contradicts what the player has just done or chosen, the intro, the step that follows or another line; somebody offers a thing they do not have yet, or knows or does not know what they should.
- lost: a stranger who hears only this line does not know what it means or why it is said, or it speaks of "the boy" or "the crate" and no line has said who or what that is. Judge this from the words alone, never from the brackets.
- clerk: it reports, testifies or explains. Its reason is something the listener knows already. It is about papers, accounts, forms, schedules or arrangements.
- joined: a fact and then a feeling, a threat or a second thought behind "and", "but", "so" or "because".
- feeling: the speaker names their own feeling, begs, or speaks of everything they did for the player.
- quaint: whimsy or a manner of speaking forced into a line that did not need it.
- aside: a small everyday detail or errand that changes nothing about the people or the danger.
- twin: its manner, its opening or its shape is the same as another person's line, such as one more polite question. Return the weaker of the two.
- coach: a boss or an enemy says how they fight or how to beat them, or tells a story about themselves. Also a tip about an enemy that shares its line with something else.
- again: another line has already said it, or it only says its title once more, or a call or a return visit only tells the player where to go next.
- mood: a banner, toast, hint or sign that sets a mood and does not say what changed, what the button does or what to do.
- moral: a title that is a sentence or a lesson, or an ending that lists what became of everybody.
- nobody: any person in any game could say it, and nobody in it wants, fears or resents anything.
- long: two or more ideas in one line, or more words than the moment has time for. The first words somebody says to the player may take three short sentences, and those fail as lost when they do not say what this person wants.
Be strict. A plain line that a person would really say to this player at this moment passes, however simple it is. Titles and goals fail only when a stranger would not know who or what they are about, when the verb does not fit its target, such as defeating a horse, or as moral.`;

const FAULTS = {
  false: "It does not fit its moment. Read the brackets again: what the player has just done or chosen, where this person is and what they know. Write what is true then.",
  lost: "A stranger who hears only this line cannot follow it. Say in three or four words who or what it is about, or say something simpler.",
  clerk: "It reports or explains where a person would react. Say what the speaker wants, fears or resents, with no reason attached.",
  joined: "It hangs a second thought on a fact. Say the better one of the two and stop.",
  feeling: "The speaker names a feeling, begs or keeps count of favours. Say what they did, what they want or what they ask.",
  quaint: "The manner of speaking is forced. Say it plainly.",
  aside: "It is a small everyday detail that changes nothing. Write about the danger or about the player.",
  twin: "It sounds like somebody else in this game. Go back to the speaker's card and use their own way of speaking.",
  coach: "From an opponent, write a plain threat in about ten words. From a friend, a tip is the whole line and nothing else is in it.",
  again: "It says again what another line, the title or the tracker has said. Say something new, or leave it out.",
  mood: "It sets a mood. Say in plain words what changed or what to do, verb first in a boss fight, or leave it out.",
  moral: "Name the job in a few words, or, for an ending, say one visible thing that one named person now does.",
  nobody: "Anybody in any game could say it. Say what this one person wants from this player.",
  long: "It holds more than one idea. Keep the one that hurts most, in one short sentence.",
} as const;
type Fault = keyof typeof FAULTS;

export const PEOPLE_SYSTEM = `You are the writer of a finished game, preparing to give its people new lines. The rules of the game, its jobs, people and endings are fixed. First settle the story, so that everybody talks about the same thing.
- breath: the whole story in one sentence of at most thirty words: who did what to whom, and what the player is going to do about it. No list of places or jobs. Harm people understand: taken, hurt, trapped, hunted, robbed, betrayed, thrown out, left behind. Keep the old story's people, places and things. If it turns on papers, accounts, bookings or errands, say what was really done to somebody, and let the thing the player carries matter for what it does to a person. A gentle game stays gentle, and somebody in it still wants something badly.
- events: three to five short statements in order, each something one person did to another. They explain the first job on the list, and they contradict nothing in the facts.
- opponent: the one thing that happened between the main opponent and the player before the game began, as something a person saw, taken from this game's own people, places and jobs. Not a lost friendship, a betrayal or a debt of thanks unless the facts say so.
- told_by: the name of the person who tells the player about it, or reminds them of it, in one of the first two conversations.
Then a card for each person listed:
- who: who they are to the player or to somebody the player knows, in three or four words, such as "the ferryman's daughter".
- wants: what they want or fear, in one short sentence that agrees with the jobs they give. Two people want opposite things.
- feels: what they feel about the player, and why, in one short sentence. No two people the same. It is for you to know: nobody ever says it.
- talks: how much: hardly, normally or too much. At least one of each when there are four people or more.
- way: one way of speaking that nobody else in this game has, chosen from the ways given and fitted to this person. It is a tendency that shows in some lines. Whole sentences, no dialect, no pet words, no whimsy.
- sounds: the line people will remember this person for: said to the player, about the trouble, clear to a stranger, at most fourteen words. No two people open theirs the same way.
Then tips: at most three warnings in the whole game, each from one ally about one enemy, once, chosen from the warnings listed: the enemy, its habit and the answer the list gives, in one or two short sentences in that person's manner, not in the list's wording. Never as a question, and none when the list is empty.
No legends, prophecies or mysterious pasts.`;

const linesSchema = () => S.obj({
  lines: S.arr(S.obj({
    line: S.int("The line's number."),
    text: S.str("The whole line, or \"\" to leave it out."),
  })),
});
type LinesOut = Infer<ReturnType<typeof linesSchema>>;

const peopleSchema = () => S.obj({
  breath: S.str(),
  events: S.arr(S.str()),
  opponent: S.str(),
  told_by: S.str(),
  people: S.arr(S.obj({ name: S.str(), who: S.str(), wants: S.str(), feels: S.str(), talks: S.en(["hardly", "normally", "too much"]), way: S.str(), sounds: S.str() })),
  tips: S.arr(S.obj({ who: S.str(), tip: S.str() })),
});
type PeopleOut = Infer<ReturnType<typeof peopleSchema>>;

const readSchema = () => S.obj({ lines: S.arr(S.obj({ line: S.int("The line's number."), fault: S.en(Object.keys(FAULTS) as Fault[]) })) });
type ReadOut = Infer<ReturnType<typeof readSchema>>;

export interface Row {
  n: number;
  line: KindedText;
  key: string;
  where: string;
}

const NEVER_EDITED = /^(?:regions\[\d+\]\.intro|quests\[\d+\]\.stages\[\d+\]\.text)$/;

const waiting = (spec: Spec): string => {
  const people = spec.npcs.filter((n) => spec.quests.some((q) => q.mission && q.stages.some((s) => s.objective.type === "escort" && s.objective.ref === n.id))).map((n) => n.name);
  return `before the first job, so nothing on the list has happened yet${people.length ? `: ${people.join(" and ")} can still be met and has not been taken anywhere` : ""}`;
};

function cardPlace(spec: Spec, q: Spec["quests"][number]): string {
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver)?.name;
  const steps = q.stages.map((s) => stepPhrase(spec, s.objective)).join("; ");
  const law = q.stages.some((s) => s.objective.type === "steal") && lawName(spec);
  return giver ? `on the job's card when ${giver} offers it, before any of it is done, above the first step: why this job matters or what is at stake, as a plain statement; the job is: ${steps}${law ? `; it does not mention ${law} or the law` : ""}` : `the job: ${steps}`;
}

const handsOver = (spec: Spec, id: string): string => {
  const item = spec.items.find((i) => i.id === id);
  return `hands over the ${item?.name ?? id}${item?.kind === "currency" ? ", which is money" : ""}`;
};

function whereOf(spec: Spec, path: string): string {
  const moment = momentOf(spec, path);
  let m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]/.exec(path);
  if (m) {
    const node = spec.dialogues[Number(m[1])]!.nodes[Number(m[2])]!;
    const gives = node.do.filter((a) => a.do === "give_item" && a.ref).map((a) => handsOver(spec, a.ref));
    return [node.id === TIP_NODE ? "a tip and nothing else" : "", standsAt(spec, path), moment, ...gives].filter(Boolean).join("; ");
  }
  if (path === "meta.tagline" || path === "text.tagline") return `under the title on the gallery card: tells a stranger who they play and what was done to them or theirs, in one plain sentence; ${waiting(spec)}`;
  if (/synopsis$/.test(path)) return `on the title screen straight under "${spec.meta.tagline}", so it says none of that again; it says in a few words who anybody it names is; ${waiting(spec)}`;
  if (/^text\.intro/.test(path)) return `the first words on the screen: the last thing somebody did to somebody before play starts; ${waiting(spec)}`;
  if (/^npcs\[\d+\]\.barks/.test(path)) return [`said in passing`, standsAt(spec, path), moment].filter(Boolean).join("; ");
  m = /^quests\[(\d+)\]/.exec(path);
  if (m) {
    const q = spec.quests[Number(m[1])]!;
    if (moment) return moment;
    return /\.desc$/.test(path) ? cardPlace(spec, q) : `the job: ${q.stages.map((s) => stepPhrase(spec, s.objective)).join("; ")}`;
  }
  m = /^text\.hints\[(\d+)\]/.exec(path);
  if (m) return `what the button for "${spec.text.hints[Number(m[1])]!.about.replace(/_/g, " ")}" does`;
  m = /^items\[(\d+)\]/.exec(path);
  if (m) return `${spec.items[Number(m[1])]!.name}, ${spec.items[Number(m[1])]!.kind}`;
  m = /^upgrades\[(\d+)\]/.exec(path);
  if (m) return `${spec.upgrades[Number(m[1])]!.name}: ${spec.upgrades[Number(m[1])]!.stat.replace(/_/g, " ")}`;
  m = /^objects\[(\d+)\]/.exec(path);
  if (m) return `${spec.objects[Number(m[1])]!.name || "sign"} in ${spec.regions.find((r) => r.id === spec.objects[Number(m![1])]!.region)?.name ?? "the world"}`;
  if (/^(?:bosses|open\.story\.endings)\[/.test(path)) return moment;
  m = /^open\.story\.acts\[(\d+)\]/.exec(path);
  if (m) return `act ${Number(m[1]) + 1}`;
  if (moment) return moment;
  return "";
}

const LABEL: Record<KindedText["kind"], string> = {
  goal: "goal", tagline: "tagline", synopsis: "synopsis", intro: "intro line", questTitle: "title", questDesc: "under the title", stage: "step", dialogue: "says", choice: "choice",
  bark: "says", smallTalk: "says", banner: "banner", toast: "toast", sign: "sign", item: "description", boss: "says", ending: "ending", note: "found note", call: "calls", actTitle: "act title", actIntro: "act news",
};

export function rowsOf(spec: Spec): Row[] {
  const settled = new Set([...neverShown(spec), ...answersFor(spec).map((a) => a.path)]);
  return textKinds(spec).filter((l) => !NEVER_EDITED.test(l.path) && !settled.has(l.path)).map((line, i) => ({ n: i + 1, line, key: keyForPath(spec, line.path), where: whereOf(spec, line.path) }));
}

const LENGTHS = ["one sentence", "one sentence", "one sentence of five to nine words", "two short sentences", "two short sentences", "one sentence of eight to fourteen words"] as const;
const TEN_WORDS = "one sentence of about ten words";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function roomFor(spec: Spec, r: Row): string {
  const limit = writtenLimits(spec)?.byKind[r.line.kind].words ?? 40;
  if (!r.line.spoken || r.line.kind === "choice" || r.line.kind === "note") return `room for ${limit} words`;
  if (r.line.kind === "boss") return TEN_WORDS;
  if (isFirstMeeting(spec, r.line.path)) return `two short sentences, or three, ${limit} words at most`;
  if (opensTalk(spec, r.line.path) || r.line.kind === "bark" || r.line.kind === "smallTalk") return TEN_WORDS;
  return LENGTHS[hash(r.key) % LENGTHS.length]!;
}

function render(spec: Spec, r: Row, problems?: readonly string[], stays = false): string {
  const who = r.line.speaker ? `${r.line.speaker} ` : r.line.spoken ? "Somebody " : "";
  const head = `${r.n}. ${who}${LABEL[r.line.kind]} [${[r.where, roomFor(spec, r), canLeaveOut(spec, r.line) ? "may go" : "", stays ? "may stay" : ""].filter(Boolean).join("; ")}]`;
  return `${head}\n   ${r.line.text.replace(/\s+/g, " ")}${problems?.length ? `\n   wrong: ${problems.join(" ")}` : ""}`;
}

export function gameFacts(spec: Spec, about = ""): string {
  const region = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  const briefing = characterBriefing(spec);
  const whole = wholeSentences(spec.meta.text);
  return [
    `The game: ${spec.meta.title}. The player is ${spec.player.name}.`,
    about,
    `Winning requires: ${goalTemplate(spec, LONG_FORM)}`,
    `Places: ${spec.regions.map((r) => `${r.name}${r.landmarks.length ? ` (${r.landmarks.map((l) => l.name).join(", ")})` : ""}`).join("; ")}.`,
    `People: ${spec.npcs.map((n) => { const step = freedIn(spec, n.id); return `${n.name} (${n.role}, ${region(n.region)}${step ? `; the player can meet them there from the first minute and comes for them in step ${step}, and whatever happens to them happens when that job begins, not before` : ""})`; }).join("; ") || "none"}.`,
    spec.bosses.length ? `Bosses: ${spec.bosses.map((b) => `${b.name}${b.title ? `, ${b.title}` : ""} (looks: ${b.look.tags}; attacks: ${[...new Set(b.phases.flatMap((ph) => ph.attacks.map((a) => a.pattern.replace(/_/g, " "))))].slice(0, 4).join(", ")})`).join("; ")}.` : "",
    `Enemies, and what each does: ${spec.enemies.map((e) => `${e.name}: ${ENEMY_ARCHETYPES[e.archetype].desc}${whole ? ` What works: ${ENEMY_ANSWERS[e.archetype].answer}` : ""}`).join(" ") || "none"}${spec.factions?.length ? ` Groups: ${spec.factions.map((f) => f.name).join(", ")}.` : ""}`,
    `Things: ${spec.items.map((i) => i.name).join(", ") || "none"}.${spec.vehicles?.length ? ` Vehicles: ${spec.vehicles.map((v) => v.name).join(", ")}.` : ""}`,
    `Jobs in order, each step with its number:\n${timeline(spec)}`,
    briefing ? `What the screen already shows for each person (never repeat it, never contradict it):\n${briefing}` : "",
  ].filter(Boolean).join("\n");
}

export interface EditorCall {
  models: Models;
  timeoutMs: number;
  about?: string;
  log?: (line: string) => void;
}

const CHUNK = 70;

export function chunks(rows: readonly Row[], size = CHUNK): Row[][] {
  const groups: Row[][] = [];
  const talk = (r: Row) => /^dialogues\[(\d+)\]/.exec(r.line.path)?.[0] ?? r.key;
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (last && talk(last[0]!) === talk(r)) last.push(r);
    else groups.push([r]);
  }
  const target = Math.ceil(rows.length / Math.max(1, Math.ceil(rows.length / size)));
  const out: Row[][] = [];
  for (const g of groups) {
    const last = out[out.length - 1];
    if (last && last.length + g.length <= target + 4) last.push(...g);
    else out.push([...g]);
  }
  return out;
}

type Problems = ReadonlyMap<string, readonly string[]>;

const KEPT_WORDS = { least: 5, most: 18 } as const;
const passes = (spec: Spec, r: Row, wrong: Problems): boolean =>
  r.line.spoken && r.line.kind !== "choice" && !wrong.has(r.line.path) && wordCount(r.line.text) >= KEPT_WORDS.least && wordCount(r.line.text) <= KEPT_WORDS.most
  && !hasPlayerName(spec, r.line.text) && !r.line.text.includes(r.line.speaker?.split(" ").pop() || "\n") && nameCounter(spec)(r.line.text, r.line.speaker).length < 2 && !callsToStep(spec, [r.line]).length;

async function ask(call: EditorCall, spec: Spec, rows: readonly Row[], o: { label: string; problems?: Problems; people?: string }): Promise<Map<string, string>> {
  const wrong = o.problems ?? problemsOf(spec);
  const user = [
    `# The game's facts\n${gameFacts(spec, call.about)}`,
    o.people ?? "",
    voiceBlock(spec.meta.text!),
    `# The lines\n${rows.map((r) => render(spec, r, o.problems?.get(r.line.path), !o.problems && passes(spec, r, wrong))).join("\n")}`,
    o.problems ? "Each of these lines failed, and what is wrong is named under it. Forget its wording and write a different line, or leave it out where that is allowed. Do not swap one trick for another." : "Go through every line. Return a new one, or \"\" where it may go, or the old one word for word where it may stay.",
  ].filter(Boolean).join("\n\n");
  const out = await call.models.json<LinesOut>({
    role: "mid", label: o.label, system: REWRITER_SYSTEM, user, schema: linesSchema().json, schemaName: "lines", effort: o.problems ? "low" : "medium", maxTokens: 16000, timeoutMs: call.timeoutMs,
  });
  const byNumber = new Map(rows.map((r) => [r.n, r]));
  const fixes = new Map<string, string>();
  for (const l of out.lines ?? []) {
    const r = byNumber.get(Number(l.line));
    const text = String(l.text ?? "").trim().replace(/^"(.*)"$/, "$1");
    if (!r || text === r.line.text.trim() || (!text && !canLeaveOut(spec, r.line))) continue;
    fixes.set(r.key, text);
  }
  return fixes;
}

const READ_COLD: ReadonlySet<KindedText["kind"]> = new Set(["goal", "tagline", "synopsis", "intro", "questTitle", "questDesc", "dialogue", "bark", "smallTalk", "call", "boss", "ending", "note", "sign", "banner", "toast", "actTitle", "actIntro"]);

export async function coldRead(call: EditorCall, spec: Spec, label = "text_editor"): Promise<Map<string, string[]>> {
  const rows = rowsOf(spec).filter((r) => READ_COLD.has(r.line.kind));
  if (!rows.length) return new Map();
  const out = await call.models.json<ReadOut>({
    role: "mid", label, system: COLD_READ_SYSTEM, schema: readSchema().json, schemaName: "faults", effort: "low", maxTokens: 6000, timeoutMs: call.timeoutMs,
    user: `The game is called ${spec.meta.title}. You play ${spec.player.name}.\n\n# What you do, in order\n${timeline(spec)}\n\n# The lines\n${rows.map((r) => { const when = momentOf(spec, r.line.path); return `${r.n}. ${r.line.speaker ?? LABEL[r.line.kind]}${when ? ` (${when})` : ""}: ${r.line.text.replace(/\s+/g, " ")}`; }).join("\n")}`,
  });
  const byNumber = new Map(rows.map((r) => [r.n, r]));
  const found = new Map<string, string[]>();
  for (const l of out.lines ?? []) {
    const r = byNumber.get(Number(l.line));
    const means = FAULTS[l.fault as Fault];
    if (r && means) found.set(r.line.path, [...(found.get(r.line.path) ?? []), means]);
  }
  return found;
}

export function together(...lists: readonly Problems[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const list of lists) for (const [path, why] of list) out.set(path, [...new Set([...(out.get(path) ?? []), ...why])]);
  return out;
}

const PAID: ReadonlySet<string> = new Set(["text.sign", "text.rhythm", "text.repeats", "text.even", "text.retold", "text.restates", "text.stock_title", "text.joined", "text.tip_shares", "text.phase_banner", "text.reasons", "text.paperwork", "text.coaches", "text.goal_unfit", "text.recites", "text.same_shape", "text.over_limit", "text.filler_line", "text.self_named", "text.foe_directions", "text.unknown_place", "text.cut_off", "text.small_talk"]);

export function problemsOf(spec: Spec): Map<string, string[]> {
  const kinds = new Set(textKinds(spec).map((l) => l.path));
  const out = new Map<string, string[]>();
  for (const i of plainTextIssues(spec)) {
    if (!PAID.has(i.code) || !kinds.has(i.path) || NEVER_EDITED.test(i.path)) continue;
    out.set(i.path, [...(out.get(i.path) ?? []), `${i.message} ${i.hint}`]);
  }
  return together(out, strayTips(spec), toldTwice(spec), unwrittenCards(spec), unwrittenTalk(spec));
}

function toldTwice(spec: Spec): Map<string, string[]> {
  if (!wholeSentences(spec.meta.text) || !saidOnCard(spec).length) return new Map();
  return new Map([["meta.synopsis", [`The tagline "${spec.meta.tagline}" stands right above it and already says this. Say who else is in the story, or what the player sets out to do.`]]]);
}

function strayTips(spec: Spec): Map<string, string[]> {
  const foes = spec.enemies.map((e) => e.name.toLowerCase());
  const out = new Map<string, string[]>();
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    const text = n.text.toLowerCase();
    if (n.choices.length < 2 || !foes.some((f) => text.includes(f))) return;
    out.set(`dialogues[${di}].nodes[${ni}].text`, [`The player answers this line with: ${n.choices.map((c) => `"${c.text}"`).join(" or ")}. Ask for that choice or offer it here, and leave the fight tip out.`]);
  }));
  return out;
}

export interface Tip { who: string; tip: string }
export interface CastNotes { text: string; tips: Tip[] }

function warnings(spec: Spec): string {
  return spec.npcs.flatMap((n) => {
    const foes = spec.enemies.filter((e) => mayWarn(spec, n.id, e.id));
    return foes.length ? [`- ${n.name}: ${foes.map((e) => `${several(e.name)} ${ENEMY_ANSWERS[e.archetype].habit}; ${ENEMY_ANSWERS[e.archetype].answer.replace(/\.$/, "").toLowerCase()}`).join(" / ")}`] : [];
  }).join("\n");
}

export async function castNotes(call: EditorCall, spec: Spec, seed: string): Promise<CastNotes> {
  const people = [...spec.npcs.map((n) => n.name), ...spec.bosses.filter((b) => !spec.npcs.some((n) => n.name === b.name)).map((b) => b.name)];
  if (!people.length) return { text: "", tips: [] };
  const out = await call.models.json<PeopleOut>({
    role: "mid", label: "text_people", system: PEOPLE_SYSTEM,
    user: `${gameFacts(spec, call.about)}\n\n${castHand(seed)}\n\nThe people: ${people.join(", ")}. An animal or a machine that cannot talk gets no card.\n\nWarnings to choose from:\n${warnings(spec) || "none"}`,
    schema: peopleSchema().json, schemaName: "people", effort: "medium", maxTokens: 8000, timeoutMs: call.timeoutMs,
  });
  const cards = (out.people ?? []).filter((p) => people.includes(p.name)).map((p) => `- ${p.name}, ${p.who}. Wants: ${p.wants} About the player, never said aloud: ${p.feels} Talks: ${p.talks}. Tends to: ${p.way}. Sounds like: "${p.sounds}"`);
  if (!cards.length) return { text: "", tips: [] };
  const tips = (out.tips ?? []).filter((t) => people.includes(t.who)).slice(0, 3);
  const text = [
    `# The story\nEverybody agrees on this. It is not wording to copy, and the player hears it only if somebody says it.\n${out.breath}\n${(out.events ?? []).map((e) => `- ${e}`).join("\n")}${out.opponent ? `\n- Between the opponent and the player: ${out.opponent}${people.includes(out.told_by) ? ` ${out.told_by} tells the player this early on, and the opponent's own lines are about it.` : ""}` : ""}`,
    `# The cards\nThey are for you: nobody says how they talk or what they are like. A sample line is good enough to use. Give it to that person once, in their first words or their best moment, unless it contradicts the game.\n${cards.join("\n")}`,
  ].filter(Boolean).join("\n\n");
  return { text, tips };
}

export const TIP_NODE = "tip";

export function placeTips(spec: Spec, tips: readonly Tip[]): number {
  if ((writtenLimits(spec)?.turns ?? 0) < 2) return 0;
  let placed = 0;
  for (const t of tips) {
    const foe = foeIn(spec, t.tip);
    const npc = spec.npcs.find((n) => n.name === t.who);
    const di = spec.dialogues.findIndex((d) => d.id === npc?.dialogue);
    const d = spec.dialogues[di];
    if (!foe || !npc || !d || !mayWarn(spec, npc.id, foe.id) || d.nodes.some((n) => n.id === TIP_NODE)) continue;
    const first = d.nodes.find((n, ni) => isFirstMeeting(spec, `dialogues[${di}].nodes[${ni}].text`) && !n.choices.length && (!n.next || n.next === "end"));
    if (!first) continue;
    d.nodes.push({ ...structuredClone(first), id: TIP_NODE, text: ENEMY_ANSWERS[foe.archetype].means.test(t.tip) ? t.tip : plainTip(foe), do: [{ do: "set_flag", ref: `told_${npc.id}`.slice(0, 48), n: 0, at: "", text: "" }], next: "end" });
    first.next = TIP_NODE;
    placed++;
  }
  if (placed) settleVisits(spec);
  return placed;
}

export async function writeLines(call: EditorCall, spec: Spec, o: { label: string; people?: string; problems?: Problems }): Promise<Record<string, string>> {
  const all = rowsOf(spec);
  const rows = o.problems ? all.filter((r) => o.problems!.has(r.line.path)) : all;
  if (!rows.length) return {};
  const parts = o.problems ? [rows] : chunks(rows);
  const done = await Promise.all(parts.map((part, i) => ask(call, spec, part, { ...o, label: i ? `${o.label}_${i + 1}` : o.label })
    .catch((err: unknown) => { call.log?.(`[${o.label}] part ${i + 1} failed: ${String((err as Error).message).slice(0, 160)}`); return new Map<string, string>(); })));
  return Object.fromEntries(done.flatMap((m) => [...m]));
}

export const wordsIn = (spec: Spec): number => textKinds(spec).reduce((n, l) => n + wordCount(l.text), 0);

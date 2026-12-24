import { ENEMY_ARCHETYPES, wordCount, type GameSpec } from "@gen/spec";
import { castHand, voiceBlock } from "@gen/design";
import { plainTextIssues, textKinds, writtenLimits, type KindedText } from "@gen/verify";
import type { Models } from "../providers/types";
import { stageSkills } from "../prompts/skills";
import { S, type Infer } from "../schema/builder";
import { characterBriefing } from "./briefing";
import { keyForPath } from "./keys";
import { LONG_FORM, goalTemplate, stepPhrase } from "./templates";
import { canLeaveOut, hasNotMet } from "./whole";

type Spec = GameSpec;

const SHARED = `- Use only names from the facts, spelled exactly. Never invent a place, person, item, reward or rule the player could look for.
- Never change what the game does: who gives which mission, what a step asks, what an item does, what a choice sets, who won.
- Each person keeps to their own card. With the names covered, a reader can tell who is talking. If a way of opening a sentence, such as "I'd like to", "I used to", "I've" or "I'll", is one person's, nobody else uses it.
- One idea a line, in the length given. Most lines are one or two short whole sentences.
- Every line makes sense to a stranger who hears only that line. Say who "he" is. Never mention a plan, an object or a day that this line does not explain.
- People react to the player and to what is happening. They do not report, they do not explain what the listener knows, and they rarely say "because" or "so". Most lines state, claim, refuse or accuse; at most one line in four is a question. Nobody talks about their trade, their tools, the weather or a small mishap.
- Nobody recites the step, a price, a button or a place with its district.
- An enemy or a boss says what they want, fear or resent, as a threat to the player. They never say how they fight and never talk about themselves from outside.
- A first meeting says who is in trouble and what this person wants from the player, clearly enough that a stranger could repeat it. A passing remark or a tip alone is not a first meeting.
- A tip goes to the person whose card has it, once: the enemy, its habit, the answer. It comes after something of their own in the same line, or on a later visit, and it is plainly put whatever their way of speaking: "The big ones swing slowly. Let him miss, then hit him."
- A stage line stays a verb and its target's exact name. The goal stays one sentence. It names the last opponent, or the one thing that wins, and says who is saved or what is stopped by it. It never lists steps, never says who to talk to and never names a district. The choices of one conversation stay easy to tell apart.
- Lines of one conversation are heard in the order given, and answer each other.
- A line under a title is wanted only when the title does not say who is in trouble. Otherwise leave it out.
- "" leaves a line out. Only lines marked "may go" can be left out. Leave one out whenever it would only fill a gap, repeat a title or say again what somebody has said.
- Never use names of existing games, characters or franchises.`;

export const REWRITER_SYSTEM = `You are a writer brought in to replace all the words of a finished game. The game plays well and nothing about it changes except its text. The old text reads as if a machine wrote it. Use it only to learn what each line is for and what it has to be true to, never as a model of how to write. Where the old text is about papers, accounts, errands or tools, write about the person it hurts.

Return every line you are given, each as a whole new line, or "" to leave it out. Before you write a line, look at the speaker's card and ask what they want from the player at this moment. Write that, and stop.
${SHARED}

${stageSkills("text_repair")}`;

export const COLD_READ_SYSTEM = `You are an impatient player with this game in front of you for the first time. You skip conversations. You have read a great deal and you stop playing when people in a game talk like a machine. You get every line of the game with the speaker's name, in the order they turn up, and nothing else.

Judge each line by itself, then all of them together, and return the ones that fail with the fault:
- lost: a stranger who hears only this line does not know what it means, who it is about or why it is said.
- clerk: it reports, testifies or explains. Its reason is something the listener knows already. It is about papers, accounts, forms, schedules or arrangements.
- aside: a small everyday detail or errand that changes nothing about the people or the danger.
- twin: its manner, its opening or its shape is the same as another person's line, such as one more polite question. Return the weaker of the two.
- coach: a boss or an enemy says how they fight or how to beat them, or tells a story about themselves.
- again: another line has already said it, or it only says its title once more.
- nobody: any person in any game could say it, and nobody in it wants, fears or resents anything.
- long: two or more ideas in one line, or more words than the moment has time for. The first words somebody says to the player may take three short sentences, and those fail as lost when they do not say what this person wants.
Be strict. A plain line that a person would really say to this player at this moment passes, however simple it is. Titles and goals fail only when a stranger would not know who or what they are about, or when the verb does not fit its target, such as defeating a horse.`;

const FAULTS = {
  lost: "A stranger who hears only this line cannot follow it. Say who and what it is about, or say something simpler.",
  clerk: "It reports or explains where a person would react. Say what the speaker wants, fears or resents, with no reason attached.",
  aside: "It is a small everyday detail that changes nothing. Write about the danger or about the player.",
  twin: "It sounds like somebody else in this game. Go back to the speaker's card and use their own way of speaking.",
  coach: "An opponent explains the fight or tells a story about themselves. Write a threat to the player in about ten words.",
  again: "It says again what another line or the title has said. Say something new, or leave it out.",
  nobody: "Anybody in any game could say it. Say what this one person wants from this player.",
  long: "It holds more than one idea. Keep the one that hurts most, in one short sentence.",
} as const;
type Fault = keyof typeof FAULTS;

export const PEOPLE_SYSTEM = `You are the writer of a finished game, preparing to give its people new lines. The rules of the game, its jobs, people and endings are fixed. First settle the story, so that everybody talks about the same thing.
- breath: the whole story in one sentence of at most thirty words: who did what to whom, and what the player is going to do about it. No list of places or jobs. Harm people understand: taken, hurt, trapped, hunted, robbed, betrayed, thrown out, left behind. Keep the old story's people, places and things. If it turns on papers, accounts, bookings or errands, say what was really done to somebody, and let the thing the player carries matter for what it does to a person. A gentle game stays gentle, and somebody in it still wants something badly.
- events: three to five short statements in order, each something one person did to another. They explain the first job on the list, and they contradict nothing in the facts.
Then a card for each person listed:
- wants: what they want or fear, in one short sentence that agrees with the jobs they give. Two people want opposite things.
- feels: what they feel about the player, and why, in one short sentence. Trust, blame, fear, hope, envy, contempt, affection: no two people the same.
- talks: how much: hardly, normally or too much. At least one of each when there are four people or more.
- way: one way of speaking that nobody else in this game has, chosen from the ways given and fitted to this person. Whole sentences, no dialect, no pet words.
- sounds: the line people will remember this person for: said to the player, about the trouble, clear to a stranger, at most fourteen words. No two people open theirs the same way.
Then tips: at most three warnings in the whole game, each from one ally about one enemy or boss, once: the enemy, its habit and the moment to hit it, taken from what the facts say it does, in one or two short sentences of plain everyday speech, not in the facts' wording. Never from an opponent, and never as a question.
No legends, prophecies or mysterious pasts.`;

const linesSchema = () => S.obj({
  lines: S.arr(S.obj({
    line: S.int("The line's number."),
    text: S.str("The whole new line, or \"\" to leave it out."),
  })),
});
type LinesOut = Infer<ReturnType<typeof linesSchema>>;

const peopleSchema = () => S.obj({
  breath: S.str(),
  events: S.arr(S.str()),
  people: S.arr(S.obj({ name: S.str(), wants: S.str(), feels: S.str(), talks: S.en(["hardly", "normally", "too much"]), way: S.str(), sounds: S.str() })),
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

const conditionsOf = (spec: Spec, list: Spec["dialogues"][number]["starts"][number]["if"]): string => {
  const said = list.map((c) => {
    const quest = spec.quests.find((q) => q.id === c.ref)?.title;
    if (c.test === "quest") return `"${quest ?? c.ref}" is ${c.op}${c.n ? ` ${c.n}` : ""}`;
    return `${c.test} ${c.ref.replace(/_/g, " ")} ${c.op}${c.n ? ` ${c.n}` : ""}`;
  });
  return said.length ? `when ${said.join(" and ")}` : "otherwise";
};

function whereOf(spec: Spec, path: string): string {
  let m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]/.exec(path);
  if (m) {
    const d = spec.dialogues[Number(m[1])]!;
    const node = d.nodes[Number(m[2])]!;
    const start = d.starts.find((s) => s.node === node.id);
    const from = d.nodes.filter((n) => n.next === node.id || n.choices.some((c) => c.next === node.id)).map((n) => n.id);
    const picked = d.nodes.flatMap((n) => n.choices.filter((c) => c.next === node.id).map((c) => c.text));
    const gives = node.do.filter((a) => a.do === "give_item" && a.ref).map((a) => `hands over the ${spec.items.find((i) => i.id === a.ref)?.name ?? a.ref}`);
    return [node.id, ...gives, start ? `opens the talk ${!start.if.length && d.starts.some((s) => hasNotMet(s.if)) ? "on a later visit" : conditionsOf(spec, start.if)}` : "", picked.length ? `answers the choice "${picked[0]}"` : from.length ? `after ${from.join(" or ")}` : ""].filter(Boolean).join(", ");
  }
  if (path === "meta.tagline" || path === "text.tagline") return "under the title on the gallery card: tells a stranger who they play and what was done to them or theirs, in one plain sentence";
  if (/synopsis$/.test(path)) return "on the game's page: the story in one breath";
  if (/^text\.intro/.test(path)) return "the first words on the screen: the last thing somebody did to somebody before play starts";
  m = /^npcs\[(\d+)\]\.barks\[(\d+)\]/.exec(path);
  if (m) {
    const b = spec.npcs[Number(m[1])]?.barks?.[Number(m[2])];
    return b?.if.length ? `said in passing ${conditionsOf(spec, b.if)}` : "said in passing";
  }
  m = /^quests\[(\d+)\]/.exec(path);
  if (m) {
    const q = spec.quests[Number(m[1])]!;
    const st = /\.stages\[(\d+)\]\.(begin|then)/.exec(path);
    if (st) return `"${q.title}", when step ${Number(st[1]) + 1} ${st[2] === "begin" ? "begins" : "is done"} (${stepPhrase(spec, q.stages[Number(st[1])]!.objective)})`;
    return /\.rewards/.test(path) ? `"${q.title}", when it is done` : `the job: ${q.stages.map((s) => stepPhrase(spec, s.objective)).join("; ")}`;
  }
  m = /^items\[(\d+)\]/.exec(path);
  if (m) return `${spec.items[Number(m[1])]!.name}, ${spec.items[Number(m[1])]!.kind}`;
  m = /^upgrades\[(\d+)\]/.exec(path);
  if (m) return `${spec.upgrades[Number(m[1])]!.name}: ${spec.upgrades[Number(m[1])]!.stat.replace(/_/g, " ")}`;
  m = /^objects\[(\d+)\]/.exec(path);
  if (m) return `${spec.objects[Number(m[1])]!.name || "sign"} in ${spec.regions.find((r) => r.id === spec.objects[Number(m![1])]!.region)?.name ?? "the world"}`;
  m = /^bosses\[(\d+)\]\.(intro|defeat|phases\[(\d+)\])/.exec(path);
  if (m) return m[2] === "intro" ? "before the fight" : m[2] === "defeat" ? "after losing" : "during the fight, losing patience";
  m = /^open\.story\.endings\[(\d+)\]/.exec(path);
  if (m) {
    const e = spec.open!.story!.endings[Number(m[1])]!;
    return `ending ${Number(m[1]) + 1}, ${conditionsOf(spec, e.if)}`;
  }
  m = /^open\.story\.acts\[(\d+)\]/.exec(path);
  if (m) return `act ${Number(m[1]) + 1}`;
  m = /^rules\[(\d+)\]/.exec(path);
  if (m) {
    const r = spec.rules[Number(m[1])]!;
    return `when ${r.on.replace(/_/g, " ")} ${r.ref.replace(/_/g, " ")}`.trim();
  }
  return "";
}

const LABEL: Record<KindedText["kind"], string> = {
  goal: "goal", tagline: "tagline", synopsis: "synopsis", intro: "intro line", questTitle: "title", questDesc: "under the title", stage: "step", dialogue: "says", choice: "choice",
  bark: "says", smallTalk: "says", banner: "banner", toast: "toast", sign: "sign", item: "description", boss: "says", ending: "ending", note: "found note", call: "calls", actTitle: "act title", actIntro: "act news",
};

export function rowsOf(spec: Spec): Row[] {
  return textKinds(spec).filter((l) => !NEVER_EDITED.test(l.path)).map((line, i) => ({ n: i + 1, line, key: keyForPath(spec, line.path), where: whereOf(spec, line.path) }));
}

const LENGTHS = ["one sentence", "one sentence", "one sentence of five to nine words", "two short sentences", "two short sentences", "one sentence of eight to fourteen words"] as const;
const FIRST_WORDS = /opens the talk (?:otherwise|when \w+ met .* not\b)/;
const FIRST_MEETING = "two or three short sentences, thirty words at most";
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
  if (FIRST_WORDS.test(r.where)) return FIRST_MEETING;
  if (/opens the talk/.test(r.where) || r.line.kind === "bark" || r.line.kind === "smallTalk") return TEN_WORDS;
  return LENGTHS[hash(r.key) % LENGTHS.length]!;
}

function render(spec: Spec, r: Row, problems?: readonly string[]): string {
  const who = r.line.speaker ? `${r.line.speaker} ` : r.line.spoken ? "Somebody " : "";
  const head = `${r.n}. ${who}${LABEL[r.line.kind]} [${[r.where, roomFor(spec, r), canLeaveOut(spec, r.line) ? "may go" : ""].filter(Boolean).join("; ")}]`;
  return `${head}\n   ${r.line.text.replace(/\s+/g, " ")}${problems?.length ? `\n   wrong: ${problems.join(" ")}` : ""}`;
}

export function gameFacts(spec: Spec, about = ""): string {
  const region = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  const briefing = characterBriefing(spec);
  return [
    `The game: ${spec.meta.title}. The player is ${spec.player.name}.`,
    about,
    `Winning requires: ${goalTemplate(spec, LONG_FORM)}`,
    `Places: ${spec.regions.map((r) => `${r.name}${r.landmarks.length ? ` (${r.landmarks.map((l) => l.name).join(", ")})` : ""}`).join("; ")}.`,
    `People: ${spec.npcs.map((n) => `${n.name} (${n.role}, ${region(n.region)})`).join("; ") || "none"}.`,
    spec.bosses.length ? `Bosses: ${spec.bosses.map((b) => `${b.name}${b.title ? `, ${b.title}` : ""} (looks: ${b.look.tags}; attacks: ${[...new Set(b.phases.flatMap((ph) => ph.attacks.map((a) => a.pattern.replace(/_/g, " "))))].slice(0, 4).join(", ")})`).join("; ")}.` : "",
    `Enemies, and what each does: ${spec.enemies.map((e) => `${e.name}: ${ENEMY_ARCHETYPES[e.archetype].desc}`).join(" ") || "none"}${spec.factions?.length ? ` Groups: ${spec.factions.map((f) => f.name).join(", ")}.` : ""}`,
    `Things: ${spec.items.map((i) => i.name).join(", ") || "none"}.${spec.vehicles?.length ? ` Vehicles: ${spec.vehicles.map((v) => v.name).join(", ")}.` : ""}`,
    `Jobs in order:\n${spec.quests.map((q) => `- "${q.title}": ${q.stages.map((s) => stepPhrase(spec, s.objective)).join("; ")}.`).join("\n")}`,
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

async function ask(call: EditorCall, spec: Spec, rows: readonly Row[], o: { label: string; problems?: Problems; people?: string }): Promise<Map<string, string>> {
  const user = [
    `# The game's facts\n${gameFacts(spec, call.about)}`,
    o.people ?? "",
    voiceBlock(spec.meta.text!),
    `# The lines\n${rows.map((r) => render(spec, r, o.problems?.get(r.line.path))).join("\n")}`,
    o.problems ? "Each of these lines failed, and what is wrong is named under it. Forget its wording and write a different line, or leave it out where that is allowed. Do not swap one trick for another." : "Write every line again.",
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

const READ_COLD: ReadonlySet<KindedText["kind"]> = new Set(["goal", "tagline", "synopsis", "intro", "questTitle", "questDesc", "dialogue", "bark", "smallTalk", "call", "boss", "ending", "note", "sign", "actTitle", "actIntro"]);

export async function coldRead(call: EditorCall, spec: Spec, label = "text_editor"): Promise<Map<string, string[]>> {
  const rows = rowsOf(spec).filter((r) => READ_COLD.has(r.line.kind));
  if (!rows.length) return new Map();
  const out = await call.models.json<ReadOut>({
    role: "mid", label, system: COLD_READ_SYSTEM, schema: readSchema().json, schemaName: "faults", effort: "low", maxTokens: 6000, timeoutMs: call.timeoutMs,
    user: `The game is called ${spec.meta.title}.\n\n${rows.map((r) => `${r.n}. ${r.line.speaker ?? LABEL[r.line.kind]}${FIRST_WORDS.test(r.where) ? " (first words to the player)" : ""}: ${r.line.text.replace(/\s+/g, " ")}`).join("\n")}`,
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

const PAID: ReadonlySet<string> = new Set(["text.sign", "text.rhythm", "text.repeats", "text.even", "text.retold", "text.restates", "text.stock_title", "text.reasons", "text.paperwork", "text.coaches", "text.goal_unfit", "text.recites", "text.same_shape", "text.over_limit", "text.filler_line", "text.self_named", "text.foe_directions", "text.unknown_place", "text.cut_off", "text.small_talk"]);

export function problemsOf(spec: Spec): Map<string, string[]> {
  const kinds = new Set(textKinds(spec).map((l) => l.path));
  const out = new Map<string, string[]>();
  for (const i of plainTextIssues(spec)) {
    if (!PAID.has(i.code) || !kinds.has(i.path) || NEVER_EDITED.test(i.path)) continue;
    out.set(i.path, [...(out.get(i.path) ?? []), `${i.message} ${i.hint}`]);
  }
  return together(out, strayTips(spec));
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

export async function castNotes(call: EditorCall, spec: Spec, seed: string): Promise<CastNotes> {
  const people = [...spec.npcs.map((n) => n.name), ...spec.bosses.filter((b) => !spec.npcs.some((n) => n.name === b.name)).map((b) => b.name)];
  if (!people.length) return { text: "", tips: [] };
  const out = await call.models.json<PeopleOut>({
    role: "mid", label: "text_people", system: PEOPLE_SYSTEM,
    user: `${gameFacts(spec, call.about)}\n\n${castHand(seed)}\n\nThe people: ${people.join(", ")}. An animal or a machine that cannot talk gets no card.`,
    schema: peopleSchema().json, schemaName: "people", effort: "medium", maxTokens: 8000, timeoutMs: call.timeoutMs,
  });
  const cards = (out.people ?? []).filter((p) => people.includes(p.name)).map((p) => `- ${p.name}. Wants: ${p.wants} About the player: ${p.feels} Talks: ${p.talks}. Way of speaking, nobody else's: ${p.way} Sounds like: "${p.sounds}"`);
  if (!cards.length) return { text: "", tips: [] };
  const tips = (out.tips ?? []).filter((t) => people.includes(t.who)).slice(0, 3);
  const text = [
    `# The story\nEverybody agrees on this. It is not wording to copy, and the player hears it only if somebody says it.\n${out.breath}\n${(out.events ?? []).map((e) => `- ${e}`).join("\n")}`,
    `# The cards\nA sample line is good enough to use. Give it to that person once, in their first words or their best moment, unless it contradicts the game.\n${cards.join("\n")}`,
    tips.length ? `# Tips, each said once by that person\n${tips.map((t) => `- ${t.who}: ${t.tip}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
  return { text, tips };
}

export function untoldTips(spec: Spec, tips: readonly Tip[]): Map<string, string[]> {
  const said = textKinds(spec).filter((l) => l.kind === "dialogue");
  const out = new Map<string, string[]>();
  for (const t of tips) {
    const foe = [...spec.enemies, ...spec.bosses].find((e) => t.tip.toLowerCase().includes(e.name.toLowerCase()));
    const theirs = said.filter((l) => l.speaker === t.who);
    if (!foe || !theirs.length || said.some((l) => l.text.toLowerCase().includes(foe.name.toLowerCase()))) continue;
    const first = theirs.find((l) => rowsOf(spec).some((r) => r.line.path === l.path && FIRST_WORDS.test(r.where))) ?? theirs[0]!;
    out.set(first.path, [...(out.get(first.path) ?? []), `Nobody has given this tip yet: "${t.tip}" Keep what this line says, in one short sentence, and add the tip after it.`]);
  }
  return out;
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

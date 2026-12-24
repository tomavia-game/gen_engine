import { plural, wordCount, type GameSpec } from "@gen/spec";
import { varietyBlock, voiceBlock } from "@gen/design";
import { plainTextIssues, textKinds, writtenLimits, type KindedText } from "@gen/verify";
import type { Models } from "../providers/types";
import { stageSkills } from "../prompts/skills";
import { S, type Infer } from "../schema/builder";
import { characterBriefing } from "./briefing";
import { keyForPath } from "./keys";
import { LONG_FORM, goalTemplate, stepPhrase } from "./templates";
import { canLeaveOut } from "./whole";

type Spec = GameSpec;

export type EditorMode = "edit" | "rewrite";

const SHARED = `- Use only names from the facts, spelled exactly. Never invent a place, person, item, reward or rule the player could look for. Amounts, days and past events from the background are welcome.
- Everybody talks about the matter in hand. The first line somebody says to the player makes clear who they are in this story and what they want. A player who skipped everything else should understand it. Not more than two or three lines in the whole game may be about something else.
- Never change what the game does: who gives which mission, what a step asks, what an item does, what a choice sets, who won.
- A stage line stays a verb and its target's exact name. The goal stays one sentence with the names winning requires. The two or three choices of one conversation stay easy to tell apart.
- Do not give everybody the same manner. One person asks, another complains, another only reports what happened. "Would you… because…" is one construction and a game has room for it twice. Opponents never ask nicely unless that is who they are. A person often states a fact and stops, without explaining why they said it.
- Say a fact once. Never bring the same sore arm, broken board or unpaid bill back in a later line to show that you remember it. If one person has told it, the next person adds something or takes another side, and a line said in passing never repeats a conversation.
- A line said while a job is open is about that job: why it is needed, what went wrong before, what they hope will happen. The person who gives the first job says why they want exactly that done.
- The speaker's name and trade are printed above the line, so nobody introduces themselves by name. They make clear who they are by what they say about the matter.
- Keep to the length given for each spoken line, so that the game does not settle into one rhythm. Every sentence is whole. Do not string two thoughts together with a comma and "and" or a semicolon to make one sentence out of two: pick the more useful thought.
- Lines of one conversation are heard in the order given, and answer each other.
- "" leaves a line out. Only lines marked "may go" can be left out, and most games are better for losing some of them.
- Never use names of existing games, characters or franchises.`;

export const EDITOR_SYSTEM = `You are a hard-to-please editor. A game's words are finished, and you read them last, as a player would: somebody who has read a great deal, is a little tired, and closes a game when it starts to sound like a machine. You receive the game's facts and then every line in reading order.

Go through them one at a time and ask: would a person really say this, here, to this player? Is it clear to somebody who skipped the last conversation? Could it sit in any other game without a change? Would the player know something about the story afterwards that they did not know before? Does an earlier line already say it? Then read them as a set: do they share a trick, a length, a shape or a temper?

Return only the lines that fail, each written again as a whole new line, or "" to leave it out. Leave a good plain line alone, even when you could make it cleverer. Do not polish, and do not trim. When you write a line again, start from what this person wants to say and forget the old wording.
${SHARED}

${stageSkills("text_repair")}`;

export const REWRITER_SYSTEM = `You are a writer brought in to replace all the words of a finished game. The game plays well and nothing about it changes except its text. The old text reads as if a machine wrote it. Use it only to learn what each line is for and which facts it holds, never as a model of how to write.

Return every line you are given, each as a whole new line, or "" to leave it out.
${SHARED}

${stageSkills("text_repair")}`;

export const PEOPLE_SYSTEM = `You are the writer of a finished game, preparing to give its people new lines. The rules of the game, its jobs, people and endings are fixed. First settle what happened, so that everybody in the game talks about the same events.
- events: what happened before the player arrived and what goes on during the game, as five to eight plain statements in order. Say who did what to whom, roughly when, and what it cost. Be definite and ordinary. Keep the premise the game already has, as the old wording gives it, and explain every job on the list, the first one above all: why would somebody want that done? Add only what the facts leave open, and contradict nothing.
Then, for each person listed:
- part: what they did or what was done to them in those events, in one sentence.
- wants: what they want from the player, or from the opponent, and the plain reason, in one sentence that agrees with the jobs they give.
- knows: one thing they can tell the player that the screen does not show, in one sentence.
- manner: how they talk, in a few words. Differ in temper: somebody is cheerful, somebody is polite, somebody is frightened, somebody talks too much. At most one person in the game grumbles.
No legends, secrets, prophecies or mysterious pasts.`;

const linesSchema = () => S.obj({
  lines: S.arr(S.obj({
    line: S.int("The line's number."),
    why: S.str("What is wrong with the old line, in at most eight words."),
    text: S.str("The whole new line, or \"\" to leave it out."),
  })),
});
type LinesOut = Infer<ReturnType<typeof linesSchema>>;

const peopleSchema = () => S.obj({ events: S.arr(S.str()), people: S.arr(S.obj({ name: S.str(), part: S.str(), wants: S.str(), knows: S.str(), manner: S.str() })) });
type PeopleOut = Infer<ReturnType<typeof peopleSchema>>;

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
    return [node.id, ...gives, start ? `opens the talk ${conditionsOf(spec, start.if)}` : "", picked.length ? `answers the choice "${picked[0]}"` : from.length ? `after ${from.join(" or ")}` : ""].filter(Boolean).join(", ");
  }
  if (path === "meta.tagline" || path === "text.tagline") return "under the title on the gallery card: tells a stranger who they play and what goes on, in one plain sentence";
  if (/synopsis$/.test(path)) return "on the game's page: who the player is, what has happened and what they do about it";
  if (/^text\.intro/.test(path)) return "the first words on the screen: what has just happened and why the player is here";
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
  if (m) {
    const phase = m[3] ? spec.bosses[Number(m[1])]!.phases[Number(m[3])] : undefined;
    return m[2] === "intro" ? "before the fight" : m[2] === "defeat" ? "after losing" : `phase ${Number(m[3]) + 1} begins, attacks: ${(phase?.attacks ?? []).map((a) => a.pattern.replace(/_/g, " ")).join(", ")}`;
  }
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
  goal: "goal", tagline: "tagline", synopsis: "synopsis", intro: "intro line", questTitle: "title", questDesc: "why the job matters", stage: "step", dialogue: "says", choice: "choice",
  bark: "says", smallTalk: "says", banner: "banner", toast: "toast", sign: "sign", item: "description", boss: "says", ending: "ending", note: "found note", call: "calls", actTitle: "act title", actIntro: "act news",
};

export function rowsOf(spec: Spec, mode: EditorMode = "edit"): Row[] {
  return textKinds(spec).filter((l) => !NEVER_EDITED.test(l.path) && (mode === "rewrite" || !/^upgrades/.test(l.path)))
    .map((line, i) => ({ n: i + 1, line, key: keyForPath(spec, line.path), where: whereOf(spec, line.path) }));
}

const LENGTHS = ["one sentence", "one sentence", "one sentence", "one sentence of five to nine words", "two sentences", "two sentences", "two sentences, the first one short", "two or three sentences"] as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function roomFor(spec: Spec, r: Row): string {
  const limit = writtenLimits(spec)?.byKind[r.line.kind].words ?? 40;
  const firstMeeting = /opens the talk (?:otherwise|when \w+ met .* not\b)/.test(r.where);
  const length = r.line.spoken && r.line.kind !== "choice" && r.line.kind !== "note" ? (firstMeeting ? "two or three sentences" : LENGTHS[hash(r.key) % LENGTHS.length]) : "";
  return length || `room for ${limit} words`;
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
    spec.bosses.length ? `Bosses: ${spec.bosses.map((b) => `${b.name}${b.title ? `, ${b.title}` : ""}`).join("; ")}.` : "",
    `Enemies: ${spec.enemies.map((e) => plural(e.name)).join(", ") || "none"}.${spec.factions?.length ? ` Groups: ${spec.factions.map((f) => f.name).join(", ")}.` : ""}`,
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

async function ask(call: EditorCall, spec: Spec, rows: readonly Row[], mode: EditorMode, o: { label: string; problems?: ReadonlyMap<string, readonly string[]>; people?: string; nearby?: string }): Promise<Map<string, string>> {
  const user = [
    `# The game's facts\n${gameFacts(spec, call.about)}`,
    o.people ?? "",
    voiceBlock(spec.meta.text!),
    o.nearby ?? "",
    `# The lines\n${rows.map((r) => render(spec, r, o.problems?.get(r.line.path))).join("\n")}`,
    o.problems ? "Each of these lines still has the problem named under it. Write each one again from nothing, or leave it out where that is allowed. Do not swap one trick for another." : mode === "rewrite" ? "Write every line again." : "Return the lines that fail.",
  ].filter(Boolean).join("\n\n");
  const out = await call.models.json<LinesOut>({
    role: "mid", label: o.label, system: mode === "rewrite" ? REWRITER_SYSTEM : EDITOR_SYSTEM, user, schema: linesSchema().json, schemaName: "lines", effort: "low", maxTokens: 16000, timeoutMs: call.timeoutMs,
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

const PAID: ReadonlySet<string> = new Set(["text.sign", "text.rhythm", "text.repeats", "text.even", "text.retold", "text.restates", "text.stock_title", "text.recites", "text.same_shape", "text.over_limit", "text.filler_line", "text.self_named", "text.foe_directions", "text.unknown_place", "text.cut_off", "text.small_talk"]);

export function problemsOf(spec: Spec): Map<string, string[]> {
  const kinds = new Set(textKinds(spec).map((l) => l.path));
  const out = new Map<string, string[]>();
  for (const i of plainTextIssues(spec)) {
    if (!PAID.has(i.code) || !kinds.has(i.path) || NEVER_EDITED.test(i.path)) continue;
    out.set(i.path, [...(out.get(i.path) ?? []), `${i.message} ${i.hint}`]);
  }
  return out;
}

export async function castNotes(call: EditorCall, spec: Spec, seed: string): Promise<string> {
  const people = [...spec.npcs.map((n) => n.name), ...spec.bosses.filter((b) => !spec.npcs.some((n) => n.name === b.name)).map((b) => b.name)];
  if (!people.length) return "";
  const out = await call.models.json<PeopleOut>({
    role: "mid", label: "text_people", system: PEOPLE_SYSTEM,
    user: `${gameFacts(spec, call.about)}\n\n${varietyBlock(seed).split("\n").filter((l) => /^- (?:Opening|Opponent)/.test(l)).join("\n")}\n\nThe people: ${people.join(", ")}.`,
    schema: peopleSchema().json, schemaName: "people", effort: "low", maxTokens: 6000, timeoutMs: call.timeoutMs,
  });
  const rows = (out.people ?? []).filter((p) => people.includes(p.name)).map((p) => `- ${p.name}. ${p.part} Wants: ${p.wants} Knows: ${p.knows} Manner: ${p.manner}`);
  return rows.length ? `# What happened, and who the people are\nBackground that every line agrees with. It is not wording to copy. The player knows none of it until somebody says it.\n${(out.events ?? []).map((e) => `- ${e}`).join("\n")}\n\n${rows.join("\n")}` : "";
}

export async function editText(call: EditorCall, spec: Spec, mode: EditorMode, o: { label: string; people?: string; problems?: ReadonlyMap<string, readonly string[]> }): Promise<Record<string, string>> {
  const all = rowsOf(spec, mode);
  const rows = o.problems ? all.filter((r) => o.problems!.has(r.line.path)) : mode === "edit" ? all.filter((r) => r.line.kind !== "goal") : all;
  if (!rows.length) return {};
  const parts = o.problems ? [rows] : chunks(rows);
  const done = await Promise.all(parts.map((part, i) => ask(call, spec, part, mode, { label: i ? `${o.label}_${i + 1}` : o.label, ...(o.problems ? { problems: o.problems } : {}), ...(o.people ? { people: o.people } : {}) })
    .catch((err: unknown) => { call.log?.(`[${o.label}] part ${i + 1} failed: ${String((err as Error).message).slice(0, 160)}`); return new Map<string, string>(); })));
  return Object.fromEntries(done.flatMap((m) => [...m]));
}

export const wordsIn = (spec: Spec): number => textKinds(spec).reduce((n, l) => n + wordCount(l.text), 0);

import { overLimit, plural, type GameSpec } from "@gen/spec";
import { askedCounts, hiddenCount, plainTextIssues, textKinds, writtenLimits } from "@gen/verify";
import { S, type Infer } from "../schema/builder";
import { chunks, gameFacts, problemsOf, rowsOf, together, type EditorCall, type Row } from "./editor";
import { answersFor } from "./phases";
import { keyForPath } from "./keys";
import { fallback } from "./stale";
import { canLeaveOut } from "./whole";
import { plainCard } from "./cards";
import { slotOf, standIn } from "./visits";

type Spec = GameSpec;
type Problems = ReadonlyMap<string, readonly string[]>;

export const FACTS_READ_SYSTEM = `You check the words of a finished game against what happens in it. Style is not your business: a dull line that is true passes, and a fine line that is false fails. You get the game's facts, the jobs in the order the player does them, and every line with who says it, where they stand and when it is heard. What the brackets and the list of jobs say is right. When a line disagrees with them, the line is wrong. The agreed story covers only what the jobs and the brackets leave open.

Go through the numbered lines one at a time and return every one of them, also those that pass. For each, first write in "claims" what the line takes to be so, in at most fifteen words: who did what to whom, where, whether it has happened already, and how many. Hold each claim against the facts, then give the fault, or "none":
- ending: a losing text tells of something good that only winning brings, or a winning text tells of something still wrong.
- doer: the wrong person did it, has it or wants it. An opponent says "you did" of their own deed, a speaker talks of themselves as somebody else, or a thing is with other people than the job takes it from.
- early: it speaks of something as done that is still ahead when the line can first be heard.
- late: it asks for, promises or fears something that is already settled when the line is heard. A line heard on every visit is also heard after everything on the list is done: it fails when it asks for a job, or tells of one as done or still to come.
- place: it sends the player where the two already are, says a person was taken from where they stand, or names a place where the thing is not.
- job: it asks for something other than what the steps of this person's job are, or tells the player to do what no step asks and the game has no use for.
- number: a number, or "all" or "both", that is not the number in the facts.
- known: the speaker or the player knows what they could not know yet, or is told as news what the story says they saw themselves.
- thing: it calls a thing what it is not, says it does what it does not do, or names something the player never sees by that name.
- clash: it contradicts another line. Fail the one that the facts do not support.
In "fact", write the one fact it breaks, in a short plain sentence, with the step's number where there is one. Leave it empty for "none".
A line that only wishes, threatens or guesses is not false because it does not come true, unless the speaker already knows better. An exaggeration a person would make in anger passes. Do not fail a line for what it leaves out.`;

const MEANS = {
  ending: "It tells the wrong ending.",
  doer: "It gives the deed, the thing or the wish to the wrong person.",
  early: "It speaks of something that has not happened yet.",
  late: "It speaks as if something already settled were still open.",
  place: "The place is wrong.",
  job: "It asks for something other than the job.",
  number: "The number is wrong.",
  known: "Somebody knows, or is told, what does not fit what they have seen.",
  thing: "It calls a thing what it is not.",
  clash: "It contradicts another line.",
} as const;
type Falsehood = keyof typeof MEANS;

const factsSchema = () => S.obj({
  lines: S.arr(S.obj({
    line: S.int("The line's number."),
    claims: S.str("What the line takes to be so."),
    fault: S.en(["none", ...Object.keys(MEANS)] as ("none" | Falsehood)[]),
    fact: S.str("The fact it breaks, or \"\"."),
  })),
});
type FactsOut = Infer<ReturnType<typeof factsSchema>>;

const PART = 36;
const FACT_LENGTH = 240;

function counts(spec: Spec): string {
  const collectible = spec.items.find((i) => i.id === spec.open?.explore?.collectible);
  const money = spec.items.filter((i) => i.kind === "currency").map((i) => i.name);
  const asked = collectible ? Math.max(0, ...askedCounts(spec, collectible.id)) : 0;
  return [
    collectible && hiddenCount(spec) ? `${hiddenCount(spec)} ${plural(collectible.name)} are hidden in the world${asked ? `, and the job asks for ${asked}` : ""}. The player keeps them.` : "",
    money.length ? `${money.join(" and ")}: this game's money.` : "",
    `What each thing is: ${spec.items.map((i) => `${i.name}, ${i.kind}`).join("; ") || "none"}.`,
  ].filter(Boolean).join("\n");
}

const shown = (r: Row) => `${r.n}. ${r.line.speaker ?? (r.line.spoken ? "Somebody" : r.line.kind)} [${r.where}]: ${r.line.text.replace(/\s+/g, " ")}`;

export interface FactsRead { passed: Set<string>; failed: Map<string, string[]> }

export async function factsRead(call: EditorCall, spec: Spec, o: { story?: string; only?: ReadonlySet<string> } = {}): Promise<FactsRead> {
  const all = rowsOf(spec);
  const rows = all.filter((r) => r.line.text.trim() && (!o.only || o.only.has(r.line.path)));
  const passed = new Set<string>();
  const failed = new Map<string, string[]>();
  const facts = `# The game's facts\n${gameFacts(spec, call.about)}\n${counts(spec)}\n\n${o.story ? `${o.story}\n\n` : ""}# Every line of the game\n${all.map(shown).join("\n")}`;
  await Promise.all((rows.length ? chunks(rows, PART) : []).map(async (part, i) => {
    const byNumber = new Map(part.map((r) => [r.n, r]));
    try {
      const out = await call.models.json<FactsOut>({
        role: "mid", label: i ? `text_facts_${i + 1}` : "text_facts", system: FACTS_READ_SYSTEM, schema: factsSchema().json, schemaName: "facts", effort: "medium", maxTokens: 10000, timeoutMs: call.timeoutMs,
        user: `${facts}\n\n# Check these\n${part.map((r) => r.n).join(", ")}`,
      });
      for (const l of out.lines ?? []) {
        const r = byNumber.get(Number(l.line));
        if (!r) continue;
        byNumber.delete(r.n);
        const means = MEANS[l.fault as Falsehood];
        const fact = String(l.fact ?? "").replace(/\s+/g, " ").trim().slice(0, FACT_LENGTH);
        if (!means) passed.add(r.line.text);
        else failed.set(r.line.text, [`This is false. ${means}${fact ? ` The fact: ${fact}` : ""} Write what is true at that moment, or leave it out where that is allowed.`]);
      }
    } catch (err) {
      call.log?.(`[text_facts] part ${i + 1} failed: ${String((err as Error).message).slice(0, 160)}`);
    }
  }));
  return { passed, failed };
}

const FALSE_CODES: ReadonlySet<string> = new Set(["text.untrue", "text.count_mismatch"]);

export function untrueOf(spec: Spec): Map<string, string[]> {
  const paths = new Set(textKinds(spec).map((l) => l.path));
  const out = new Map<string, string[]>();
  for (const i of plainTextIssues(spec)) if (FALSE_CODES.has(i.code) && paths.has(i.path) && !/^quests\[\d+\]\.stages\[\d+\]\.text$/.test(i.path)) out.set(i.path, [...(out.get(i.path) ?? []), `${i.message} ${i.hint}`]);
  return out;
}

const CHOICES = ["The choice is yours now.", "You have to choose now."] as const;

function askedPlainly(spec: Spec, node: Spec["dialogues"][number]["nodes"][number]): string {
  const [a, b, more] = node.choices.map((c) => c.text.replace(/[.!?]+$/, ""));
  const text = a && b && !more ? `What will it be? ${a}, or ${b.charAt(0).toLowerCase()}${b.slice(1)}?` : "";
  const limit = writtenLimits(spec)?.byKind.dialogue;
  return text && limit && !overLimit(text, limit) ? text : "";
}

export function plainestTrue(spec: Spec, path: string, used: ReadonlySet<string> = new Set()): string | null {
  const unused = (from: readonly string[]) => from.find((t) => !used.has(t)) ?? from[0]!;
  const line = textKinds(spec).find((l) => l.path === path);
  if (!line) return null;
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/.exec(path);
  const greets = m && spec.dialogues[Number(m[1])]!.starts.some((s) => !s.if.length && s.node === spec.dialogues[Number(m[1])]!.nodes[Number(m[2])]!.id);
  if (!greets && (canLeaveOut(spec, line) || line.kind === "intro")) return "";
  const banner = answersFor(spec).find((a) => a.path === path)?.text;
  if (banner) return banner;
  if (line.kind === "choice") return null;
  if (line.kind === "questDesc") return plainCard(spec, spec.quests[Number(/\d+/.exec(path)![0])]!);
  if (m) {
    const d = spec.dialogues[Number(m[1])]!;
    const node = d.nodes[Number(m[2])]!;
    if (node.choices.length) return askedPlainly(spec, node) || unused(CHOICES);
    return standIn(spec, slotOf(node.id) || "greeting", used);
  }
  return fallback(spec, path) || null;
}

export function settleFalse(spec: Spec, paths: Iterable<string>): { fixes: Record<string, string>; kept: string[] } {
  const fixes: Record<string, string> = {};
  const kept: string[] = [];
  const used = new Set(textsOf(spec));
  for (const path of paths) {
    const text = plainestTrue(spec, path, used);
    if (text) used.add(text);
    if (text === null) kept.push(path);
    else fixes[keyForPath(spec, path)] = text;
  }
  return { fixes, kept };
}

export interface FactsLoop {
  call(): EditorCall;
  spec(): Spec;
  put(fixes: Record<string, string>): void;
  write(problems: Problems): Promise<Record<string, string>>;
  rewrites: number;
  story?: string;
  time?(): boolean;
  start?: FactsRead;
}

export interface FactsDone { wrong: number; rewritten: number; dropped: number; kept: string[]; unread: number }

const TRIES = 2;
const textsOf = (spec: Spec): string[] => textKinds(spec).map((l) => l.text).filter((t) => t.trim());

export async function makeTrue(o: FactsLoop): Promise<FactsDone> {
  const done: FactsDone = { wrong: 0, rewritten: 0, dropped: 0, kept: [], unread: 0 };
  const time = o.time ?? (() => true);
  const passed = new Set(o.start?.passed ?? []);
  const tries = new Map<string, number>();
  let stuck = new Map([...(o.start?.failed ?? [])]);
  for (let round = 0; ; round++) {
    const spec = o.spec();
    const open = rowsOf(spec).map((r) => r.line).filter((l) => l.text.trim() && !passed.has(l.text) && !stuck.has(l.text));
    const only = new Set(open.filter((l) => (tries.get(l.text) ?? 0) < TRIES).map((l) => l.path));
    const read = only.size && time() ? await factsRead(o.call(), spec, { only, ...(o.story ? { story: o.story } : {}) }) : null;
    for (const l of open) tries.set(l.text, (tries.get(l.text) ?? 0) + 1);
    done.unread = new Set(open.map((l) => l.text)).size - (read ? read.passed.size + read.failed.size : 0);
    read?.passed.forEach((t) => passed.add(t));
    const failed = new Map([...stuck, ...(read?.failed ?? [])]);
    const wrong = together(new Map(textKinds(spec).flatMap((l) => (failed.has(l.text) ? [[l.path, failed.get(l.text)!] as const] : []))), untrueOf(spec));
    done.wrong += wrong.size;
    const last = round === o.rewrites || !time();
    const style = round || last ? new Map<string, string[]>() : problemsOf(spec);
    if (!wrong.size && !style.size) return done;
    if (last) {
      const { fixes, kept } = settleFalse(spec, wrong.keys());
      o.put(fixes);
      return { ...done, dropped: Object.keys(fixes).length, kept };
    }
    const before = new Set(textsOf(spec));
    o.put(await o.write(together(wrong, style)));
    const now = textsOf(o.spec());
    done.rewritten += now.filter((t) => !before.has(t)).length;
    stuck = new Map([...failed].filter(([t]) => now.includes(t)));
  }
}

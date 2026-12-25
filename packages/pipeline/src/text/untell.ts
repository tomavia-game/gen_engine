import { splitSentences, textTells, wordCount, type TextKind, type TextTell } from "@gen/spec";
import { startsWithVerb, tellsFor } from "@gen/verify";
import { eachSentence, startAfresh, upperFirst } from "./masks";

const has = (sentence: string, tell: TextTell) => textTells(sentence).some((t) => t.tell === tell);
const where = (tell: TextTell, change: (sentence: string) => string) => (text: string) => eachSentence(text, (s) => (has(s, tell) ? change(s) : s));

const DROPPED: ReadonlySet<TextTell> = new Set(["feeling", "stock", "contrast", "screen", "triad"]);

export function dropTelling(text: string, kind: TextKind, ok: (text: string) => boolean): string {
  let parts = splitSentences(text);
  const weight = (s: string) => tellsFor(kind, s, []).filter((t) => DROPPED.has(t.tell)).length;
  while (parts.length > 1) {
    const order = parts.map((s, i) => ({ i, w: weight(s) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w || b.i - a.i);
    const cut = order.map((x) => startAfresh(parts, x.i)).find((rest) => ok(rest.join(" ")));
    if (!cut) break;
    parts = cut;
  }
  return parts.join(" ");
}

const ORDER = "(?:(?:you|we) must|you['’]ll need to|you will need to|you need to|you['’]ll have to|you will have to|remember to|be sure to|make sure (?:to|you)|don['’]?t forget to|do not forget to|feel free to|it['’]?s time to|it is time to|the time has come to|get ready to|prepare to|your (?:task|mission|quest|job) is to)";
const ORDER_FIRST = new RegExp(`^${ORDER} (?:first |now )?(?=\\S)`, "i");
const ORDER_LATER = new RegExp(`(, | and | but | so | then )${ORDER} (?:first |now )?(?=\\S)`, "gi");
const EMPTY_WARNING = /^(?:good luck|be careful|prepare yourself|are you ready\b.*)[.!?]*$/i;

function bareVerb(sentence: string): string {
  if (/\?$/.test(sentence)) return sentence;
  return upperFirst(sentence
    .replace(/^you must not /i, "Don't ")
    .replace(/^be careful[,:] /i, "")
    .replace(/^(?:remember|don['’]?t forget|do not forget) that /i, "")
    .replace(/\byou can now /gi, (m) => `${m[0]}ou can `)
    .replace(/\byou are now able to /gi, (m) => `${m[0]}ou can `)
    .replace(/\bin order to /gi, (m) => (m[0] === "I" ? "To " : "to "))
    .replace(ORDER_FIRST, "")
    .replace(ORDER_LATER, "$1"));
}

function dropEmpty(text: string, empty: RegExp): string {
  const parts = splitSentences(text);
  const rest = parts.filter((s) => !empty.test(s));
  return rest.length && rest.length < parts.length ? rest.join(" ") : text;
}

const HEDGES = "(?:perhaps|it seems(?: that)?|of course|indeed|truly|certainly|surely|as you know|needless to say|to be honest)";

const unhedge = (sentence: string) => upperFirst(sentence
  .replace(/^you (?:may|might) (?:want|wish) to /i, "")
  .replace(/\byou (?:may|might) be able to /gi, (m) => `${m[0]}ou can `)
  .replace(new RegExp(`^${HEDGES},? (?=\\S)`, "i"), "")
  .replace(new RegExp(`, ${HEDGES}, `, "gi"), " ")
  .replace(new RegExp(`,? ${HEDGES}(?=[,.!?]|$)`, "gi"), "")
  .replace(new RegExp(` ${HEDGES} `, "gi"), " "));

function hedgeless(text: string): string {
  const parts = splitSentences(text);
  const now = parts.map((s) => (has(s, "hedge") ? unhedge(s) : s));
  const kept = now.filter((s, i) => s === parts[i] || wordCount(s) > 1);
  return (kept.length ? kept : now).join(" ");
}

const CALLED = "(?:(?:my|young|little|brave|dear) )*(?:travell?er|adventurer|stranger|wanderer|one|friend|child)";
const GREETING = "(?:greetings|welcome|ah|oh|well,? well|hail|hello there|hey there|ahoy|psst|listen up|listen well)";
const GREETING_ONLY = new RegExp(`^${GREETING}(?:,? ${CALLED})?[.!?]*$|^${CALLED}[.!?]*$|^welcome (?:to|back)\\b.*$`, "i");

const ungreet = (sentence: string) => upperFirst(sentence
  .replace(new RegExp(`^${GREETING}(?:,? ${CALLED})?[,!:] (?=\\S)`, "i"), "")
  .replace(new RegExp(`^${CALLED}[,!:] (?=\\S)`, "i"), "")
  .replace(new RegExp(`, ${CALLED}(?=[,.!?]|$)`, "gi"), ""));

const NUMBERED = /^(?:first|second|third|next|then|later|finally|after that|step \d+)[,:] (?=\S)/i;
const TITLED = /^[A-Z][\w'’-]*(?: [\w'’-]+){0,5}: (?=\S)/;

const barePart = (rest: string) => /^\d/.test(rest) || wordCount(rest) < 3;

const unlabel = (sentence: string) => upperFirst(sentence.replace(NUMBERED, "").replace(TITLED, (label, at: number, all: string) => (barePart(all.slice(at + label.length)) ? `${label.slice(0, -2)}, ` : "")));

const SUBJECT = /^(?:i|you|he|she|it|they|we|there|that|this|nobody|nothing|everyone|someone|who|what)(?:['’](?:s|m|re|ll|ve|d))?\b/i;
const FINITE = /\b(?:is|are|was|were|has|have|had|will|won['’]t|can|can['’]t|do|does|don['’]t|doesn['’]t|did|didn['’]t)\b/i;
const isClause = (s: string) => wordCount(s) > 1 && (SUBJECT.test(s) || startsWithVerb(s, true) || (!/^(?:is|are|was|were|has|have|had|will|can|do|does|did)\b/i.test(s) && FINITE.test(s)));

function undash(sentence: string): string {
  const parts = sentence.replace(/(\d) ?[—–] ?(?=\d)/g, "$1-").split(/\s*[—–;]\s*| - /).map((p) => p.trim()).filter(Boolean);
  return parts.slice(1).reduce((out, p) => {
    if (/^[.!?,"”]/.test(p)) return `${out}${p}`;
    if (/[.!?,:]$/.test(out)) return `${out} ${/[.!?]$/.test(out) ? upperFirst(p) : p}`;
    return isClause(p) ? `${out}. ${upperFirst(p)}` : `${out}, ${p}`;
  }, upperFirst(parts[0] ?? ""));
}

function hush(text: string): string {
  let shouted = false;
  return text.replace(/!+\?+!*|\?+!+/g, "?").replace(/!+/g, () => (shouted ? "." : ((shouted = true), "!")));
}

export const UNTELL: readonly ((text: string) => string)[] = [
  (t) => dropEmpty(where("must", bareVerb)(t), EMPTY_WARNING),
  hedgeless,
  (t) => dropEmpty(where("address", ungreet)(t), GREETING_ONLY),
  where("label", unlabel),
  where("dash", undash),
  (t) => (textTells(t).some((x) => x.tell === "exclaim") ? hush(t) : t),
];

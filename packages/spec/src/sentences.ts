/**
 * Sentences and clipping for player-facing text, shared by the pipeline's text
 * pass, the compile step and verify's text checks so they agree on where a
 * sentence ends.
 *
 * A naive split after every full stop breaks "You accused Mr. Finch." into
 * "You accused Mr." and "Finch.", and a clip at the last space leaves "against
 * a" or "the Room of Mr." behind. These helpers know titles, initials,
 * decimals and ellipses, and never leave a dangling word at a cut.
 *
 * Pure string work: deterministic, no locale or clock.
 */

/** Abbreviations whose full stop never ends a sentence: titles and the like ("Mr. Finch", "St. Ives", "vs. the Crab King"). */
const TITLES = new Set(["mr", "mrs", "ms", "mx", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen", "rev", "hon", "fr", "mt", "ft", "vs", "cf", "e.g", "i.e", "approx"]);
/** Abbreviations that end a sentence only when a capitalised word follows ("...and so on, etc. Then go"; "No. 5" but "No. Go home."). */
const SOFT = new Set(["jr", "sr", "etc", "no", "inc", "ltd", "co"]);

/** The word just before index `end` (exclusive), lower-cased, keeping inner dots ("e.g"). */
function wordBefore(text: string, end: number): string {
  let i = end;
  while (i > 0 && /[A-Za-z.]/.test(text[i - 1]!)) i--;
  return text.slice(i, end).replace(/^\.+/, "").toLowerCase();
}

/** Whether the punctuation run text[start..end) followed by whitespace and then `next` ends a sentence. */
function endsSentence(text: string, start: number, next: string): boolean {
  const mark = text.slice(start).match(/^[.!?…]+/)?.[0] ?? "";
  // A sentence starts with a capital, a digit or a quote; "Wait... the door" and "e.g. a key" carry on.
  if (next && /[a-z]/.test(next)) return false;
  if (mark !== ".") return true;
  const w = wordBefore(text, start);
  if (TITLES.has(w)) return false;
  if (SOFT.has(w)) return !/[0-9]/.test(next);
  // A single capital letter is an initial ("J. Finch") only when what comes before it is not part of
  // a name: nothing, an opening bracket or quote, a lower-case word, a title, another initial, or the
  // first word of the sentence ("Find J. Finch"). After a capitalised word inside the sentence it is a
  // label ending the sentence: "Light Beacon A. Then return to Ode."
  if (/^[A-Z]$/.test(text.slice(start - 1, start)) && (start === 1 || /[\s(“"]/.test(text[start - 2]!))) return !isInitial(text, start - 1);
  return true;
}

/** Whether the capital at `at` (followed by a full stop) is an initial rather than a label. */
function isInitial(text: string, at: number): boolean {
  const before = text.slice(0, at).trimEnd();
  if (!before || /[(“"']$/.test(before)) return true;
  const m = /([A-Za-z.]+)$/.exec(before);
  const prev = m?.[1] ?? "";
  if (!prev || /^[a-z]/.test(prev)) return true;
  if (TITLES.has(prev.replace(/\.$/, "").toLowerCase()) || /^[A-Z]\.$/.test(prev)) return true;
  // A capitalised word that starts the sentence is a verb or a greeting, not part of the name.
  const lead = before.slice(0, before.length - prev.length).trimEnd();
  return !lead || /[.!?:;"“]$/.test(lead);
}

/** Split text into sentences, each trimmed and keeping its end mark. */
export function splitSentences(text: string): string[] {
  const s = String(text ?? "");
  const out: string[] = [];
  const re = /[.!?…]+["”’')\]]*(\s+)/g;
  let from = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const end = m.index + m[0].length;
    const next = s[end] ?? "";
    if (!endsSentence(s, m.index, next)) continue;
    const piece = s.slice(from, end - m[1]!.length).trim();
    if (piece) out.push(piece);
    from = end;
  }
  const rest = s.slice(from).trim();
  if (rest) out.push(rest);
  return out;
}

/** The first sentence of a text ("You accused Mr. Finch." from "You accused Mr. Finch. Case closed."). */
export function firstSentence(text: string): string {
  return splitSentences(text)[0] ?? "";
}

/** Words that cannot end a phrase: articles, prepositions, conjunctions, possessives and titles. */
const DANGLING = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "of", "to", "in", "on", "at", "by", "for", "from", "with", "into", "onto",
  "over", "under", "about", "above", "below", "behind", "beyond", "near", "across", "along", "around", "after", "before", "past", "upon",
  "inside", "outside", "beside", "until", "against", "between", "through", "toward", "towards", "without", "within", "as", "than", "that", "which",
  "who", "whose", "whom", "where", "when", "while", "if", "because", "his", "her", "its", "their", "our", "your", "my", "this", "these",
  "those", "be", "is", "are", "was", "were", "will", "can", "could", "would", "should", "must", "not", "no", "very", "only", "just",
  "mr", "mrs", "ms", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen", "sir", "lady", "lord", "captain", "madame", "mister", "miss",
]);

const lastWord = (s: string) => (s.match(/([A-Za-z]+)[^A-Za-z]*$/)?.[1] ?? "").toLowerCase();

/** True when a line ends on a word that cannot end a phrase ("...against a", "the Room of Mr."): it was cut. */
export function endsCutOff(text: string): boolean {
  const t = String(text ?? "").trim();
  if (!t) return false;
  if (/[!?]["”’')]*$/.test(t)) return false;
  const w = lastWord(t.replace(/[.,;:–—-]+$/, ""));
  // A line that ends on a full stop is a finished sentence unless the word before it cannot end one
  // in ordinary speech: "Thank you, Captain.", "Yes, sir.", "I think so.", "The answer is no.",
  // "The cold closes in." are whole; "...at the Room of Mr." and "...against a." are not.
  if (/\.["”’')]*$/.test(t)) return NEVER_LAST.has(w);
  return DANGLING.has(w);
}

/** Words that never end a sentence: articles, prepositions that are not particles, "and/or/but", abbreviated titles. */
const NEVER_LAST = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "of", "to", "at", "from", "with", "into", "onto", "upon", "toward", "towards", "against",
  "between", "than", "whose", "my", "your", "their", "our", "its",
  "mr", "mrs", "ms", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen",
]);


/** Drop trailing dangling words and punctuation: "small kindnesses against a" -> "small kindnesses". */
function trimDangling(s: string): string {
  let t = s.replace(/[\s,;:–—-]+$/, "");
  for (let i = 0; i < 6; i++) {
    const w = lastWord(t);
    if (!w || !DANGLING.has(w) || !/\s/.test(t)) break;
    t = t.replace(/\s*\S+$/, "").replace(/[\s,;:–—-]+$/, "");
  }
  return t;
}

/** Close or remove an opening bracket left unbalanced by a cut: "Give it to Sal (his crew fights" -> "Give it to Sal". */
function balance(s: string, min: number): string {
  const open = s.lastIndexOf("(");
  if (open < 0 || s.indexOf(")", open) >= 0) return s;
  const before = trimDangling(s.slice(0, open));
  if (before.length >= min) return before;
  const comma = s.indexOf(", ", open);
  return `${trimDangling(comma > 0 ? s.slice(0, comma) : s)})`;
}

export interface ClipOptions {
  /** End at the first useful clause: a clause boundary past a quarter of `max` rather than past half (for choice labels). */
  clause?: boolean;
  /**
   * Keep as many of the words as possible: the longer of the whole-sentence and the
   * word-boundary result. For the creator's own words that go into prompts (notes, the intake
   * summary), where losing words matters more than ending on a sentence.
   */
  longest?: boolean;
}

/** Whole sentences are kept only when they fill at least this share of the limit ("Listen." alone is not a clip of a long instruction). */
export const MIN_SENTENCE_SHARE = 0.6;

/**
 * Clip text to `max` characters without cutting a sentence or a word in half.
 * Whole sentences that fit are kept when they fill at least MIN_SENTENCE_SHARE of
 * `max` (with `longest`, whichever result keeps more); otherwise the text is cut at
 * its last clause boundary (comma, semicolon, dash, bracket) in the second
 * half, else at the last whole word; an opening bracket left open is dropped
 * or closed, and trailing articles, prepositions,
 * conjunctions and titles are dropped so the line never ends "against a" or
 * "Mr.".
 */
export function clipText(input: unknown, max: number, opts: ClipOptions = {}): string {
  const s = String(input ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  let kept = "";
  for (const sentence of splitSentences(s)) {
    const next = kept ? `${kept} ${sentence}` : sentence;
    if (next.length > max) break;
    kept = next;
  }
  const words = clipWords(s, max, opts);
  if (opts.longest) return kept.length > words.length ? kept : words;
  return kept && kept.length >= max * MIN_SENTENCE_SHARE ? kept : words;
}

/** Clip at a clause or whole word, with no dangling article, preposition or title. */
function clipWords(s: string, max: number, opts: ClipOptions): string {
  const cut = s.slice(0, max);
  // Mid-word cut: back off to the last space (unless that loses most of the text).
  const atWord = /[A-Za-z0-9]/.test(s[max] ?? "") ? cut.slice(0, Math.max(cut.lastIndexOf(" "), 0)) : cut;
  const base = atWord.length > max * 0.4 ? atWord : cut;
  const clause = Math.max(base.lastIndexOf(", "), base.lastIndexOf("; "), base.lastIndexOf(": "), base.lastIndexOf(" – "), base.lastIndexOf(" — "), base.lastIndexOf(" ("));
  // The words after the last comma are the part the cut broke ("with blunt", "sudden mechanical"): end at the clause before.
  const pick = clause > max * (opts.clause ? 0.25 : 0.5) ? base.slice(0, clause) : base;
  const out = balance(trimDangling(pick), Math.floor(max * 0.3));
  return out || base.replace(/[\s,;:–—-]+$/, "");
}

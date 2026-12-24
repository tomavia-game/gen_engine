const TITLES = new Set(["mr", "mrs", "ms", "mx", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen", "rev", "hon", "fr", "mt", "ft", "vs", "cf", "e.g", "i.e", "approx"]);
const SOFT = new Set(["jr", "sr", "etc", "no", "inc", "ltd", "co"]);

function wordBefore(text: string, end: number): string {
  let i = end;
  while (i > 0 && /[A-Za-z.]/.test(text[i - 1]!)) i--;
  return text.slice(i, end).replace(/^\.+/, "").toLowerCase();
}

function endsSentence(text: string, start: number, next: string): boolean {
  const mark = text.slice(start).match(/^[.!?…]+/)?.[0] ?? "";
  if (next && /[a-z]/.test(next)) return false;
  if (mark !== ".") return true;
  const w = wordBefore(text, start);
  if (TITLES.has(w)) return false;
  if (SOFT.has(w)) return !/[0-9]/.test(next);
  if (/^[A-Z]$/.test(text.slice(start - 1, start)) && (start === 1 || /[\s(“"]/.test(text[start - 2]!))) return !isInitial(text, start - 1);
  return true;
}

function isInitial(text: string, at: number): boolean {
  const before = text.slice(0, at).trimEnd();
  if (!before || /[(“"']$/.test(before)) return true;
  const m = /([A-Za-z.]+)$/.exec(before);
  const prev = m?.[1] ?? "";
  if (!prev || /^[a-z]/.test(prev)) return true;
  if (TITLES.has(prev.replace(/\.$/, "").toLowerCase()) || /^[A-Z]\.$/.test(prev)) return true;
  const lead = before.slice(0, before.length - prev.length).trimEnd();
  return !lead || /[.!?:;"“]$/.test(lead);
}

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

export function firstSentence(text: string): string {
  return splitSentences(text)[0] ?? "";
}

const DANGLING = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "of", "to", "in", "on", "at", "by", "for", "from", "with", "into", "onto",
  "over", "under", "about", "above", "below", "behind", "beyond", "near", "across", "along", "around", "after", "before", "past", "upon",
  "inside", "outside", "beside", "until", "against", "between", "through", "toward", "towards", "without", "within", "as", "than", "that", "which",
  "who", "whose", "whom", "where", "when", "while", "if", "because", "his", "her", "its", "their", "our", "your", "my", "this", "these",
  "those", "be", "is", "are", "was", "were", "will", "can", "could", "would", "should", "must", "not", "no", "very", "only", "just",
  "mr", "mrs", "ms", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen", "sir", "lady", "lord", "captain", "madame", "mister", "miss",
]);

const lastWord = (s: string) => (s.match(/([A-Za-z]+)[^A-Za-z]*$/)?.[1] ?? "").toLowerCase();

export function endsCutOff(text: string): boolean {
  const t = String(text ?? "").trim();
  if (!t) return false;
  if (/[!?]["”’')]*$/.test(t)) return false;
  const w = lastWord(t.replace(/[.,;:–—-]+$/, ""));
  if (/\.["”’')]*$/.test(t)) return NEVER_LAST.has(w);
  return DANGLING.has(w);
}

const NEVER_LAST = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "of", "to", "at", "from", "with", "into", "onto", "upon", "toward", "towards", "against",
  "between", "than", "whose", "my", "your", "their", "our", "its",
  "mr", "mrs", "ms", "dr", "st", "prof", "capt", "sgt", "lt", "col", "gen",
]);

function trimDangling(s: string): string {
  let t = s.replace(/[\s,;:–—-]+$/, "");
  for (let i = 0; i < 6; i++) {
    const w = lastWord(t);
    if (!w || !DANGLING.has(w) || !/\s/.test(t)) break;
    t = t.replace(/\s*\S+$/, "").replace(/[\s,;:–—-]+$/, "");
  }
  return t;
}

function balance(s: string, min: number): string {
  const open = s.lastIndexOf("(");
  if (open < 0 || s.indexOf(")", open) >= 0) return s;
  const before = trimDangling(s.slice(0, open));
  if (before.length >= min) return before;
  const comma = s.indexOf(", ", open);
  return `${trimDangling(comma > 0 ? s.slice(0, comma) : s)})`;
}

export interface ClipOptions {
  clause?: boolean;
  longest?: boolean;
}

export const MIN_SENTENCE_SHARE = 0.6;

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

function clipWords(s: string, max: number, opts: ClipOptions): string {
  const cut = s.slice(0, max);
  const atWord = /[A-Za-z0-9]/.test(s[max] ?? "") ? cut.slice(0, Math.max(cut.lastIndexOf(" "), 0)) : cut;
  const base = atWord.length > max * 0.4 ? atWord : cut;
  const clause = Math.max(base.lastIndexOf(", "), base.lastIndexOf("; "), base.lastIndexOf(": "), base.lastIndexOf(" – "), base.lastIndexOf(" — "), base.lastIndexOf(" ("));
  const pick = clause > max * (opts.clause ? 0.25 : 0.5) ? base.slice(0, clause) : base;
  const out = balance(trimDangling(pick), Math.floor(max * 0.3));
  return out || base.replace(/[\s,;:–—-]+$/, "");
}

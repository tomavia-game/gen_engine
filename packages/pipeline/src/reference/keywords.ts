/**
 * Keywords of a creator's request and the concept line a reference card is embedded from.
 *
 * Both end up in a ReferenceCard, which must never carry a name (reference.ts in @gen/spec).
 * So a keyword is a lowercase content word of the request: stopwords go, a word written with a
 * capital in the middle of a sentence goes (that is how a name is written), and every word of a
 * protected name (@gen/design names.ts) goes. The concept line is assembled here from axis
 * option ids and those keywords only, never from a model's prose.
 */
import { findProtectedNames } from "@gen/design";

/** Most keywords kept per request. */
export const MAX_KEYWORDS = 16;

/**
 * Function words, request filler ("make me a game where...") and words every game request
 * shares. Kept small and plain: a missed stopword costs a little similarity, never a leak.
 */
const STOPWORDS = new Set(
  (
    "a an the and or but nor so yet for of to in on at by from with without into onto out over under up down off about " +
    "above below across after before behind between beyond through during until upon within along around against among " +
    "is are was were be been being am do does did done doing have has had having will would shall should can could may might must " +
    "i me my mine we us our ours you your yours he him his she her hers it its they them their theirs this that these those " +
    "who whom whose which what where when why how there here then than too very just also only even still really quite " +
    "some any all each every both few more most other such own same no not nothing none one ones lot lots bit " +
    "make makes made making create creates build want wants wanted like likes would please let lets need needs get gets got " +
    "game games video play plays played player players playing gameplay kind sort type style thing things stuff " +
    "something someone somewhere anything everything way ways where while whilst much many well good great nice cool fun awesome " +
    "new level levels stage stages world worlds feel feels feeling vibe vibes idea ideas maybe kinda sorta yes think imagine " +
    "if else because since though although unless whether as like into onto per via etc"
  ).split(/\s+/),
);

/** Words of the request: [text, wasCapitalised, startsSentence]. */
function words(text: string): { w: string; cap: boolean; first: boolean }[] {
  const out: { w: string; cap: boolean; first: boolean }[] = [];
  let first = true;
  // Letters (with accents stripped) and digits make a word; sentence ends reset `first`.
  const norm = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  for (const m of norm.matchAll(/[A-Za-z0-9]+|[.!?;:\n]+/g)) {
    const tok = m[0];
    if (/^[.!?;:\n]+$/.test(tok)) {
      first = true;
      continue;
    }
    out.push({ w: tok, cap: /^[A-Z]/.test(tok), first });
    first = false;
  }
  return out;
}

/** Every lowercase word of every protected name found in the text. */
function protectedWords(text: string): Set<string> {
  const out = new Set<string>();
  for (const name of findProtectedNames(text)) for (const w of name.toLowerCase().split(/[^a-z0-9]+/)) if (w) out.add(w);
  return out;
}

/**
 * Lowercase content words of the creator's request, in order of first use, without
 * duplicates, at most MAX_KEYWORDS. Dropped: stopwords, words shorter than three letters,
 * numbers, words capitalised in the middle of a sentence (and a sentence-initial word
 * that is also written capitalised mid-sentence elsewhere), and every word of a protected name.
 */
export function keywordsOf(text: string, max = MAX_KEYWORDS): string[] {
  if (!text) return [];
  const ws = words(text);
  const blocked = protectedWords(text);
  const named = new Set(ws.filter((x) => x.cap && !x.first).map((x) => x.w.toLowerCase()));
  const out: string[] = [];
  for (const x of ws) {
    const w = x.w.toLowerCase();
    if (w.length < 3 || /^\d+$/.test(w) || STOPWORDS.has(w) || blocked.has(w) || named.has(w)) continue;
    if (!out.includes(w)) out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

/** Light stemming: lowercase, a plural -s dropped ("slimes" -> "slime", "berries" -> "berry"). */
export function stem(w: string): string {
  const s = w.toLowerCase();
  if (s.length > 4 && s.endsWith("ies")) return `${s.slice(0, -3)}y`;
  if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss") && !s.endsWith("us")) return s.slice(0, -1);
  return s;
}

/** Keep only keywords that are not a word of any of these names (compared after light stemming). */
export function withoutNames(keywords: string[], names: Iterable<string>): string[] {
  const block = new Set<string>();
  for (const n of names) for (const w of n.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/)) if (w.length >= 3) block.add(stem(w));
  return keywords.filter((k) => !block.has(stem(k)));
}

/** The axes the concept line names, in this order. */
const CONCEPT_AXES = ["genre", "secondary", "combat", "structure", "progression", "tone"] as const;

const idWords = (id: string) => id.replace(/_/g, " ");

/**
 * One line describing what a game is, from axis option ids and keywords only (this is what
 * the embedding is made from). Same input, same line.
 */
export function conceptLine(what: { kind: "regional" | "open"; view: string; family: string; axes: Record<string, string>; keywords: string[] }): string {
  const head = what.kind === "open" ? `open world ${what.family ? idWords(what.family) : "core"} game seen from the ${what.view}` : `regional game seen from the ${what.view}`;
  const parts = CONCEPT_AXES.filter((a) => what.axes[a]).map((a) => `${a === "secondary" ? "also" : a} ${idWords(what.axes[a]!)}`);
  const kw = what.keywords.length ? `: ${what.keywords.join(" ")}` : "";
  return `${head}${parts.length ? `; ${parts.join("; ")}` : ""}${kw}`;
}

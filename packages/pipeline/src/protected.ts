/**
 * Protected-name pass: every player-facing string of a compiled spec is run
 * through the protected-names check, and hits are renamed consistently (the
 * same name always becomes the same invented word, preserving capitalisation).
 */
import type { GameSpec } from "@gen/spec";
import { CASE_SENSITIVE_NAMES, COMMON_PHRASE_NAMES, findProtectedNames, standsAlone } from "@gen/design";
import { hash } from "./util/text";

/** Keys whose string values are player-facing or feed image prompts. Ids and refs are never touched. */
const TEXT_KEYS = new Set([
  "title", "tagline", "synopsis", "tone", "name", "text", "desc", "intro", "defeat", "bark", "role", "personality",
  "voice", "wants", "tags", "loop", "fantasy", "twist",
]);

const ON = ["br", "c", "d", "f", "g", "h", "k", "l", "m", "n", "p", "r", "s", "t", "th", "v", "w", "z", "st", "gr", "pl", "tr"];
const NU = ["a", "e", "i", "o", "u", "ae", "ia", "ou", "ei"];
const CO = ["n", "r", "l", "s", "th", "m", "ck", "nd", "rn", "x", "ll", "v"];

/** Deterministic pronounceable replacement with roughly the same word count. */
export function inventName(original: string): string {
  const parts = original.split(/[\s-]+/).filter(Boolean);
  return parts
    .map((p, i) => {
      const h = hash(`${original}#${i}`);
      const syl = 1 + (h % 2) + (p.length > 6 ? 1 : 0);
      let w = "";
      for (let k = 0; k < syl; k++) w += ON[(h >>> (k * 5)) % ON.length]! + NU[(h >>> (k * 7 + 3)) % NU.length]!;
      w += CO[(h >>> 11) % CO.length]!;
      const capital = /^[A-Z]/.test(p);
      return capital ? w[0]!.toUpperCase() + w.slice(1) : w;
    })
    .join(" ");
}

export interface RenameResult {
  spec: GameSpec;
  renamed: { from: string; to: string; path: string }[];
}

/** Regex matching a protected name in running text, tolerant of case (unless the name is case-sensitive) and separators. */
export function nameRegex(name: string): RegExp {
  const parts = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`(?<![\\p{L}\\p{N}])${parts.join("[^\\p{L}\\p{N}]*")}(?![\\p{L}\\p{N}])`, CASE_SENSITIVE_NAMES.includes(name) ? "gu" : "giu");
}

/** The stand-in for a protected name: the plain one an ordinary phrase has ("Autumn Moon"), else an invented one. */
export function standIn(name: string): string {
  return COMMON_PHRASE_NAMES[name] ?? inventName(name);
}

/**
 * Replace a protected name in a string. An ordinary-phrase title is replaced
 * only where it stands as a name of its own, the same test the finder uses, so
 * "Harvest Moon Stag" keeps its words.
 */
function replaceName(s: string, name: string, to: string): string {
  if (!(name in COMMON_PHRASE_NAMES)) return s.replace(nameRegex(name), to);
  return s.replace(nameRegex(name), (m: string, index: number) => (standsAlone(s, index, m.length) ? to : m));
}

/** Replace every protected name in a string with its stand-in. */
export function scrubText(s: string, find: (t: string) => string[] = findProtectedNames): string {
  return find(s).reduce((acc, n) => replaceName(acc, n, standIn(n)), s);
}

export function renameProtected(spec: GameSpec, find: (t: string) => string[] = findProtectedNames): RenameResult {
  const renamed: RenameResult["renamed"] = [];
  const map = new Map<string, string>();
  const replaceIn = (s: string, path: string): string => {
    const hits = find(s);
    if (!hits.length) return s;
    let out = s;
    for (const h of hits.sort((a, b) => b.length - a.length)) {
      const key = h.toLowerCase();
      if (!map.has(key)) map.set(key, standIn(h));
      const to = map.get(key)!;
      out = replaceName(out, h, to);
      renamed.push({ from: h, to, path });
    }
    return out;
  };
  const walk = (node: unknown, path: string): unknown => {
    if (Array.isArray(node)) return node.map((x, i) => walk(x, `${path}[${i}]`));
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) {
        const p = path ? `${path}.${k}` : k;
        // A bystander's `lines` (L1) are player-facing strings in an array.
        if (k === "lines" && Array.isArray(v)) out[k] = v.map((x, i) => (typeof x === "string" ? replaceIn(x, `${p}[${i}]`) : walk(x, `${p}[${i}]`)));
        else out[k] = typeof v === "string" && TEXT_KEYS.has(k) ? replaceIn(v, p) : typeof v === "string" ? v : walk(v, p);
      }
      return out;
    }
    return node;
  };
  // text.intro is a string array of player-facing lines.
  const next = walk(spec, "") as GameSpec;
  next.text = { ...next.text, intro: next.text.intro.map((l, i) => replaceIn(l, `text.intro[${i}]`)) };
  return { spec: next, renamed };
}

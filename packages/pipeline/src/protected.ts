/**
 * Protected-name pass: every player-facing string of a compiled spec is run
 * through the protected-names check, and hits are renamed consistently (the
 * same name always becomes the same invented word, preserving capitalisation).
 */
import type { GameSpec } from "@gen/spec";
import { CASE_SENSITIVE_NAMES, COMMON_PHRASE_NAMES, findProtectedNames } from "@gen/design";
import { hash } from "./util/text";

/** Keys whose string values are player-facing or feed image prompts. Ids and refs are never touched. */
const TEXT_KEYS = new Set([
  "title", "tagline", "synopsis", "tone", "name", "text", "desc", "intro", "defeat", "bark", "role", "personality",
  "voice", "wants", "tags", "loop", "fantasy", "twist", "goal",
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

/** Replace a protected name in a string, wherever it stands. */
function replaceName(s: string, name: string, to: string): string {
  return s.replace(nameRegex(name), to);
}

/** Replace every protected name in a string with its stand-in. */
export function scrubText(s: string, find: (t: string) => string[] = findProtectedNames): string {
  // Every place any found name stands, in the text as it was given: replacing one name at a time, in the order
  // found, left a fragment when two names overlap or run into each other ("<A> <B> shell" with both "<A> <B>" and
  // "<B> shell" listed kept a word of the second). Overlapping and touching stretches are replaced as one, by the
  // stand-in of the longest name in them, so no word of any listed name is left.
  const spans: { from: number; to: number; name: string }[] = [];
  for (const name of find(s)) for (const m of s.matchAll(nameRegex(name))) spans.push({ from: m.index, to: m.index + m[0].length, name });
  if (!spans.length) return s;
  spans.sort((x, y) => x.from - y.from || y.to - x.to);
  const merged: typeof spans = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp.from <= last.to) {
      if (sp.name.length > last.name.length) last.name = sp.name;
      last.to = Math.max(last.to, sp.to);
    } else merged.push({ ...sp });
  }
  let out = "", at = 0;
  for (const sp of merged) {
    out += s.slice(at, sp.from) + standIn(sp.name);
    at = sp.to;
  }
  return out + s.slice(at);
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

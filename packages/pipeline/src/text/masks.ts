import { splitSentences } from "@gen/spec";

export interface Mask {
  hide(text: string): string;
  show(text: string): string;
  nameOf(token: string): string;
}

export const TOKEN = "Nq\\d+q";

export function maskOf(names: readonly string[]): Mask {
  const ordered = names.filter((n) => /[A-Za-z]/.test(n)).sort((a, b) => b.length - a.length);
  const nameOf = (token: string) => ordered[Number(/\d+/.exec(token)?.[0] ?? -1)] ?? "";
  return {
    hide: (text) => ordered.reduce((t, n, i) => (t.includes(n) ? t.split(n).join(`Nq${i}q`) : t), text),
    show: (text) => text.replace(new RegExp(TOKEN, "g"), (t) => nameOf(t)),
    nameOf,
  };
}

export const upperFirst = (s: string) => s.replace(/^(["“'‘(]*)([a-z])/, (_m, q: string, c: string) => `${q}${c.toUpperCase()}`);

export const eachSentence = (text: string, change: (sentence: string) => string) => splitSentences(text).map(change).filter(Boolean).join(" ");

const STRANDED = /^(?:it|its|they|them|he|she|this|these|those|there)\b/i;
export const strands = (parts: readonly string[], dropped: number) => STRANDED.test(parts[dropped + 1] ?? "");

export function startAfresh(parts: readonly string[], dropped: number): string[] {
  const rest = parts.filter((_, k) => k !== dropped);
  return dropped === 0 && rest.length ? [upperFirst(rest[0]!.replace(/^(?:(?:then|and|but|so|also),? )+(?=\S)/i, "")), ...rest.slice(1)] : rest;
}

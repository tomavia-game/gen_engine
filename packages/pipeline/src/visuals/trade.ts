import type { Asset } from "@gen/spec";
import { lookHead } from "../assets/cardhero";
import { assetNature, needNature } from "./kind";
import { TRADES } from "../assets/trade";

export { TRADES };

const GROUP_OF = new Map<string, number>();
TRADES.forEach((g, i) => g.forEach((w) => GROUP_OF.set(w, i)));

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];
const tradeGroup = (w: string): number | undefined => GROUP_OF.get(w) ?? GROUP_OF.get(w.replace(/s$/, ""));

export const isPersonSlot = (key: string): boolean => key === "player" || key.startsWith("npc:") || key.startsWith("ped:");

export function lookTrade(text: string): string | undefined {
  let phrase = (text.split(/[,;.]/)[0] ?? "").toLowerCase();
  for (let i = 0; i < 6; i++) {
    const head = lookHead(phrase);
    if (!head) return undefined;
    if (tradeGroup(head) !== undefined) return head;
    const at = phrase.lastIndexOf(head);
    phrase = phrase.slice(0, at);
  }
  return undefined;
}

export function tradeMismatch(key: string, text: string, a: Asset | undefined): string | undefined {
  if (!a || !isPersonSlot(key)) return undefined;
  const own = text.replace(/^[^:,]{1,40}:\s*/, "");
  const head = lookTrade(own);
  if (!head) return undefined;
  const want = tradeGroup(head)!;
  const nature = needNature(own);
  if ((nature && nature.k !== "human") || assetNature(a)?.k !== "human") return undefined;
  const one = GROUP_OF.has(head) ? head : head.replace(/s$/, "");
  const named = [...words(a.name), ...a.tags.flatMap(words)];
  const got = new Set(named.map(tradeGroup).filter((g): g is number => g !== undefined));
  if (!got.size || got.has(want)) return undefined;
  const all = new Set([...named, ...words(a.desc ?? ""), ...a.roles.flatMap(words)]);
  if (all.has(head) || all.has(one)) return undefined;
  return `${/^[aeiou]/.test(one) ? "an" : "a"} ${one} drawn by ${a.name}`;
}

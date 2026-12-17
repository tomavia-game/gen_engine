/**
 * A person of the wrong trade (stream B, round B study): a hero written as a young librarian was drawn by the
 * library's Chef Hero, a shepherd by a cook. Both are people, so the judge of kind (kind.ts, the picker's
 * assets/kind.ts first) rightly has no opinion; this is the plan's own look layer, and its verdict is `poor`
 * (a fit, not a kind), so `kind.agree.test.ts` is untouched.
 *
 * The rule, for a person slot (the hero, a named character, a passer-by): the look's first phrase names a trade in
 * `TRADES` (`lookTrade`: its head noun by cardhero.ts `lookHead`, "young human librarian, green cardigan" is a
 * librarian, or the nearest trade word before the head, "small shepherd child"); the picked asset is a person (kind.ts `assetNature`) whose name or tags name a trade; none of the
 * asset's trades is in the asked one's group, and the asset's name, tags and description never say the asked word.
 * It never fires when the look names no trade ("stout older woman" asks only for a woman) or the asset names none
 * (a generic villager stands for any trade).
 *
 * Why a closed table and not the library's tags: a character's tags mix trades with places, colours, moods and
 * eras ("library", "green", "cheerful", "1930s"), and a role tag says what an asset does in play ("merchant",
 * "guard"), not always its trade. Which words are trades, and which trades may stand for each other, is a
 * judgement; it sits in one table (assets/trade.ts, which the picker reads too since #273), so it is read and
 * argued with in one place.
 */
import type { Asset } from "@gen/spec";
import { lookHead } from "../assets/cardhero";
import { assetNature, needNature } from "./kind";
import { TRADES } from "../assets/trade";

export { TRADES };

const GROUP_OF = new Map<string, number>();
TRADES.forEach((g, i) => g.forEach((w) => GROUP_OF.set(w, i)));

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];
const tradeGroup = (w: string): number | undefined => GROUP_OF.get(w) ?? GROUP_OF.get(w.replace(/s$/, ""));

/** The slots that show one person: the hero, a named character, a passer-by. */
export const isPersonSlot = (key: string): boolean => key === "player" || key.startsWith("npc:") || key.startsWith("ped:");

/**
 * The trade the look's first phrase asks for: its head noun (cardhero.ts `lookHead`) when that is a trade, else the
 * nearest trade word before it in the same phrase ("small shepherd child" asks for a shepherd; "woman in a chef's
 * coat" asks for nothing, the phrase ending at "in").
 */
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

/**
 * Why a person's picked asset is of another trade than the look asks ("a librarian drawn by Chef Hero"), or
 * undefined. `text` is the slot's look text (an NPC's carries its role after the tags; only the first phrase counts).
 */
export function tradeMismatch(key: string, text: string, a: Asset | undefined): string | undefined {
  if (!a || !isPersonSlot(key)) return undefined;
  const own = text.replace(/^[^:,]{1,40}:\s*/, "");
  const head = lookTrade(own);
  if (!head) return undefined;
  const want = tradeGroup(head)!;
  // A trade word heads a person; the look may still say "robot chef" (then kind.ts judges it, not this).
  const nature = needNature(own);
  if ((nature && nature.k !== "human") || assetNature(a)?.k !== "human") return undefined;
  const one = GROUP_OF.has(head) ? head : head.replace(/s$/, "");
  const named = [...words(a.name), ...a.tags.flatMap(words)];
  const got = new Set(named.map(tradeGroup).filter((g): g is number => g !== undefined));
  if (!got.size || got.has(want)) return undefined;
  // The asset says the asked word anywhere (its description included): it is that trade, whatever else it names.
  const all = new Set([...named, ...words(a.desc ?? ""), ...a.roles.flatMap(words)]);
  if (all.has(head) || all.has(one)) return undefined;
  return `${/^[aeiou]/.test(one) ? "an" : "a"} ${one} drawn by ${a.name}`;
}

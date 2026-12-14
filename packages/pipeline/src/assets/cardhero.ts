/**
 * Whether a library character may stand for the hero on the title card (issue #63).
 *
 * The card used to describe the hero as the offline pick for its look tags whenever that pick's text score
 * was not "poor": an inspector in a long coat was drawn as the aviator girl with goggles and a wrench (they
 * share "scarf" and "cap"), a young woman librarian as the courier in a red jacket, a straw scarecrow as a
 * farm girl. A text score says how many words match; it does not say the asset is the same thing.
 *
 * A pick is a reference only when it is the right kind (visuals/kind.ts: a scarecrow is not a person; the
 * figure check: not another species or sex) AND it names what the look tags say the hero is: the head noun of
 * the tags' first phrase ("slim human inspector, long grey coat" is an inspector). A head that only says
 * "a person" (man, girl, child...) asks nothing more than the figure check. Otherwise the card is drawn from
 * the look tags alone, which is what the hero's custom sprite is drawn from too.
 */
import type { Asset } from "@gen/spec";
import { wrongKind, type KindContext } from "../visuals/kind";
import { figureOf, fitsFigure } from "./figure";

/** Heads that name only a person (the figure check already holds species and sex). */
export const GENERIC = new Set([
  "person", "human", "man", "woman", "men", "women", "girl", "boy", "kid", "child", "teen", "teenager", "lady", "guy", "lad", "lass",
  "youth", "adult", "figure", "character", "hero", "heroine", "protagonist", "someone", "people", "gentleman", "fellow",
]);
/** Words that end the head phrase: what follows is clothing, a companion or a place. */
const STOP = new Set(["in", "with", "wearing", "holding", "carrying", "of", "on", "at", "from", "who", "and", "riding", "under", "inside", "dressed"]);

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];

/** The head noun of the look tags: the last word of the first phrase, before any "in", "with"... */
export function lookHead(tags: string): string | undefined {
  const first = tags.split(/[,;.]/)[0] ?? "";
  const w = words(first);
  const stop = w.findIndex((x, i) => i > 0 && STOP.has(x));
  const head = (stop > 0 ? w.slice(0, stop) : w).pop();
  return head && !STOP.has(head) ? head : undefined;
}

/** The check without a spec: nature, sex and law only (the setting checks need the game's words). */
const BRIEF_CONTEXT: KindContext = { modern: false, scifi: true, vehicles: new Map(), sameCharacter: new Map() };

/** Why a library character cannot be the card's hero for these look tags, or undefined when it can. */
export function cardHeroMismatch(tags: string, a: Asset): string | undefined {
  const why = wrongKind({ key: "player", kind: "character", text: tags }, a, BRIEF_CONTEXT);
  if (why) return why;
  const fig = figureOf(tags);
  if (!fitsFigure(a, fig)) return "another species or sex";
  const head = lookHead(tags);
  if (!head || GENERIC.has(head)) return undefined;
  const have = new Set([...words(a.name), ...words(a.desc), ...a.tags.flatMap(words), ...a.roles.flatMap(words)]);
  const forms = [head, head.replace(/s$/, ""), `${head}s`];
  if (forms.some((f) => have.has(f))) return undefined;
  // "tabby" heads a cat: an asset of the same species names the hero well enough.
  const sp = figureOf(head).species;
  if (sp && sp !== "human" && fitsFigure(a, { species: sp })) return undefined;
  return `does not name the hero's "${head}"`;
}

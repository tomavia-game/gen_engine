import type { Asset } from "@gen/spec";
import { wrongKind, type KindContext } from "../visuals/kind";
import { figureOf, fitsFigure } from "./figure";

export const GENERIC = new Set([
  "person", "human", "man", "woman", "men", "women", "girl", "boy", "kid", "child", "teen", "teenager", "lady", "guy", "lad", "lass",
  "youth", "adult", "figure", "character", "hero", "heroine", "protagonist", "someone", "people", "gentleman", "fellow",
]);
const STOP = new Set(["in", "with", "wearing", "holding", "carrying", "of", "on", "at", "from", "who", "and", "riding", "under", "inside", "dressed"]);

const words = (text: string): string[] => text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z]+/g) ?? [];

export function lookHead(tags: string): string | undefined {
  const first = tags.split(/[,;.]/)[0] ?? "";
  const w = words(first);
  const stop = w.findIndex((x, i) => i > 0 && STOP.has(x));
  const head = (stop > 0 ? w.slice(0, stop) : w).pop();
  return head && !STOP.has(head) ? head : undefined;
}

const BRIEF_CONTEXT: KindContext = { modern: false, scifi: true, vehicles: new Map(), sameCharacter: new Map() };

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
  const sp = figureOf(head).species;
  if (sp && sp !== "human" && fitsFigure(a, { species: sp })) return undefined;
  return `does not name the hero's "${head}"`;
}

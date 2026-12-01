/**
 * The link between pattern cards and the human-readable research notes in
 * docs/design/reference-games.md. Each game named in a card's `learnedFrom`
 * has a `### <game>` section there whose `Cards:` line lists those cards.
 */
import { PATTERN_CARDS } from "./patterns";

/** Reference game name to the ids of the cards that cite it, in card order. */
export function referenceIndex(): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const c of PATTERN_CARDS) {
    for (const g of c.learnedFrom) {
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(c.id);
    }
  }
  return m;
}

export const cardsLine = (ids: readonly string[]) => `Cards: ${ids.map((id) => `\`${id}\``).join(", ")}`;

/**
 * Rewrite every `Cards:` line in the notes from the card data. Returns the new
 * text and any games cited by cards that have no section.
 */
export function syncReferenceDoc(doc: string): { text: string; missing: string[] } {
  const index = referenceIndex();
  const seen = new Set<string>();
  let current = "";
  const lines = doc.split("\n").map((line) => {
    const h = /^### (.+)$/.exec(line);
    if (h) {
      current = h[1]!.trim();
      seen.add(current);
      return line;
    }
    if (line.startsWith("Cards:") && current) return cardsLine(index.get(current) ?? []);
    return line;
  });
  return { text: lines.join("\n"), missing: [...index.keys()].filter((g) => !seen.has(g)) };
}

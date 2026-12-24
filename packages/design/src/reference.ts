import { PATTERN_CARDS } from "./patterns";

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

/** Tag and id helpers: tags come from the taxonomy, so no vision model is needed. */

const STOP = new Set(["a", "an", "the", "of", "with", "and", "or", "in", "on", "to", "for", "its", "it", "is", "at", "by", "from", "as", "that", "this", "very", "small", "big", "same", "into", "one", "two", "three", "four", "five", "little", "his", "her", "their", "used", "like", "made", "shaped", "full", "few", "some", "under", "over", "near", "top"]);

export const COLOR_WORDS = ["red", "orange", "yellow", "gold", "golden", "green", "teal", "cyan", "blue", "purple", "violet", "pink", "white", "black", "grey", "gray", "brown", "silver", "bronze", "brass", "copper", "pale", "dark", "glowing", "rainbow", "crimson", "amber", "turquoise"];

export const slug = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export const words = (s: string) => s.toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

export function colorsIn(s: string): string[] {
  const w = new Set(words(s));
  return COLOR_WORDS.filter((c) => w.has(c)).map((c) => (c === "gray" ? "grey" : c === "golden" ? "gold" : c));
}

/**
 * Builds 8 to 15 lowercase tags from groups in priority order. Each group is
 * taken whole before the next one starts, so the important words survive the cap.
 */
export function makeTags(groups: (string | undefined)[][], fallback: string[] = ["storybook", "painted", "hand painted", "game art", "sprite"]): string[] {
  const out: string[] = [];
  const add = (t: string | undefined) => {
    if (!t) return;
    const v = t.toLowerCase().replace(/_/g, " ").trim();
    if (v && !out.includes(v) && out.length < 15) out.push(v);
  };
  for (const g of groups) for (const t of g) add(t);
  for (const f of fallback) if (out.length < 8) add(f);
  return out;
}

/** Splits "name: description" entries. */
export function splitEntry(s: string): { name: string; desc: string; color?: string } {
  const m = s.match(/@(#[0-9a-fA-F]{6})\s*$/);
  const body = m ? s.slice(0, m.index).trim() : s;
  const i = body.indexOf(":");
  const name = i < 0 ? body : body.slice(0, i).trim();
  const desc = i < 0 ? body : body.slice(i + 1).trim();
  return { name, desc, color: m?.[1].toLowerCase() };
}

export const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** Makes ids unique by appending _2, _3... */
export function uniqueIds() {
  const seen = new Map<string, number>();
  return (id: string) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return n === 1 ? id : `${id}_${n}`;
  };
}

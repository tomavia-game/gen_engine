/**
 * Region banners that repeat the region's name (#145). The HUD shows the region's name in large
 * type and its `intro` under it; an intro written as "<Name>: <what to do>" shows the name twice
 * ("QUILLBY TOWN" over "QUILLBY TOWN: TALK TO MAREN ..."). The leading name and its colon or dash
 * go, and the rest keeps its words. An intro that is only the name is left as it is: dropping it
 * changes what every reference game shows and is its own change.
 */
import { splitSentences, type GameSpec } from "@gen/spec";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function clipBanner(name: string, line: string, max: number): string {
  if (line.length <= max) return line;
  let out = "";
  for (const s of splitSentences(line)) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out.length > name.length + 1) return out;
  const cut = line.slice(0, max);
  const clause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "));
  return clause > name.length + 2 ? line.slice(0, clause) : name;
}

export function stripBannerNames(spec: GameSpec, fix: (msg: string) => void): void {
  for (const r of spec.regions) {
    if (!r.intro || !r.name) continue;
    const name = r.name.replace(/^the\s+/i, "");
    const m = new RegExp(`^\\s*(?:the\\s+)?${esc(name)}\\s*[:\\-–—]\\s*(.+)$`, "i").exec(r.intro);
    if (!m || !m[1]!.trim()) continue;
    const rest = m[1]!.trim();
    r.intro = rest[0]!.toUpperCase() + rest.slice(1);
    fix(`region ${r.id}: banner no longer repeats the name shown above it`);
  }
}

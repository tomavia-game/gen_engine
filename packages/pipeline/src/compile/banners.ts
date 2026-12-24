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

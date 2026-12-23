import type { GameSpec } from "@gen/spec";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

/** Small Markdown helpers for the study reports. */

/** One table cell: no pipes or newlines, trimmed to `max` characters. */
export function cell(v: unknown, max = 160): string {
  const s = v === undefined || v === null ? "" : typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v);
  const one = s.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

export function table(head: string[], rows: unknown[][], max = 160): string {
  if (!rows.length) return "_(none)_\n";
  return [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map((c) => cell(c, max)).join(" | ")} |`)].join("\n") + "\n";
}

export const code = (text: string) => "```\n" + text.replace(/```/g, "'''") + "\n```\n";

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Seconds as m:ss. */
export function mmss(s: number): string {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** Absolute base URL for metadata (Open Graph needs absolute image URLs). */
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}

export const IS_MOCK = process.env.NEXT_PUBLIC_MOCK_API === "1";

export function viewLabel(view: "side" | "top", open = false): string {
  if (open) return "Open world";
  return view === "side" ? "Side-scroller" : "Top-down";
}

const DIFFICULTY_LABEL: Record<string, string> = { relaxed: "Relaxed", standard: "Balanced", tough: "Tough" };

/** The difficulty a game was made and playtested for, as the design sheet names it; nothing for older games. */
export function difficultyLabel(difficulty: string | undefined): string | undefined {
  return difficulty ? DIFFICULTY_LABEL[difficulty] : undefined;
}

/** "3 hours ago" without a date library. */
export function timeAgo(ts: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

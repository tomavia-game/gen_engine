/**
 * How eval numbers are written on the site. Every value is formatted from its metric's `unit`,
 * so a metric added later by a suite reads correctly without code here knowing it.
 */
import type { MetricDef, Stat } from "@gen/evals/record";

export type Unit = MetricDef["unit"];

const trim = (s: string) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);

/** Two significant digits for small values, so $0.00042 does not print as $0.00. */
function sig(v: number, digits: number): string {
  if (v === 0) return "0";
  return trim(v.toPrecision(digits));
}

export function formatUsd(v: number): string {
  const a = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (a === 0) return "$0";
  if (a >= 100) return `${sign}$${Math.round(a).toLocaleString("en-US")}`;
  if (a >= 1) return `${sign}$${a.toFixed(2)}`;
  if (a >= 0.01) return `${sign}$${a.toFixed(3)}`;
  return `${sign}$${sig(a, 2)}`;
}

export function formatSeconds(v: number): string {
  if (v < 10) return `${trim(v.toFixed(1))} s`;
  if (v < 120) return `${Math.round(v)} s`;
  const min = v / 60;
  if (min < 60) return `${trim(min.toFixed(1))} min`;
  return `${trim((min / 60).toFixed(1))} h`;
}

export function formatShare(v: number): string {
  const pct = v * 100;
  if (pct !== 0 && Math.abs(pct) < 10 && Math.round(pct) !== pct) return `${trim(pct.toFixed(1))}%`;
  return `${Math.round(pct)}%`;
}

export function formatCount(v: number): string {
  if (Number.isInteger(v)) return v.toLocaleString("en-US");
  if (Math.abs(v) < 1) return trim(v.toFixed(2));
  if (Math.abs(v) < 100) return trim(v.toFixed(1));
  return Math.round(v).toLocaleString("en-US");
}

export function formatBytes(v: number): string {
  if (v < 1000) return `${Math.round(v)} B`;
  if (v < 1e6) return `${trim((v / 1000).toFixed(1))} kB`;
  return `${trim((v / 1e6).toFixed(1))} MB`;
}

export function formatValue(v: number, unit: Unit): string {
  if (!Number.isFinite(v)) return "–";
  switch (unit) {
    case "usd":
      return formatUsd(v);
    case "seconds":
      return formatSeconds(v);
    case "share":
      return formatShare(v);
    case "count":
      return formatCount(v);
    case "bytes":
      return formatBytes(v);
    case "score":
      return v.toFixed(2);
    case "ratio":
      return Math.abs(v) >= 10 ? formatCount(v) : Math.abs(v) < 0.1 && v !== 0 ? sig(v, 2) : v.toFixed(2);
  }
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** "14 Dec 2026", from an ISO date, in UTC so a build in any time zone prints the same. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const shortCommit = (c: string) => c.slice(0, 7);

/** What direction wins, in words, for table headers and the method page. */
export function betterWords(better: MetricDef["better"]): string {
  return better === "lower" ? "lower is better" : better === "higher" ? "higher is better" : "not ranked";
}

export const UNIT_WORDS: Record<Unit, string> = {
  usd: "US dollars",
  seconds: "seconds",
  share: "share of items, shown as a percentage",
  count: "count",
  score: "score",
  bytes: "bytes",
  ratio: "ratio",
};

/** A rank as the leaderboards print it: "3", or "=3" when the row shares its rank with another. */
export const rankText = (rank: number, tied: boolean) => `${tied ? "=" : ""}${rank}`;

/** A place as the model page prints it: "=2nd of 7", or "not ranked: fewer than three repetitions". */
export function placeText(place: { rank: number; tied: boolean; of: number } | { reason: string }): string {
  return "reason" in place ? `not ranked: ${place.reason}` : `${place.tied ? "=" : ""}${ordinal(place.rank)} of ${place.of}`;
}

/** The spread across repetitions in words: "0.4 to 0.6 across 3 repetitions"; null for files written before it was recorded. */
export function spreadText(s: Stat, unit: Unit): string | null {
  if (s.reps === undefined || s.repMin === undefined || s.repMax === undefined) return null;
  if (s.reps === 1) return `${formatValue(s.repMin, unit)} in 1 repetition`;
  // Equal once rounded for display: "$0.0012 to $0.0012" would only look like a typo.
  if (formatValue(s.repMin, unit) === formatValue(s.repMax, unit)) return `${formatValue(s.repMin, unit)} in all ${s.reps} repetitions`;
  return `${formatValue(s.repMin, unit)} to ${formatValue(s.repMax, unit)} across ${s.reps} repetitions`;
}

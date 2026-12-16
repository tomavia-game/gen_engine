/** Pure assembly for a suite page: which charts to draw, flags and tallies as tables, items in order, scope blocks. */
import type { EvalItem, EvalRun, IndexEntry, MetricDef, Stat, SuiteInfo } from "@gen/evals/record";
import { itemView } from "@gen/evals/catalogue";
import { COMMON_SCOPE, commonItems, comparedRuns } from "@gen/evals/common";
import { FLAG_LABELS, TALLY_LABELS } from "./labels";

export interface ChartPicks {
  /** Dollars across, a validity, complexity or judged metric up. */
  scatter?: { x: MetricDef; y: MetricDef };
  /** Seconds as bars. */
  seconds?: MetricDef;
}

const Y_PREFERENCE = ["validity", "complexity", "judged"] as const;

export function chartPicks(reported: MetricDef[]): ChartPicks {
  const x = reported.find((m) => m.id === "usd") ?? reported.find((m) => m.unit === "usd");
  let y: MetricDef | undefined;
  for (const c of Y_PREFERENCE) {
    y = reported.find((m) => m.category === c && m.better !== "none");
    if (y) break;
  }
  const seconds = reported.find((m) => m.id === "seconds") ?? reported.find((m) => m.unit === "seconds");
  return { ...(x && y ? { scatter: { x, y } } : {}), ...(seconds ? { seconds } : {}) };
}

/** The suite's items in its own order, then any item a run reports that the suite no longer lists. */
export function itemOrder(suite: SuiteInfo | undefined, runs: EvalRun[]): { id: string; label: string }[] {
  const out = [...(suite?.items ?? [])];
  const known = new Set(out.map((i) => i.id));
  for (const r of runs)
    for (const it of r.items)
      if (!known.has(it.item)) {
        known.add(it.item);
        out.push({ id: it.item, label: it.item });
      }
  return out;
}

/** The repetition shown as a sample: the first one with a sample, else the first one. */
export function shownRep(run: EvalRun, item: string): EvalItem | undefined {
  const reps = run.items.filter((i) => i.item === item).sort((a, b) => a.rep - b.rep);
  return reps.find((i) => i.samples?.length || i.excerpt) ?? reps[0];
}

export interface FlagCell {
  /** One entry per repetition the run made of the item, in order; `value` is undefined when that repetition did not set the flag. */
  reps: { rep: number; value?: string }[];
}

export interface FlagTable {
  name: string;
  items: string[];
  /** subject id -> item -> the flag of every repetition, never merged. */
  cells: Map<string, Map<string, FlagCell>>;
}

/** Flags per item and model, one value per repetition: one repetition of three with a flag must not read as three. */
export function flagTables(runs: EvalRun[]): FlagTable[] {
  const tables = new Map<string, FlagTable>();
  for (const r of runs) {
    for (const it of r.items) {
      for (const name of Object.keys(it.flags ?? {})) {
        const t = tables.get(name) ?? tables.set(name, { name, items: [], cells: new Map() }).get(name)!;
        if (!t.items.includes(it.item)) t.items.push(it.item);
      }
    }
  }
  for (const t of tables.values()) {
    for (const r of runs) {
      for (const item of t.items) {
        const reps = r.items.filter((i) => i.item === item).sort((a, b) => a.rep - b.rep);
        if (!reps.some((i) => i.flags?.[t.name] !== undefined)) continue;
        const row = t.cells.get(r.subject.id) ?? t.cells.set(r.subject.id, new Map()).get(r.subject.id)!;
        row.set(item, { reps: reps.map((i) => ({ rep: i.rep, ...(i.flags?.[t.name] !== undefined ? { value: i.flags[t.name] } : {}) })) });
      }
    }
  }
  // Only flags with a plain label reach a page (labels.ts; its test fails when a committed flag has none).
  return [...tables.values()].filter((t) => FLAG_LABELS[t.name]).sort((a, b) => FLAG_LABELS[a.name]!.label.localeCompare(FLAG_LABELS[b.name]!.label));
}

/** A flag cell in words: "all 3 repetitions: yes" when they agree, else "r1 yes · r2 – · r3 –" ("–": not set). */
export function flagCellText(cell: FlagCell): string {
  const vals = cell.reps.map((r) => r.value);
  if (cell.reps.length > 1 && vals.every((v) => v !== undefined && v === vals[0])) return `all ${cell.reps.length} repetitions: ${vals[0]}`;
  if (cell.reps.length === 1) return vals[0] ?? "–";
  return cell.reps.map((r) => `r${r.rep} ${r.value ?? "–"}`).join(" · ");
}

/** How many repetitions set the flag, out of how many ran: "1 of 3". */
export const flagCount = (cell: FlagCell) => `${cell.reps.filter((r) => r.value !== undefined).length} of ${cell.reps.length}`;

export interface TallyTable {
  name: string;
  /** Keys ordered by their total, largest first. */
  keys: string[];
  /** subject id -> key -> sum over every item and repetition. */
  cells: Map<string, Map<string, number>>;
}

export function tallyTables(runs: EvalRun[]): TallyTable[] {
  const tables = new Map<string, { cells: Map<string, Map<string, number>>; totals: Map<string, number> }>();
  for (const r of runs) {
    for (const it of r.items) {
      for (const [name, counts] of Object.entries(it.tallies ?? {})) {
        const t = tables.get(name) ?? tables.set(name, { cells: new Map(), totals: new Map() }).get(name)!;
        const row = t.cells.get(r.subject.id) ?? t.cells.set(r.subject.id, new Map()).get(r.subject.id)!;
        for (const [k, v] of Object.entries(counts)) {
          row.set(k, (row.get(k) ?? 0) + v);
          t.totals.set(k, (t.totals.get(k) ?? 0) + v);
        }
      }
    }
  }
  return [...tables.entries()]
    .filter(([name]) => TALLY_LABELS[name])
    .sort(([a], [b]) => TALLY_LABELS[a]!.label.localeCompare(TALLY_LABELS[b]!.label))
    .map(([name, t]) => ({ name, cells: t.cells, keys: [...t.totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k) }));
}

/** "verify_path" -> "Verify path". */
export const humanize = (s: string) => {
  const t = s.replace(/[_.-]+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// ------------------------------------------------------------------ scopes and counts

export interface ScopeBlock {
  /** Undefined: the columns that belong to no scope (the whole suite). */
  scope?: string;
  metrics: MetricDef[];
}

/** A suite's columns in blocks: the unscoped ones first, then one block per scope in the suite's order. A suite without scopes is one block. */
export function scopeBlocks(metrics: MetricDef[]): ScopeBlock[] {
  const out: ScopeBlock[] = [];
  const unscoped = metrics.filter((m) => !m.scope);
  if (unscoped.length) out.push({ metrics: unscoped });
  for (const m of metrics) {
    if (!m.scope) continue;
    const b = out.find((x) => x.scope === m.scope) ?? (out.push({ scope: m.scope, metrics: [] }), out[out.length - 1]!);
    b.metrics.push(m);
  }
  return out;
}

export const hasScopes = (metrics: MetricDef[]) => metrics.some((m) => !!m.scope);

/** The rows of a block: only the subjects that report at least one of its columns. */
export function blockEntries<T extends { summary: Record<string, Stat> }>(entries: T[], block: ScopeBlock): T[] {
  return entries.filter((e) => block.metrics.some((m) => e.summary[m.id] !== undefined));
}

/** The number of distinct items behind a scope, from the stats' `items`; undefined when no stat records it. */
export function scopeItemCount(entries: { summary: Record<string, Stat> }[], metrics: MetricDef[]): number | undefined {
  const counts = entries.flatMap((e) => metrics.map((m) => e.summary[m.id]?.items).filter((n): n is number => typeof n === "number"));
  return counts.length ? Math.max(...counts) : undefined;
}

const SCOPE_NAMES: Record<string, string> = { sheets: "Sheets from a brief", edits: "Edits of an existing sprite", [COMMON_SCOPE]: "Games every line-up shipped" };
export const scopeName = (scope: string) => SCOPE_NAMES[scope] ?? humanize(scope);
/** What one item of a scope is called in its heading. */
const SCOPE_NOUNS: Record<string, string> = { [COMMON_SCOPE]: "game" };

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
/** 0 to 20 in words, larger numbers in digits. */
export const numberWords = (n: number) => (Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n]! : n.toLocaleString("en-US"));

/**
 * "Sheets from a brief: nine items", or the name alone when the count is unknown. With `names` (the items behind the
 * block, as labels) they follow in brackets: "Games every line-up shipped: one game (Top view: orchard valley adventure)".
 */
export function scopeHeading(scope: string, items?: number, names?: string[]): string {
  const n = names?.length ? names.length : items;
  if (n === undefined) return scopeName(scope);
  const noun = SCOPE_NOUNS[scope] ?? "item";
  return `${scopeName(scope)}: ${numberWords(n)} ${noun}${n === 1 ? "" : "s"}${names?.length ? ` (${names.join("; ")})` : ""}`;
}

/**
 * The labels of the games every compared line-up shipped, in the suite's item order: the items behind the `common`
 * block, worked out by the same rule the index used to fill it (`@gen/evals/common`). `itemsOf` gives a latest run's
 * results; empty when there is no such game.
 */
export function commonItemLabels<T extends { id: string; date: string; latest: boolean; code?: string; library?: string; dirty?: boolean; summary: Record<string, Stat> }>(latest: T[], itemsOf: (e: T) => EvalItem[], items: { id: string; label: string }[]): string[] {
  const common = new Set(commonItems(comparedRuns(latest).map((e) => ({ items: itemsOf(e) }))));
  return items.filter((i) => common.has(i.id)).map((i) => i.label);
}

/** The scopes whose columns the index computes across runs: no item belongs to them, so samples are never grouped under them. */
export const INDEX_SCOPES: readonly string[] = [COMMON_SCOPE];

/** True when some block of the suite is a set of items (sheets, edits), not only a block the index computes. */
export const hasItemScopes = (metrics: MetricDef[]) => metrics.some((m) => !!m.scope && !INDEX_SCOPES.includes(m.scope));

/**
 * The sample groups of a suite page: one per item scope in the blocks' order, then the items of no scope ("Other
 * items"). A suite whose only scopes are computed by the index (whole games' common block) is one group without a
 * heading, so its samples neither vanish nor sit under a heading that does not describe them.
 */
export function sampleGroups<I extends { id: string }>(metrics: MetricDef[], items: I[], runs: EvalRun[]): { scope?: string; heading: boolean; items: I[] }[] {
  if (!hasItemScopes(metrics)) return [{ heading: false, items }];
  const scopes = [...new Set([...scopeBlocks(metrics).map((b) => b.scope).filter((s) => !s || !INDEX_SCOPES.includes(s)), undefined])];
  return scopes
    .map((scope) => ({ ...(scope ? { scope } : {}), heading: true, items: items.filter((it) => itemScope(runs, it.id) === scope) }))
    .filter((g) => g.items.length);
}

/** Which block of a scoped suite an item belongs to, decided by what the item is (the suite's own plan); undefined in an unscoped suite. */
export function itemScope(runs: EvalRun[], item: string): string | undefined {
  for (const r of runs) {
    const it = r.items.find((x) => x.item === item);
    if (it) return itemView(r.suite, it).scope;
  }
  return undefined;
}

/**
 * How many results a mean could have stood on: for a scoped column, the most any column of the same
 * scope reports in this run; otherwise the run's "ok" count, or its number of results.
 */
export function resultsBehind(entry: Pick<IndexEntry, "summary" | "items">, metric: MetricDef, suiteMetrics: MetricDef[]): number {
  if (metric.scope) {
    const ns = suiteMetrics.filter((m) => m.scope === metric.scope).map((m) => entry.summary[m.id]?.n ?? 0);
    return Math.max(0, ...ns);
  }
  return entry.summary.ok?.n ?? entry.items;
}

/** "over 20 of 24 items" when a mean leaves results out (failures, unjudged answers); null when it covers them all. */
export function coverageText(stat: Stat, total: number): string | null {
  if (!(total > 0) || stat.n >= total) return null;
  return `over ${stat.n} of ${total} items`;
}

/**
 * Which of a suite's listed items the newest ranked runs cover, from the runs themselves: a suite may
 * list five prompts while every ranked number stands on two. `older` are items only an unranked run has.
 */
export function itemCoverage(listed: { id: string; label: string }[], ranked: EvalRun[], others: EvalRun[]): { covered: string[]; older: string[]; never: string[] } | null {
  if (!ranked.length) return null;
  const inRanked = new Set(ranked.flatMap((r) => r.items.map((i) => i.item)));
  const inOthers = new Set(others.flatMap((r) => r.items.map((i) => i.item)));
  const missing = listed.filter((i) => !inRanked.has(i.id));
  if (!missing.length) return null;
  return {
    covered: listed.filter((i) => inRanked.has(i.id)).map((i) => i.label),
    older: missing.filter((i) => inOthers.has(i.id)).map((i) => i.label),
    never: missing.filter((i) => !inOthers.has(i.id)).map((i) => i.label),
  };
}

/** The sentence under a suite's item list when the ranked runs cover fewer items than it lists; null otherwise. */
export function coverageSentence(c: ReturnType<typeof itemCoverage>): string | null {
  if (!c) return null;
  const n = c.covered.length;
  const parts = [`The newest ranked runs cover ${numberWords(n)} of them${n ? `: ${c.covered.join("; ")}` : ""}. Every ranked number on this page stands on ${n === 1 ? "that item" : "those items"} only.`];
  if (c.older.length) parts.push(`Only in older runs, which are not ranked: ${c.older.join("; ")}.`);
  if (c.never.length) parts.push(`No run yet: ${c.never.join("; ")}.`);
  return parts.join(" ");
}

/**
 * The warning shown beside numbers that stand on one item (one game every line-up shipped, say): repetitions of
 * one item show how much that item varies, not how the models compare in general. Null for two items or more.
 */
export function singleSampleNote(items: number | undefined, noun = "item"): string | null {
  return items === 1 ? `One ${noun}: a single sample, not a ranking you can lean on. The rows are shown with their spreads and none is ranked.` : null;
}

/**
 * Who judged, for the columns that are not measured in code alone: one line per judge, naming its columns.
 * Shown under every table and board that has such a column, so "judged" never stands without its judge.
 */
export function judgeLines(metrics: Pick<MetricDef, "kind" | "label" | "judgedBy">[]): string[] {
  const by = new Map<string, string[]>();
  for (const m of metrics) {
    if (m.kind === "measured") continue;
    const who = m.judgedBy ?? (m.kind === "labelled" ? "labels written by models" : "a judge the run does not name");
    const labels = by.get(who) ?? by.set(who, []).get(who)!;
    if (!labels.includes(m.label)) labels.push(m.label);
  }
  return [...by.entries()].map(([who, labels]) => `${labels.join(", ")}: ${who}.`);
}

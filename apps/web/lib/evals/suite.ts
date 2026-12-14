/** Pure assembly for a suite page: which charts to draw, flags and tallies as tables, items in order. */
import type { EvalItem, EvalRun, MetricDef, SuiteInfo } from "@gen/evals/record";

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

export interface FlagTable {
  name: string;
  items: string[];
  /** subject id -> item -> value ("a / b" when repetitions disagree). */
  cells: Map<string, Map<string, string>>;
}

export function flagTables(runs: EvalRun[]): FlagTable[] {
  const tables = new Map<string, FlagTable>();
  for (const r of runs) {
    for (const it of r.items) {
      for (const [name, value] of Object.entries(it.flags ?? {})) {
        const t = tables.get(name) ?? tables.set(name, { name, items: [], cells: new Map() }).get(name)!;
        if (!t.items.includes(it.item)) t.items.push(it.item);
        const row = t.cells.get(r.subject.id) ?? t.cells.set(r.subject.id, new Map()).get(r.subject.id)!;
        const prev = row.get(it.item);
        row.set(it.item, prev && !prev.split(" / ").includes(value) ? `${prev} / ${value}` : (prev ?? value));
      }
    }
  }
  return [...tables.values()].sort((a, b) => a.name.localeCompare(b.name));
}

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
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, t]) => ({ name, cells: t.cells, keys: [...t.totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k) }));
}

/** "verify_path" -> "Verify path". */
export const humanize = (s: string) => {
  const t = s.replace(/[_.-]+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

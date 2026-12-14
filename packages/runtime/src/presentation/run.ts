/**
 * Runs the coverage table: every probe against its real handler, every source check against
 * its file. Node only (reads files). Shared by coverage.test.ts and scripts/presentation-report.ts.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { coverageTable, PRESENTERS, type Presenter, type Row } from "./coverage";
import { ENTITY_PROBES, EVENT_PROBES } from "./probes";
import { checkContract, inlineImported, parseSimContract, type ContractCheck, type SimContract } from "./source";

export const RUNTIME_SRC = fileURLToPath(new URL("../", import.meta.url));
export const SIM_TS = fileURLToPath(new URL("../../../spec/src/sim.ts", import.meta.url));

export interface CellResult {
  row: string;
  presenter: Presenter;
  ok: boolean;
  detail: string;
}

const sources = new Map<string, string>();
/** A file under packages/runtime/src with comments stripped, so a comment never counts as a handling site. */
export function codeOf(file: string): string {
  let s = sources.get(file);
  if (s === undefined) {
    s = readFileSync(RUNTIME_SRC + file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
    sources.set(file, s);
  }
  return s;
}

/** Run one probe or source cell; waivers and gaps pass through as ok with their text. */
export function runCell(row: Row, p: Presenter): CellResult {
  const c = row.cells[p];
  const base = { row: row.id, presenter: p };
  try {
    switch (c.how) {
      case "probe": {
        if (row.sample && c.probe in EVENT_PROBES) {
          const r = EVENT_PROBES[c.probe as keyof typeof EVENT_PROBES](row.sample);
          return { ...base, ok: r.shown, detail: r.what };
        }
        if (row.entity && c.probe in ENTITY_PROBES) {
          const r = ENTITY_PROBES[c.probe as keyof typeof ENTITY_PROBES](row.entity);
          return { ...base, ok: r.shown, detail: r.what };
        }
        return { ...base, ok: false, detail: `probe ${c.probe} does not fit this row (no sample of its type)` };
      }
      case "source": {
        const ok = c.match.test(codeOf(c.file));
        return { ...base, ok, detail: ok ? "handled" : `${c.file} no longer matches ${c.match}` };
      }
      case "waived":
        return { ...base, ok: true, detail: c.why };
      case "gap":
        return { ...base, ok: true, detail: c.note };
    }
  } catch (err) {
    return { ...base, ok: false, detail: `threw: ${(err as Error).message}` };
  }
}

export interface Evaluation {
  contract: SimContract;
  check: ContractCheck;
  /** The rows that apply to the contract now: planned rows whose kind or flag has not landed are left out. */
  rows: Row[];
  results: CellResult[];
}

/** The text of sim.ts with union members that live in other spec files written out in place. */
export function readSimText(): string {
  return inlineImported(readFileSync(SIM_TS, "utf8"), (mod) => readFileSync(fileURLToPath(new URL(`${mod}.ts`, new URL("../../../spec/src/", import.meta.url))), "utf8"));
}

export function evaluate(simText = readSimText()): Evaluation {
  const contract = parseSimContract(simText);
  const all = coverageTable();
  const check = checkContract(contract, all);
  const waiting = new Set(check.waiting);
  const rows = all.filter((r) => !waiting.has(r.id));
  const results: CellResult[] = [];
  for (const r of rows) for (const p of PRESENTERS) results.push(runCell(r, p));
  return { contract, check, rows, results };
}

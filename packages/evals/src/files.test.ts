import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EvalIndex, EvalRun } from "./record";
import { rankMetric, UNRANKED } from "./rank";
import { REPO } from "./store";

/** The committed results are append-only history: every file must keep parsing with today's schemas. */
describe("committed result files", () => {
  const root = path.join(REPO, "evals");
  const files = existsSync(path.join(root, "runs"))
    ? readdirSync(path.join(root, "runs")).flatMap((s) => readdirSync(path.join(root, "runs", s)).filter((f) => f.endsWith(".json")).map((f) => path.join(root, "runs", s, f)))
    : [];

  it("parse with the EvalRun schema", () => {
    for (const f of files) {
      const parsed = EvalRun.safeParse(JSON.parse(readFileSync(f, "utf8")));
      expect(parsed.success, `${f}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
    }
  });

  it("index.json parses, and runs that predate the code record are listed, never ranked", () => {
    const file = path.join(root, "index.json");
    if (!existsSync(file)) return;
    const index = EvalIndex.parse(JSON.parse(readFileSync(file, "utf8")));
    for (const suite of index.suites) {
      const entries = index.runs.filter((r) => r.suite === suite.id);
      for (const m of suite.metrics.filter((x) => x.better !== "none")) {
        const r = rankMetric(entries, m);
        for (const row of r.ranked) expect(row.entry.code && row.stat.reps! >= 3).toBeTruthy();
        for (const row of r.unranked.filter((x) => !x.entry.code)) expect(row.reason).toBe(UNRANKED.code);
      }
    }
  });
});

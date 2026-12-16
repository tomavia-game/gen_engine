import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { EvalItem, EvalRun } from "@gen/evals/record";
import { FLAG_LABELS, TALLY_LABELS } from "./labels";
import { coverageSentence, flagTables, itemCoverage, judgeLines, tallyTables } from "./suite";

const RUNS = path.resolve(__dirname, "../../../../evals/runs");
const committed = (): EvalRun[] =>
  readdirSync(RUNS).flatMap((suite) => readdirSync(path.join(RUNS, suite)).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(RUNS, suite, f), "utf8")) as EvalRun));

const item = (i: string, extra: Partial<EvalItem> = {}): EvalItem => ({ item: i, rep: 1, ok: true, seconds: 1, usd: 0, metrics: {}, ...extra });
const run = (subject: string, items: EvalItem[]): EvalRun => ({
  schema: 1, id: `games--${subject}`, suite: "games", subject: { kind: "lineup", id: subject, label: subject, provider: "openai", models: {} },
  commit: "c", date: "2026-12-14", runner: "dry", inputs: { items: [], hash: "", seeds: [] }, reps: 1, spendUsd: 0, seconds: 0, complete: true,
  items, summary: {}, notes: [], limits: [],
});

describe("flag and tally labels", () => {
  it("has a plain label and a line of explanation for every flag and tally in the committed runs", () => {
    const flags = new Set<string>(), tallies = new Set<string>();
    for (const r of committed()) for (const it of r.items) {
      for (const k of Object.keys(it.flags ?? {})) flags.add(k);
      for (const k of Object.keys(it.tallies ?? {})) tallies.add(k);
    }
    expect(flags.size).toBeGreaterThan(5);
    expect([...flags].filter((k) => !FLAG_LABELS[k])).toEqual([]);
    expect([...tallies].filter((k) => !TALLY_LABELS[k])).toEqual([]);
    for (const l of [...Object.values(FLAG_LABELS), ...Object.values(TALLY_LABELS)]) {
      expect(l.label).toMatch(/^[A-Z].* /); // words, not a key through a title-caser
      expect(l.about.length).toBeGreaterThan(20);
    }
  });

  it("never lets a flag or tally without a label reach a page", () => {
    const r = run("x", [item("side", { flags: { cause: "engine", someNewKey: "1" }, tallies: { cuts: { a: 1 }, internalThing: { b: 2 } } })]);
    expect(flagTables([r]).map((t) => t.name)).toEqual(["cause"]);
    expect(tallyTables([r]).map((t) => t.name)).toEqual(["cuts"]);
  });
});

describe("which items the ranked runs cover", () => {
  const listed = [{ id: "side", label: "Side view" }, { id: "top", label: "Top view" }, { id: "city", label: "City" }, { id: "air", label: "Airship" }];
  it("names the covered items, the ones only older runs have and the ones never run", () => {
    const c = itemCoverage(listed, [run("a", [item("side"), item("top")]), run("b", [item("top")])], [run("old", [item("city")])]);
    expect(c).toEqual({ covered: ["Side view", "Top view"], older: ["City"], never: ["Airship"] });
    expect(coverageSentence(c)).toBe("The newest ranked runs cover two of them: Side view; Top view. Every ranked number on this page stands on those items only. Only in older runs, which are not ranked: City. No run yet: Airship.");
  });
  it("says nothing when the ranked runs cover every item, or when nothing is ranked", () => {
    expect(itemCoverage(listed.slice(0, 2), [run("a", [item("side"), item("top")])], [])).toBeNull();
    expect(itemCoverage(listed, [], [run("old", [item("city")])])).toBeNull();
    expect(coverageSentence(null)).toBeNull();
  });
});

describe("who judged", () => {
  it("names the judge of every column that is not measured in code alone, in the committed index", () => {
    const index = JSON.parse(readFileSync(path.resolve(RUNS, "../index.json"), "utf8")) as { suites: { id: string; metrics: { id: string; kind: string; label: string; judgedBy?: string }[] }[] };
    const soft = index.suites.flatMap((s) => s.metrics.filter((m) => m.kind !== "measured").map((m) => ({ ...m, suite: s.id })));
    expect(soft.length).toBeGreaterThan(10);
    expect(soft.filter((m) => !m.judgedBy).map((m) => `${m.suite}:${m.id}`)).toEqual([]);
    expect(index.suites.flatMap((s) => s.metrics).filter((m) => m.kind === "measured" && m.judgedBy)).toEqual([]);
  });

  it("writes one line per judge with its columns", () => {
    expect(judgeLines([
      { kind: "measured", label: "Seconds" },
      { kind: "judged", label: "Style", judgedBy: "two blind judges" },
      { kind: "judged", label: "Readability", judgedBy: "two blind judges" },
      { kind: "labelled", label: "Agreement", judgedBy: "labels by a model" },
    ])).toEqual(["Style, Readability: two blind judges.", "Agreement: labels by a model."]);
    expect(judgeLines([{ kind: "measured", label: "Seconds" }])).toEqual([]);
  });
});

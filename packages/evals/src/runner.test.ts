import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CostMeter } from "@gen/pipeline";
import { EvalIndex, EvalRun, type EvalItem } from "./record";
import { missingCredentials, runSuite } from "./runner";
import { buildIndex, listRuns, readRun, REPO, writeIndex, type Roots } from "./store";
import { provenance } from "./provenance";
import { findSubject, priced, SUBJECTS } from "./subjects";
import { summarise, summariseWith, judged } from "./summary";
import type { Suite } from "./suite";

const toy: Suite = {
  id: "vector", title: "Toy", about: "A toy suite for the runner's tests.", subjectKind: "text", defaultReps: 2, seeds: [7],
  items: [{ id: "a", label: "A", input: "brief a" }, { id: "b", label: "B", input: "brief b" }, { id: "boom", label: "Boom", input: "crashes" }],
  metrics: [], limits: ["A toy."],
  async run(ctx, item, rep) {
    if (item.id === "boom") throw new Error("harness bug");
    const meter = new CostMeter();
    const reply = await ctx.models(meter, { json: (req) => ({ text: `${req.label}:${item.id}` }) }).json<{ text: string }>({ role: "mid", label: "toy", system: "", user: item.input, schema: { type: "object" } as never, schemaName: "toy", timeoutMs: 1000 });
    return { ok: true, usd: meter.usd, metrics: { length: reply.text.length, rep }, excerpt: reply.text };
  },
};

function scratch(): Roots {
  const results = mkdtempSync(path.join(tmpdir(), "evals-"));
  return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
}

describe("runSuite", () => {
  it("writes a valid run whose numbers say how many repetitions stand behind them", async () => {
    const roots = scratch();
    const { run, file } = await runSuite(toy, findSubject("gpt-6.2-sol"), { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" });
    expect(EvalRun.parse(JSON.parse(readFileSync(file, "utf8")))).toEqual(run);
    expect(run.id).toBe("vector--gpt-6.2-sol--20261214-abcdef1");
    expect(run.reps).toBe(2);
    expect(run.items).toHaveLength(6);
    expect(run.summary.ok).toMatchObject({ mean: 0.666667, min: 0, max: 1, n: 6, reps: 2, repMin: 0.666667, repMax: 0.666667, items: 3 });
    expect(run.summary.ok!.itemsKey).toMatch(/^[0-9a-f]{12}$/);
    expect(run.summary.length!.n).toBe(4);
    expect(run.items.filter((i) => !i.ok).every((i) => i.error?.startsWith("crashed:"))).toBe(true);
    expect(run.complete).toBe(true);
    expect(run.runner).toBe("dry");
  });

  it("gives the same file twice in a dry run, apart from the date", async () => {
    const a = await runSuite(toy, findSubject("gpt-6.2-sol"), { dry: true, roots: scratch(), date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" });
    const b = await runSuite(toy, findSubject("gpt-6.2-sol"), { dry: true, roots: scratch(), date: "2026-12-15T09:00:00.000Z", commit: "abcdef1234" });
    const strip = (s: string) => s.replace(/"(date|id)": "[^"]*"/g, "").replace(/crashed: [^"]*/g, "crashed");
    expect(strip(readFileSync(a.file, "utf8"))).toBe(strip(readFileSync(b.file, "utf8")));
  });

  it("runs a subset and says so, and resumes without repeating finished items", async () => {
    const roots = scratch();
    const opts = { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234", items: ["a", "boom"] };
    const first = await runSuite(toy, findSubject("gpt-6.2-sol"), opts);
    expect(first.run.limits.some((l) => l.includes("partial"))).toBe(true);
    let calls = 0;
    const counting: Suite = { ...toy, run: (c, i, r) => (calls++, toy.run(c, i, r)) };
    await runSuite(counting, findSubject("gpt-6.2-sol"), { ...opts, resume: true });
    expect(calls).toBe(2);
  });

  it("extends an earlier run on the same code with the items it lacks, and runs nothing twice", async () => {
    const roots = scratch();
    const sol = findSubject("gpt-6.2-sol");
    const tree = { code: "t1", library: "l1", dirty: false };
    const first = await runSuite(toy, sol, { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "aaaaaaa1", provenance: tree, items: ["a", "boom"] });
    let calls = 0;
    const counting: Suite = { ...toy, run: (c, i, r) => (calls++, toy.run(c, i, r)) };
    const second = await runSuite(counting, sol, { dry: true, roots, date: "2026-12-15T00:00:00.000Z", commit: "bbbbbbb2", provenance: tree, items: ["b", "boom"], extend: true });
    expect(calls).toBe(2);
    expect(second.file).toBe(first.file);
    expect(second.run).toMatchObject({ id: first.run.id, date: first.run.date, commit: "aaaaaaa1", complete: true });
    expect(second.run.inputs.items).toEqual(["a", "b", "boom"]);
    expect(second.run.items.map((i) => `${i.item}#${i.rep}`)).toEqual(["a#1", "a#2", "b#1", "b#2", "boom#1", "boom#2"]);
    expect(second.run.limits.some((l) => l.includes("partial"))).toBe(false);
    expect(second.run.notes.some((n) => n.startsWith("Measured in 2 sittings"))).toBe(true);
    const whole = await runSuite(toy, sol, { dry: true, roots: scratch(), date: "2026-12-14T00:00:00.000Z", commit: "aaaaaaa1", provenance: tree });
    expect(second.run.inputs.hash).toBe(whole.run.inputs.hash);
    expect(second.run.summary).toEqual(whole.run.summary);
    expect(listRuns(roots.results)).toHaveLength(1);

    const other = await runSuite(counting, sol, { dry: true, roots, date: "2026-12-16T00:00:00.000Z", commit: "ccccccc3", provenance: { ...tree, code: "t2" }, items: ["a"], extend: true });
    expect(other.file).not.toBe(first.file);
    expect(calls).toBe(4);
    await expect(runSuite(toy, sol, { dry: true, roots, provenance: { ...tree, dirty: true }, extend: true })).rejects.toThrow(/clean tree/);
  });

  it("starts nothing new once the time is up, and the same line with --extend goes on from there", async () => {
    const roots = scratch();
    const sol = findSubject("gpt-6.2-sol");
    const tree = { code: "t1", library: "l1", dirty: false };
    let t = 0;
    let calls = 0;
    const slow: Suite = { ...toy, run: (c, i, r) => (calls++, (t += 10), toy.run(c, i, r)) };
    const opts = { dry: true, roots, commit: "aaaaaaa1", provenance: tree, extend: true, clock: () => t };
    const first = await runSuite(slow, sol, { ...opts, date: "2026-12-14T00:00:00.000Z", stopAt: 25 });
    expect(calls).toBe(3);
    expect(first.left).toBe(3);
    expect(first.run.complete).toBe(false);
    expect(readRun(first.file).items.map((i) => `${i.item}#${i.rep}`)).toEqual(["a#1", "a#2", "b#1"]);
    const none = await runSuite(slow, sol, { ...opts, date: "2026-12-15T00:00:00.000Z", stopAt: 0 });
    expect(calls).toBe(3);
    expect(none.left).toBe(3);
    expect(readRun(first.file).items).toHaveLength(3);
    const second = await runSuite(slow, sol, { ...opts, date: "2026-12-16T00:00:00.000Z", stopAt: 1000 });
    expect(calls).toBe(6);
    expect(second.file).toBe(first.file);
    expect(second.left).toBe(0);
    expect(second.run.complete).toBe(true);
    const whole = await runSuite(toy, sol, { dry: true, roots: scratch(), date: "2026-12-14T00:00:00.000Z", commit: "aaaaaaa1", provenance: tree });
    expect(second.run.items.map((i) => `${i.item}#${i.rep}`)).toEqual(whole.run.items.map((i) => `${i.item}#${i.rep}`));
    expect(second.run.summary).toEqual(whole.run.summary);
    const empty = scratch();
    await runSuite(slow, sol, { ...opts, roots: empty, stopAt: 0 });
    expect(listRuns(empty.results)).toHaveLength(0);
  });

  it("finishes what a cut sitting left out even when the extending line names other items", async () => {
    const roots = scratch();
    const sol = findSubject("gpt-6.2-sol");
    let t = 0;
    const slow: Suite = { ...toy, run: (c, i, r) => ((t += 10), toy.run(c, i, r)) };
    const opts = { dry: true, roots, commit: "aaaaaaa1", provenance: { code: "t1", library: "l1", dirty: false }, extend: true, clock: () => t };
    const first = await runSuite(slow, sol, { ...opts, date: "2026-12-14T00:00:00.000Z", stopAt: 25 });
    expect(first.run.complete).toBe(false);
    const second = await runSuite(slow, sol, { ...opts, date: "2026-12-16T00:00:00.000Z", items: ["a"] });
    expect(second.file).toBe(first.file);
    expect(second.run.complete).toBe(true);
    expect(second.run.items).toHaveLength(first.run.items.length + first.left);
    const written = readFileSync(second.file, "utf8");
    const third = await runSuite(slow, sol, { ...opts, date: "2026-12-17T00:00:00.000Z" });
    expect(third.run.notes).toEqual(second.run.notes);
    expect(readFileSync(second.file, "utf8")).toBe(written);
  });

  it("refuses a subject of the wrong kind and a Claude run without a key", async () => {
    await expect(runSuite(toy, findSubject("gpt-image-2"), { dry: true, roots: scratch() })).rejects.toThrow(/measures text/);
    expect(missingCredentials(findSubject("claude-opus-5-5"), {})).toMatch(/workflow/);
    expect(missingCredentials(findSubject("lineup-claude"), { OPENAI_API_KEY: "x" })).toMatch(/workflow/);
    expect(missingCredentials(findSubject("gpt-6.2-sol"), { OPENAI_API_KEY: "x" })).toBeUndefined();
    await expect(runSuite(toy, findSubject("claude-opus-5-5"), { roots: scratch(), env: {} })).rejects.toThrow(/workflow/);
  });
});

describe("index", () => {
  it("marks the newest complete run per suite and subject and rebuilds identically", async () => {
    const roots = scratch();
    const sol = findSubject("gpt-6.2-sol");
    await runSuite(toy, sol, { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "aaaaaaa" });
    await runSuite(toy, sol, { dry: true, roots, date: "2026-12-15T00:00:00.000Z", commit: "bbbbbbb" });
    await runSuite(toy, findSubject("gpt-6-luna"), { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "aaaaaaa" });
    const index = await writeIndex(roots.results, [toy]);
    expect(EvalIndex.parse(JSON.parse(readFileSync(path.join(roots.results, "index.json"), "utf8")))).toEqual(index);
    expect(index.runs.filter((r) => r.latest).map((r) => r.id).sort()).toEqual(["vector--gpt-6-luna--20261214-aaaaaaa", "vector--gpt-6.2-sol--20261215-bbbbbbb"]);
    expect(buildIndex(listRuns(roots.results), [toy])).toEqual(index);
    expect(index.suites[0]!.metrics.map((m) => m.id).slice(0, 3)).toEqual(["ok", "seconds", "usd"]);
  });
});

describe("subjects and summaries", () => {
  it("has unique ids and knows which models lack a list price", () => {
    expect(new Set(SUBJECTS.map((s) => s.id)).size).toBe(SUBJECTS.length);
    expect(priced(findSubject("claude-opus-5-5"))).toBe(true);
    expect(priced(findSubject("gpt-6.3-astra"))).toBe(false);
    for (const id of ["claude-sonnet-5-6", "claude-opus-5-6", "claude-fable-5-2", "lineup-claude-next", "lineup-claude-fable"]) expect(priced(findSubject(id)), id).toBe(true);
    expect(priced(findSubject("subq-savant-1.5"))).toBe(false);
    expect(findSubject("savant-next").env).toMatchObject({ MODEL_PRESET: "savant", MODEL_SAVANT: "subq:subq-savant-1.5" });
    expect(findSubject("claude").id).toBe("lineup-claude");
  });

  it("summarises judged scores as the mean of item means and keeps every score", () => {
    const j = judged([4, 2]);
    expect(j).toEqual({ scores: [4, 2], mean: 3, n: 2, spread: 2 });
    const s = summarise([
      { item: "a", rep: 1, ok: true, seconds: 1, usd: 0.1, metrics: {}, judged: { style: j } },
      { item: "b", rep: 1, ok: true, seconds: 3, usd: 0.3, metrics: {}, judged: { style: judged([5, 5]) } },
    ]);
    expect(s["judged.style"]).toMatchObject({ mean: 4, min: 3, max: 5, n: 2 });
    expect(s.usd!.mean).toBe(0.2);
  });

  it("computes a ratio metric over the whole run, so an item that yields nothing still costs", () => {
    const items: EvalItem[] = [
      { item: "a", rep: 1, ok: true, seconds: 1, usd: 0.1, metrics: { usable: 4, perUsable: 0.025 } },
      { item: "b", rep: 1, ok: false, seconds: 1, usd: 0.1, metrics: { usable: 0 } },
    ];
    const def = { id: "perUsable", label: "", about: "", unit: "usd" as const, better: "lower" as const, kind: "measured" as const, ratio: { num: "usd", den: "usable" } };
    expect(summariseWith([def], items).perUsable).toMatchObject({ mean: 0.05, min: 0.025, max: 0.025, n: 2 });
  });
});

describe("code and library of a run", () => {
  it("records fixed values in a dry run, and copies what it is given into the index", async () => {
    const roots = scratch();
    const { run } = await runSuite(toy, findSubject("gpt-6.2-sol"), { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" });
    expect(run.inputs).toMatchObject({ code: "dry", library: "dry" });
    expect(run.inputs.dirty).toBeUndefined();
    const dirty = await runSuite(toy, findSubject("gpt-6-luna"), { dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234", provenance: { code: "t1", library: "l1", dirty: true } });
    expect(dirty.run.notes.some((n) => n.includes("uncommitted"))).toBe(true);
    const index = await writeIndex(roots.results, [toy]);
    const luna = index.runs.find((r) => r.subject.id === "gpt-6-luna")!;
    expect(luna).toMatchObject({ code: "t1", library: "l1", dirty: true });
    expect(index.runs.find((r) => r.subject.id === "gpt-6.2-sol")).toMatchObject({ code: "dry", library: "dry" });
  });

  it("reads the tree hash of packages/ and the manifest's sha256 from the checkout, the same twice", () => {
    const a = provenance(REPO);
    expect(a.code).toMatch(/^[0-9a-f]{40}$/);
    expect(a.library).toMatch(/^[0-9a-f]{64}$/);
    expect(provenance(REPO)).toEqual(a);
    expect(provenance(tmpdir())).toMatchObject({ code: "unknown", library: "unknown" });
  });
});

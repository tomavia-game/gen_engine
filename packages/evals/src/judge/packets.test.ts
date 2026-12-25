import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { EvalRun } from "../record";
import { merge, pack, type JudgeAnswer } from "./packets";
import { rubricText } from "./rubric";

const run = (subject: string): EvalRun => ({
  schema: 1, id: `vector--${subject}--20261214-abcdef1`, suite: "vector",
  subject: { kind: "text", id: subject, label: subject, provider: "openai", models: { model: subject } },
  commit: "abcdef1", date: "2026-12-14T00:00:00.000Z", runner: "dry", inputs: { items: ["tree", "bed"], hash: "x", seeds: [] },
  reps: 1, spendUsd: 0, seconds: 0, complete: true, summary: {}, notes: [], limits: [],
  items: ["tree", "bed"].map((item) => ({ item, rep: 1, ok: true, seconds: 0, usd: 0, metrics: {}, samples: [`/eval-samples/vector/${subject}/${item}-r1.webp`] })),
});

async function packed() {
  const dir = mkdtempSync(path.join(tmpdir(), "judge-"));
  const runs = ["m1", "m2", "m3"].map(run);
  for (const r of runs) {
    mkdirSync(path.join(dir, "samples/vector", r.subject.id), { recursive: true });
    for (const it of r.items) writeFileSync(path.join(dir, "samples", it.samples![0]!.slice("/eval-samples/".length)), `${r.subject.id}:${it.item}`);
  }
  const key = await pack({ suite: "vector", runs, briefs: { tree: "Draw a tree.", bed: "Draw a bed." }, sampleFile: (p) => path.join(dir, "samples", p.slice("/eval-samples/".length)), outDir: path.join(dir, "packets") });
  return { dir, runs, key };
}

describe("judge packets", () => {
  it("hides who made what and is the same every time", async () => {
    const a = await packed();
    const b = await packed();
    expect(a.key).toEqual(b.key);
    const folder = path.join(a.dir, "packets/vector/tree-r1");
    expect(readdirSync(folder).sort()).toEqual(["A.webp", "B.webp", "C.webp", "brief.md"]);
    const text = readdirSync(folder).map((f) => f + readFileSync(path.join(folder, "brief.md"), "utf8")).join("") + rubricText("vector");
    expect(text).not.toMatch(/m1|m2|m3|gpt|claude|subq/i);
    const orders = Object.values(a.key.folders).map((f) => Object.values(f).map((x) => x.run).join(","));
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it("lists the style references by their path and copies none of them", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "judge-"));
    const runs = [run("m1")];
    mkdirSync(path.join(dir, "samples/vector/m1"), { recursive: true });
    for (const it of runs[0]!.items) writeFileSync(path.join(dir, "samples", it.samples![0]!.slice("/eval-samples/".length)), it.item);
    await pack({
      suite: "vector", runs, briefs: {}, sampleFile: (p) => path.join(dir, "samples", p.slice("/eval-samples/".length)),
      references: (item) => [`library/${item}-a.webp`, `library/${item}-b.webp`], outDir: path.join(dir, "packets"),
    });
    const folder = path.join(dir, "packets/vector/tree-r1");
    expect(readdirSync(folder).sort()).toEqual(["A.webp", "brief.md", "refs.md"]);
    expect(readFileSync(path.join(folder, "refs.md"), "utf8")).toContain("- `library/tree-a.webp`\n- `library/tree-b.webp`\n");
  });

  it("merges every valid score, keeps each judge's score and reports what it ignored", async () => {
    const { runs, key } = await packed();
    const letterOf = (folder: string, runId: string) => Object.entries(key.folders[folder]!).find(([, v]) => v.run === runId)![0];
    const m1 = letterOf("tree-r1", runs[0]!.id);
    const answers: JudgeAnswer[] = [
      { scores: { "tree-r1": { [m1]: { readability: 4, faithfulness: 5 } } } },
      { scores: { "tree-r1": { [m1]: { readability: 2, faithfulness: 5, style: 5 }, Z: { readability: 3 } }, "bed-r1": { A: { readability: 9 } } } },
    ];
    const out = merge(runs, key, answers);
    const item = out.runs[0]!.items.find((i) => i.item === "tree")!;
    expect(item.judged).toEqual({ faithfulness: { scores: [5, 5], mean: 5, n: 2, spread: 0 }, readability: { scores: [4, 2], mean: 3, n: 2, spread: 2 } });
    expect(out.runs[0]!.summary["judged.readability"]).toMatchObject({ mean: 3, min: 3, max: 3, n: 1 });
    expect(out.runs[0]!.notes.join(" ")).toMatch(/blind judges/);
    expect(out.runs[1]!.items.every((i) => !i.judged)).toBe(true);
    expect(out.ignored).toHaveLength(3);
  });
});

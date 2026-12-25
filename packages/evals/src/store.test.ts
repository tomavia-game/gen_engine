import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { EvalRun } from "./record";
import { readRun, writeRun } from "./store";

const run = (results: number): EvalRun => ({
  schema: 1, id: "vector--some-model--20261223-aaaaaaa", suite: "vector",
  subject: { kind: "text", id: "some-model", label: "Some model", provider: "openai", models: {} },
  commit: "a", date: "2026-12-23T00:00:00.000Z", runner: "dry",
  inputs: { items: ["one"], hash: "h", seeds: [1], code: "tree", library: "lib" },
  reps: 3, spendUsd: 0, seconds: 0, complete: false,
  items: Array.from({ length: results }, (_, i) => ({ item: "one", rep: i + 1, ok: true, seconds: 1, usd: 0, metrics: {} })),
  summary: {}, notes: [], limits: [],
});

describe("writeRun", () => {
  it("keeps the last of several writes to one file that overlap, and leaves no part file", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "evals-store-"));
    try {
      const files = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => writeRun(root, run(n))));
      expect(new Set(files).size).toBe(1);
      expect(readRun(files[0]!).items).toHaveLength(6);
      expect(await readdir(path.dirname(files[0]!))).toEqual([path.basename(files[0]!)]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

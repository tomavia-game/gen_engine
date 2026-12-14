/**
 * The one builder for stored data in prompts (ruling 12): order, the total cap, and nothing at
 * all when every source is empty. The stage-level byte-identity checks are in
 * reference/stages.test.ts, reference/names.test.ts and elements/identity.test.ts.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { Run } from "../stages/context";
import { referenceBlock } from "../reference/block";
import { samplePack } from "../reference/fixture";
import { takenNamesBlock } from "../reference/names";
import { STORED_CONTEXT_CAP, STORED_PRIORITY, registerStoredSource, storedBlocks, storedContext, storedSources, unregisterStoredSource, type StoredStage } from "./stored";

const runOf = (over: Partial<Run> = {}): Run => ({ log: () => {}, notes: [], ...over }) as unknown as Run;
const STAGES: StoredStage[] = ["brief", "story", "skeleton", "encounters", "open"];

afterEach(() => {
  unregisterStoredSource("test_huge");
  unregisterStoredSource("test_small");
  unregisterStoredSource("test_throws");
});

describe("storedContext", () => {
  it("is empty for every stage when there is no stored data", () => {
    for (const s of STAGES) {
      expect(storedContext(runOf(), s)).toBe("");
      expect(storedContext(runOf({ references: null, takenNames: [] }), s)).toBe("");
    }
  });

  it("the built-in sources: names for the brief and the story, references for the writing stages, in priority order", () => {
    expect(storedSources().map((s) => s.id).slice(0, 2)).toEqual(["names", "references"]);
    const pack = samplePack();
    const run = runOf({ references: pack, takenNames: ["Nib", "Weight Shaft"] });
    expect(storedContext(run, "brief")).toBe(takenNamesBlock(["Nib", "Weight Shaft"]));
    expect(storedContext(run, "story")).toBe(takenNamesBlock(["Nib", "Weight Shaft"]));
    for (const s of ["skeleton", "encounters", "open"] as const) expect(storedContext(run, s)).toBe(referenceBlock(pack, s));
  });

  it("orders blocks by priority and joins them with one blank line", () => {
    registerStoredSource({ id: "test_small", stages: ["brief"], priority: STORED_PRIORITY.other, build: () => "# Lessons\n- one" });
    const run = runOf({ takenNames: ["Nib"] });
    expect(storedContext(run, "brief")).toBe(`${takenNamesBlock(["Nib"])}\n\n# Lessons\n- one`);
    expect(storedBlocks(run, "brief").map((b) => b.id)).toEqual(["names", "test_small"]);
  });

  it("applies one total cap: a block that does not fit is dropped whole, names kept, smaller blocks after it still fit", () => {
    const logs: string[] = [];
    registerStoredSource({ id: "test_huge", stages: ["brief"], priority: STORED_PRIORITY.references, build: () => "x".repeat(STORED_CONTEXT_CAP) });
    registerStoredSource({ id: "test_small", stages: ["brief"], priority: STORED_PRIORITY.other, build: () => "# Lessons\n- one" });
    const run = runOf({ takenNames: ["Nib"], log: (s: string) => logs.push(s) });
    const out = storedContext(run, "brief");
    expect(out).toBe(`${takenNamesBlock(["Nib"])}\n\n# Lessons\n- one`);
    expect(out.length).toBeLessThanOrEqual(STORED_CONTEXT_CAP);
    expect(out).not.toContain("xxx");
    expect(logs.some((l) => l.includes("test_huge left out"))).toBe(true);
  });

  it("every block together stays under the cap", () => {
    registerStoredSource({ id: "test_small", stages: ["open"], priority: 2, build: () => "y".repeat(900) });
    registerStoredSource({ id: "test_huge", stages: ["open"], priority: 1, build: () => "z".repeat(900) });
    const out = storedContext(runOf({ references: samplePack() }), "open");
    expect(out.length).toBeLessThanOrEqual(STORED_CONTEXT_CAP);
    expect(out.startsWith(referenceBlock(samplePack(), "open"))).toBe(true);
  });

  it("a source that throws is left out and logged", () => {
    const logs: string[] = [];
    registerStoredSource({ id: "test_throws", stages: ["skeleton"], priority: 1, build: () => { throw new Error("bad data"); } });
    expect(storedContext(runOf({ log: (s: string) => logs.push(s) }), "skeleton")).toBe("");
    expect(logs.join("\n")).toContain("test_throws failed");
  });

  it("registering an id again replaces the source", () => {
    registerStoredSource({ id: "test_small", stages: ["story"], priority: 1, build: () => "a" });
    registerStoredSource({ id: "test_small", stages: ["story"], priority: 1, build: () => "b" });
    expect(storedSources().filter((s) => s.id === "test_small")).toHaveLength(1);
    expect(storedContext(runOf(), "story")).toBe("b");
  });
});

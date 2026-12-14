import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EvalRun } from "../../record";
import { runSuite } from "../../runner";
import { metricsOf } from "../../catalogue";
import type { Roots } from "../../store";
import { findSubject } from "../../subjects";
import { suite } from "./index";
import { PROMPTS } from "./prompts";

function scratch(): Roots {
  const results = mkdtempSync(path.join(tmpdir(), "evals-games-"));
  return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
}

const opts = (roots: Roots) => ({ dry: true, roots, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234", reps: 1 });

describe("games suite (dry)", () => {
  it("has five original prompts across the kinds the design asks for", () => {
    expect(suite.items.map((i) => i.id)).toEqual(["side", "top", "city", "survival", "new-area"]);
    for (const p of PROMPTS) expect(p.prompt).not.toMatch(/\b(gta|grand theft|minecraft|zelda|mario|terraria)\b/i);
    expect(suite.concurrency?.(findSubject("savant"))).toBe(1);
    const ids = new Set(metricsOf("games").map((m) => m.id));
    expect(ids.size).toBe(metricsOf("games").length);
    for (const cat of ["cost", "speed_generation", "bugs", "validity", "complexity"]) expect(metricsOf("games").some((m) => m.category === cat)).toBe(true);
    // Both counts of bugs are on the overview: what the models wrote, and what is left in what ships, the latter over
    // the games every compared line-up shipped (the index fills `common.*`; see src/common.ts).
    expect(metricsOf("games").filter((m) => m.category === "bugs").map((m) => m.id)).toEqual(["errorsBefore", "common.issuesShipped"]);
    expect(suite.defaultReps).toBe(3);
  });

  it("runs every prompt on the fixtures, measures real worlds and art, and repeats exactly", async () => {
    const roots = scratch();
    const { run, file } = await runSuite(suite, findSubject("savant"), opts(roots));
    expect(EvalRun.parse(JSON.parse(readFileSync(file, "utf8")))).toEqual(run);
    expect(run.items.map((i) => i.ok)).toEqual([true, true, true, true, true]);
    expect(run.spendUsd).toBe(0);
    const by = Object.fromEntries(run.items.map((i) => [i.item, i]));
    // Every metric the suite declares is written by at least one dry item, and nothing undeclared is.
    // `common.*` columns are not written by items: the index computes them across line-ups.
    const declared = new Set(metricsOf("games").filter((m) => m.scope !== "common").map((m) => m.id));
    const written = new Set(run.items.flatMap((i) => Object.keys(i.metrics)));
    for (const k of written) expect(declared.has(k), k).toBe(true);
    // The reference and human-check columns come only from a real run's pipeline output (refs.ts); a dry run has none.
    const realOnly = ["refsLibrary", "referencesOffered", "reuseGames", "reusedArt", "reusedWorldArt", "reusedSprites", "setupsOffered", "humanOk"];
    for (const k of declared) if (!["ok", "seconds", "usd", ...realOnly].includes(k)) expect(written.has(k), k).toBe(true);
    for (const k of realOnly) expect(written.has(k), k).toBe(false);
    expect(run.items.every((i) => i.flags?.references === undefined)).toBe(true);
    // Open worlds have story missions; regional games do not.
    expect(by.city!.metrics.storyMissionsKept).toBeGreaterThan(0);
    expect(by.side!.metrics.storyMissionsKept).toBeUndefined();
    expect(by.survival!.flags?.family).toBe("survival");
    // Real offline art resolution: every needed slot is filled from the library.
    for (const it of run.items) {
      expect(it.metrics.slotsResolved).toBeGreaterThan(20);
      expect(it.metrics.slotsMissing).toBe(0);
      expect(it.metrics.worldComplexity).toBeGreaterThan(50);
    }
    expect(run.summary.shipped).toMatchObject({ mean: 1, min: 1, max: 1, n: 5 });
    expect(run.summary.errorsBefore!.n).toBe(5);
    expect(run.summary.issuesShipped).toMatchObject({ n: 5, reps: 1 });
    for (const it of run.items) expect(it.metrics.issuesShipped).toBe((it.metrics.errorsShipped ?? 0) + (it.metrics.warnsShipped ?? 0));
    // The creator is told one change in every dry game (the fixed fake output's one line).
    for (const it of run.items) expect(it.metrics.changesTold).toBe(1);
    expect(run.summary.changesTold).toMatchObject({ mean: 1, n: 5, reps: 1 });

    const again = await runSuite(suite, findSubject("savant"), opts(scratch()));
    expect(JSON.stringify(again.run)).toBe(JSON.stringify(run));
    // The raw record is in smoke's shape, with what replay.ts needs.
    const raw = JSON.parse(readFileSync(path.join(roots.raw, "games", "lineup-savant", "city--rep1.json"), "utf8"));
    for (const k of ["spec", "sections", "repair", "calls", "meterNotes", "notes", "text", "changes"]) expect(raw[k], k).toBeDefined();
  });
});

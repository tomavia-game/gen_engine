/**
 * The committed sample files (`fixtures/*.sample.json`) are the aggregator's output on the
 * sample games: regenerated here and compared byte for byte. After a deliberate change to the
 * aggregator, rewrite them with `UPDATE_SAMPLES=1 pnpm vitest run packages/telemetry/src/aggregate/samples.test.ts`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Calibration, GameSummary, LESSON_TEXT, Lessons, TelemetryIndex, isLessonSubject } from "@gen/spec";
import { sampleFiles } from "./samples";
import { stableJson } from "./util";

const here = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const files = sampleFiles();
const texts: Record<string, string> = {
  "calibration.sample.json": stableJson(files.calibration),
  "index.sample.json": stableJson(files.index),
  "lessons.sample.json": stableJson(files.lessons),
  "game.sample.json": stableJson(files.game),
};
if (process.env.UPDATE_SAMPLES === "1") for (const [f, t] of Object.entries(texts)) writeFileSync(join(here, f), t);

describe("sample files", () => {
  it("are exactly what the aggregator writes today", () => {
    for (const [f, t] of Object.entries(texts)) expect(readFileSync(join(here, f), "utf8"), f).toBe(t);
  });

  it("validate against the contracts and hold real data over every floor", () => {
    const c = Calibration.parse(JSON.parse(texts["calibration.sample.json"]!));
    expect(c.baseline).toBe("profile");
    expect(c.games).toBe(9);
    for (const step of ["go", "talk", "collect", "defeat", "boss"]) {
      expect(c.pace[step], step).toBeDefined();
      expect(c.pace[step]!.ratio).toBeGreaterThan(1.3);
      expect(c.pace[step]!.ratio).toBeLessThan(3.5);
    }
    expect(Object.keys(c.paceByDifficulty).sort()).toEqual(["standard", "tough"]);
    expect(c.paceByDifficulty.tough!.go!.ratio).toBeGreaterThan(2);
    for (const d of ["standard", "tough"] as const) {
      const b = c.bossesByDifficulty[d]!;
      expect(b.wonByAttempt[0]!).toBeLessThan(0.5);
      expect(b.wonByAttempt.slice(1).reduce((s, x) => s + x, 0)).toBeGreaterThan(0.2);
      expect(c.fallsByDifficulty[d]).toBeDefined();
    }
    expect(c.steps.every((s) => s.confidence === "ok")).toBe(true);

    const idx = TelemetryIndex.parse(JSON.parse(texts["index.sample.json"]!));
    expect(idx.games).toHaveLength(9);
    const l = Lessons.parse(JSON.parse(texts["lessons.sample.json"]!));
    expect(l.lessons.length).toBeGreaterThan(0);
    expect(l.lessons.some((x) => x.confidence === "ok")).toBe(true);
  });

  it("produce lesson texts in the plain character set only, with vocabulary subjects", () => {
    const plain = /^[A-Za-z0-9 ,.%()\-:;']$/;
    for (const x of files.lessons.lessons) {
      for (const ch of x.text) expect(plain.test(ch), `${JSON.stringify(ch)} in ${x.text}`).toBe(true);
      expect(LESSON_TEXT.test(x.text)).toBe(true);
      expect(isLessonSubject(x.topic, x.subject)).toBe(true);
    }
  });
});

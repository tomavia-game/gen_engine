import { describe, expect, it } from "vitest";
import type { Lesson } from "@gen/spec";
import { CALIBRATION, LESSONS, TELEMETRY_INDEX, lessonsFor } from "./data";

const L = (id: string, topic: Lesson["topic"], subject: string, kind: Lesson["kind"], confidence: Lesson["confidence"] = "ok"): Lesson => ({
  id, topic, subject, kind, text: "x.", numbers: {}, sessions: 40, games: 3, confidence,
});

describe("committed telemetry files", () => {
  it("parse (the empty seed files are 'no data')", () => {
    expect(CALIBRATION.v).toBe(1);
    expect(Array.isArray(CALIBRATION.steps)).toBe(true);
    expect(CALIBRATION.pace).toBeDefined();
    expect(TELEMETRY_INDEX.v).toBe(1);
    expect(Array.isArray(LESSONS.lessons)).toBe(true);
  });

  it("picks the lessons that bear on a game", () => {
    const from = [
      L("objective.escort.open_city", "objective", "escort", "open_city"),
      L("objective.race.open_city", "objective", "race", "open_city"),
      L("objective.reach.top", "objective", "reach", "top"),
      L("boss.tough.all", "boss", "tough", "all"),
      L("boss.standard.all", "boss", "standard", "all"),
      L("length.under_10_minutes.all", "length", "under_10_minutes", "all", "low"),
      L("onboarding.first_step.open_city", "onboarding", "first_step", "open_city"),
    ];
    const got = lessonsFor({ kind: "open_city", objectives: ["escort", "drive"], difficulty: "standard" }, 10, from).map((l) => l.id);
    expect(got).toEqual(["objective.escort.open_city", "boss.standard.all", "onboarding.first_step.open_city"]);
    expect(lessonsFor({ kind: "open_city" }, 2, from).map((l) => l.id)).toEqual(["objective.escort.open_city", "objective.race.open_city"]);
    expect(lessonsFor({ kind: "side" }, 5)).toEqual([]);
  });
});

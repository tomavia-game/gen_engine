import { describe, expect, it } from "vitest";
import type { Lesson } from "@gen/spec";
import { LESSONS } from "@gen/telemetry/data";
import { LESSONS_INSTRUCTION, LESSONS_PER_GAME, lessonKind, lessonsBlock } from "./lessons";

const lesson = (over: Partial<Lesson>): Lesson => ({
  id: "objective.escort.open_city", topic: "objective", subject: "escort", kind: "open_city",
  text: "In city open worlds, 41% of players who start a stage that asks them to escort someone never finish it (12 games, 180 players).",
  numbers: { dropRate: 0.41 }, sessions: 180, games: 12, confidence: "ok", ...over,
});

describe("lessons from real play in the design context", () => {
  it("is empty without lessons, so requests stay byte-identical", () => {
    expect(lessonsBlock({ view: "side" }, {}, [])).toBe("");
  });

  it("maps a run to the kind play data is grouped by", () => {
    expect(lessonKind({ view: "side" })).toBe("side");
    expect(lessonKind({ view: "top" })).toBe("top");
    expect(lessonKind({ view: "top", open: "city" })).toBe("open_city");
    expect(lessonKind({ view: "top", open: "survival" })).toBe("open_survival");
  });

  it("shows only confident lessons of the game's kind, or of all kinds, and can be switched off", () => {
    const all = [
      lesson({}),
      lesson({ id: "objective.escort.all", kind: "all", text: "In all kinds of game, escort stages are abandoned often." }),
      lesson({ id: "objective.collect.all", kind: "all", subject: "collect", text: "In all kinds of game, collecting stages are finished by almost everyone." }),
      lesson({ id: "boss.tough.side", topic: "boss", subject: "tough", kind: "side", text: "In side-view games on tough difficulty, half of the players never beat the last boss." }),
      lesson({ id: "objective.race.open_city", subject: "race", confidence: "low", text: "Low confidence, never shown." }),
    ];
    const city = lessonsBlock({ view: "top", open: "city", difficulty: "standard" }, {}, all);
    expect(city.startsWith(LESSONS_INSTRUCTION)).toBe(true);
    expect(city).toContain("41% of players");
    // The all-kinds copy of a finding already shown for this kind is dropped; other all-kinds findings stay.
    expect(city).not.toContain("escort stages are abandoned often");
    expect(city).toContain("collecting stages");
    expect(city).not.toContain("side-view");
    expect(city).not.toContain("Low confidence");

    const side = lessonsBlock({ view: "side", difficulty: "tough" }, {}, all);
    expect(side).toContain("never beat the last boss");
    expect(side).toContain("escort stages are abandoned often");
    expect(lessonsBlock({ view: "side", difficulty: "relaxed" }, {}, all)).not.toContain("last boss");

    expect(lessonsBlock({ view: "side" }, { PIPELINE_LESSONS: "0" }, all)).toBe("");
  });

  it("caps the list", () => {
    const many = Array.from({ length: 20 }, (_, i) => lesson({ id: `objective.o${i}.side`, subject: `o${i}`, kind: "side", text: `Finding ${i}.` }));
    expect(lessonsBlock({ view: "side" }, {}, many).split("\n").filter((l) => l.startsWith("- "))).toHaveLength(LESSONS_PER_GAME);
  });

  it("reads the committed file without failing, whatever it holds", () => {
    expect(Array.isArray(LESSONS.lessons)).toBe(true);
    expect(typeof lessonsBlock({ view: "side" })).toBe("string");
  });
});

import { describe, expect, it } from "vitest";
import { CAUSE_RULES, NO_SIGNALS, causeOf, type Signals } from "./causes";

const ogre = { name: "Bog Ogre", kind: "enemy", tier: 5, region: { name: "Sedge Fen", difficulty: 2 } };
const gnat = { name: "Gnat", kind: "enemy", tier: 2 };

const ROWS: [string, "content" | "engine" | "unclear", Partial<Signals> & Pick<Signals, "kind">][] = [
  ["engine_kind", "engine", { kind: "fault" }],
  ["guide_outside", "engine", { kind: "stall", guided: true, guideOutside: 1, guideDistance: 30, far: 1 }],
  ["guide_elsewhere", "unclear", { kind: "stall", guided: true, far: 0.6, guideDistance: 10 }],
  ["marker_unusable", "content", { kind: "stall", guided: true, pushing: 0.8, guideDistance: 3 }],
  ["marker_unclear", "unclear", { kind: "stall", guided: true, guideDistance: 3 }],
  ["no_marker", "unclear", { kind: "stall" }],
  ["stall_other", "unclear", { kind: "stall", guided: true, guideDistance: 15 }],
  ["bot_struggled", "unclear", { kind: "boss", source: ogre, botAttempts: 4 }],
  ["hard_source_and_ground", "content", { kind: "deaths", ground: true, source: ogre, sourceFalls: 0.4 }],
  ["ground", "content", { kind: "deaths", ground: true }],
  ["hard_source", "content", { kind: "deaths", source: ogre }],
  ["fight_other", "unclear", { kind: "deaths", source: gnat, sourceShare: 0.2 }],
  ["slow_start", "engine", { kind: "first_minute", neverBegan: true }],
  ["mission", "unclear", { kind: "mission" }],
  ["words", "unclear", { kind: "lost" }],
  ["rest", "unclear", { kind: "quit" }],
];

describe("the cause rules", () => {
  it.each(ROWS)("%s", (rule, where, signals) => {
    const c = causeOf({ ...NO_SIGNALS, ...signals });
    expect(c).toMatchObject({ rule, where });
    expect(c.why.length).toBeGreaterThan(0);
  });
  it("has a row here for every rule", () => {
    expect(ROWS.map((r) => r[0])).toEqual(CAUSE_RULES.map((r) => r.id));
  });
  it("reads the guide as misplaced from another area or more than 24 tiles, whatever people did", () => {
    expect(causeOf({ ...NO_SIGNALS, kind: "stall", guided: true, elsewhere: 1, pushing: 1 }).rule).toBe("guide_elsewhere");
    expect(causeOf({ ...NO_SIGNALS, kind: "stall", guided: true, guideDistance: 25, pushing: 1 }).rule).toBe("guide_elsewhere");
    expect(causeOf({ ...NO_SIGNALS, kind: "stall", guided: true, guideDistance: 24, pushing: 1 }).rule).toBe("stall_other");
  });
  it("suspects a low tier too when it dealt most of the damage, and sets the region beside it", () => {
    expect(causeOf({ ...NO_SIGNALS, kind: "boss", source: gnat, sourceShare: 0.7 }).why.join(" ")).toContain("Gnat dealt 70%");
    expect(causeOf({ ...NO_SIGNALS, kind: "deaths", source: ogre }).why.join(" ")).toMatch(/tier of 5 out of 5.*difficulty is 2 out of 10/);
  });
});

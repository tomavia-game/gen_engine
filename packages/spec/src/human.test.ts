import { describe, expect, it } from "vitest";
import { PACE_KINDS, paceKind } from "./human";
import { OBJECTIVES } from "./vocab";

describe("paceKind", () => {
  it("maps every objective type, enabled or not, onto one of the nine kinds of step", () => {
    for (const id of Object.keys(OBJECTIVES)) expect(PACE_KINDS, id).toContain(paceKind(id));
  });

  it("uses every kind of step at least once", () => {
    const used = new Set(Object.keys(OBJECTIVES).map((id) => paceKind(id)));
    used.add(paceKind("defeat", { boss: true }));
    expect([...used].sort()).toEqual([...PACE_KINDS].sort());
  });

  it("calls a defeat of a boss a boss fight, and nothing else", () => {
    expect(paceKind("defeat", { boss: true })).toBe("boss");
    expect(paceKind("defeat")).toBe("defeat");
    expect(paceKind("clear", { boss: true })).toBe("defeat");
    expect(paceKind("talk", { boss: true })).toBe("talk");
  });

  it("reads the usual steps the obvious way and counts an unknown type as travel", () => {
    expect(paceKind("reach")).toBe("go");
    expect(paceKind("talk")).toBe("talk");
    expect(paceKind("activate")).toBe("use");
    expect(paceKind("gather")).toBe("collect");
    expect(paceKind("race")).toBe("drive");
    expect(paceKind("craft")).toBe("craft");
    expect(paceKind("build")).toBe("build");
    expect(paceKind("no_such_objective")).toBe("go");
  });
});

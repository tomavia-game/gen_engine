import { describe, expect, it } from "vitest";
import { openGame, openSpec } from "../open/core/test-helpers";
import { lockedText } from "./hints";

describe("why an open-world gate is shut", () => {
  it("a tool gate names the tool that breaks it", () => {
    const g = openGame(openSpec("open_sundered_vale"));
    expect(lockedText(g, { kind: "tool", ref: "pick", n: 2 }, "This way")).toBe("This way needs a Stone Pick to break through.");
    expect(lockedText(g, { kind: "tool", ref: "shovel", n: 1 }, "This way")).toBe("This way needs a stronger shovel to break through.");
  });

  it("rep and vehicle gates say who must trust you and what crosses", () => {
    const g = openGame(openSpec("open_saltmarrow"));
    const f = g.spec.factions![0]!;
    expect(lockedText(g, { kind: "rep", ref: f.id, n: 30 }, "This way")).toMatch(new RegExp(`^This way opens once (the )?${f.name} trust you more\\.$`));
    expect(lockedText(g, { kind: "vehicle", ref: "boat", n: 0 }, "This way")).toBe("This way needs a boat to cross.");
  });
});

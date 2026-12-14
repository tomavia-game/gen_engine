import { describe, expect, it } from "vitest";
import { difficultyLabel } from "./site";

describe("difficultyLabel", () => {
  it("names each level as the design sheet does, and nothing for older games", () => {
    expect(difficultyLabel("relaxed")).toBe("Relaxed");
    expect(difficultyLabel("standard")).toBe("Balanced");
    expect(difficultyLabel("tough")).toBe("Tough");
    expect(difficultyLabel(undefined)).toBeUndefined();
    expect(difficultyLabel("brutal")).toBeUndefined();
  });
});

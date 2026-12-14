import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { renameProtected } from "./protected";

describe("the protected-name pass covers the goal line", () => {
  it("renames a protected name in text.goal as it does in names (scarecrow arena: \"Defeat the Harvest Moon Stag ...\")", () => {
    const spec = structuredClone(FIXTURES.top_lanternfox!);
    spec.text.goal = "Defeat the Harvest Moon Stag in Pumpkin Field.";
    const r = renameProtected(spec);
    expect(r.spec.text.goal).not.toMatch(/harvest moon/i);
    expect(r.renamed.some((x) => x.path === "text.goal")).toBe(true);
  });
});

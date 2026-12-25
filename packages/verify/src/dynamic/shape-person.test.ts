import { describe, expect, it } from "vitest";
import type { Difficulty } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { playAsPerson, told } from "./shape-kit";

describe.each(Object.entries(shapeFixtures))("the test player in %s", (_, make) => {
  it.each(["relaxed", "standard", "tough"] as Difficulty[])("wins it at %s", (difficulty) => {
    const spec = make();
    const p = playAsPerson({ ...spec, meta: { ...spec.meta, difficulty } }, 1, difficulty);
    expect(p.run.result.outcome, told(p)).toBe("won");
    expect(p.state.ending?.why.length).toBeGreaterThan(0);
  }, 60_000);
});

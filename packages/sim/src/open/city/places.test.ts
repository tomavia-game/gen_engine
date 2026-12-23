import { describe, expect, it } from "vitest";
import { reachableDistricts } from "./places";
import { cityGame } from "./test-helpers";

describe("reachable districts", () => {
  it("a crossing gated on one side only stays closed until its gate opens", () => {
    const g = cityGame();
    const hr = g.spec.regions.find((r) => r.id === "harbor_row")!;
    const cy = g.spec.regions.find((r) => r.id === "cinder_yards")!;
    expect(hr.connections.find((c) => c.to === "cinder_yards")?.gate).toMatchObject({ kind: "flag", ref: "bridge_down" });
    expect(cy.connections.find((c) => c.to === "harbor_row")?.gate).toBeUndefined();
    const before = reachableDistricts(g);
    expect(before.has("harbor_row")).toBe(true);
    expect(before.has("cinder_yards")).toBe(false);
    g.inject({ flags: { bridge_down: true } });
    expect(reachableDistricts(g).has("cinder_yards")).toBe(true);
  });
});

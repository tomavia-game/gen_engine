/**
 * Where jobs send the player (places.ts): only districts the player can reach now. A crossing a region lists with
 * a gate is closed in both directions, even when the district on the far side lists it back without one (the
 * reference city's Harbor Row bridge into the Cinder Yards): a cab fare once waited behind that closed bridge.
 */
import { describe, expect, it } from "vitest";
import { reachableDistricts } from "./places";
import { cityGame } from "./test-helpers";

describe("reachable districts", () => {
  it("a crossing gated on one side only stays closed until its gate opens", () => {
    const g = cityGame();
    const hr = g.spec.regions.find((r) => r.id === "harbor_row")!;
    const cy = g.spec.regions.find((r) => r.id === "cinder_yards")!;
    // The shape that sent a fare behind the bridge: the gate on Harbor Row's side, none on the way back.
    expect(hr.connections.find((c) => c.to === "cinder_yards")?.gate).toMatchObject({ kind: "flag", ref: "bridge_down" });
    expect(cy.connections.find((c) => c.to === "harbor_row")?.gate).toBeUndefined();
    const before = reachableDistricts(g);
    expect(before.has("harbor_row")).toBe(true);
    expect(before.has("cinder_yards")).toBe(false);
    g.inject({ flags: { bridge_down: true } });
    expect(reachableDistricts(g).has("cinder_yards")).toBe(true);
  });
});

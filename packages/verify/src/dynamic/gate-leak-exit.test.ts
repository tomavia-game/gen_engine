/** A door that repeats its area's exit lock leaks only as a warning: the exit still checks the gate. */
import { describe, expect, it } from "vitest";
import type { Area } from "@gen/spec";
import { exitHoldsLock } from "./inject";

const exits = (gate?: { kind: string; ref: string; n: number }) => ({ exits: [{ to: "bell_crown", rect: { x: 0, y: 0, w: 1, h: 3 }, ...(gate ? { gate } : {}) }] }) as unknown as Pick<Area, "exits">;

describe("exitHoldsLock", () => {
  it("an items door before an exit gated by the same item: the way on stays locked", () => {
    expect(exitHoldsLock(exits({ kind: "items", ref: "winding_key", n: 1 }), { kind: "items", ref: "winding_key" })).toBe(true);
    expect(exitHoldsLock(exits({ kind: "items", ref: "winding_key", n: 1 }), { kind: "key", ref: "winding_key" })).toBe(true);
  });
  it("a key door with an ungated exit (side-view key gates are never on exits): the leak is real", () => {
    expect(exitHoldsLock(exits(), { kind: "key", ref: "winding_key" })).toBe(false);
    expect(exitHoldsLock(exits({ kind: "items", ref: "other_key", n: 1 }), { kind: "items", ref: "winding_key" })).toBe(false);
  });
});

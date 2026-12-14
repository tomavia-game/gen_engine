import { describe, expect, it } from "vitest";
import { clampInt, secs, safeId, tile } from "./ids";

describe("safeId", () => {
  it("keeps spec ids and vocabulary ids", () => {
    for (const id of ["wake_the_flame", "open", "the-unread", "q1#2", "obj.escort", "a:b"]) expect(safeId(id)).toBe(id);
  });
  it("replaces anything that is not an id", () => {
    expect(safeId("The Lantern Route")).toBe("unknown");
    expect(safeId("Bring 3 pages to Pell.")).toBe("unknown");
    expect(safeId("")).toBe("unknown");
    expect(safeId("x".repeat(49))).toBe("unknown");
    expect(safeId("x".repeat(48))).toBe("x".repeat(48));
    expect(safeId("ünïcode")).toBe("unknown");
    expect(safeId(undefined)).toBe("unknown");
    expect(safeId(42)).toBe("unknown");
  });
});

describe("numbers", () => {
  it("clamps to the schema's ranges", () => {
    expect(tile(-20)).toBe(-8);
    expect(tile(5000)).toBe(4096);
    expect(tile(3.9)).toBe(3);
    expect(clampInt(Number.NaN, 0, 5)).toBe(0);
    expect(secs(90)).toBe(1.5);
    expect(secs(61)).toBe(1);
    expect(secs(-5)).toBe(0);
    expect(secs(1e9)).toBe(86_400);
  });
});

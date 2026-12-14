import { describe, expect, it } from "vitest";
import { parkOnLeave, parkedFate } from "./park";

const street = { id: "open", open: {} };
const bar = { id: "int_bar", parent: "open" };
const pawn = { id: "int_pawn", parent: "open" };
const cave = { id: "cave" };

describe("open world kept while indoors (#132)", () => {
  it("parks the open world when the player goes into one of its rooms", () => {
    expect(parkOnLeave(street, bar)).toBe(true);
  });

  it("does not park a room, an area of another world or the same area", () => {
    expect(parkOnLeave(bar, pawn)).toBe(false);
    expect(parkOnLeave(street, cave)).toBe(false);
    expect(parkOnLeave(street, street)).toBe(false);
    expect(parkOnLeave(null, bar)).toBe(false);
    expect(parkOnLeave({ id: "other", open: {} }, bar)).toBe(false);
  });

  it("resumes on the way out, keeps it for another of its rooms and drops it elsewhere", () => {
    expect(parkedFate("open", street)).toBe("resume");
    expect(parkedFate("open", pawn)).toBe("keep");
    expect(parkedFate("open", cave)).toBe("drop");
  });
});

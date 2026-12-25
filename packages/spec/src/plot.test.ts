import { describe, expect, it } from "vitest";
import { FIXTURES } from "./fixtures";
import { plotPeople } from "./plot";

describe("the people the main story needs", () => {
  it("finds everyone a delivery, a key or a gate goes through", () => {
    expect([...plotPeople(FIXTURES.top_lanternfox!)].sort()).toEqual(["baker_fen", "hermit_sedge", "miller_ghost", "postmaster_ode"]);
  });

  it("follows a key back to the person who hands it over, and leaves the rest out", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.quests = [];
    s.win = { kind: "boss", ref: "the_unread", n: 0, text: "" };
    expect([...plotPeople(s)]).toEqual(["hermit_sedge"]);
  });
});

import { describe, expect, it } from "vitest";
import { namedSandbox } from "./sandbox_refs";
import { OPEN_GENRES } from "./open";

describe("namedSandbox", () => {
  it("reads the kind of open world from a well-known game's name", () => {
    expect(namedSandbox("make GTA")).toBe("city_sandbox");
    expect(namedSandbox("Grand Theft Auto but with cats")).toBe("city_sandbox");
    expect(namedSandbox("make minecraft")).toBe("survival_sandbox");
    expect(namedSandbox("a tiny Skyrim")).toBe("open_adventure");
  });

  it("leaves ordinary requests alone", () => {
    for (const p of ["a fox courier in a haunted marsh", "a mafia story in a rainy city", "mine craft tools in a cave", "a rusty robot gardener"]) expect(namedSandbox(p)).toBeUndefined();
  });

  it("names only open-world genres that exist", () => {
    for (const g of ["city_sandbox", "survival_sandbox", "open_adventure"]) expect(Object.hasOwn(OPEN_GENRES, g)).toBe(true);
  });
});

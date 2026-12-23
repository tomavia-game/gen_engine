import { describe, expect, it } from "vitest";
import { traceIdOf } from "./traceId";

describe("traceIdOf", () => {
  it("gives twelve hex characters that depend on the game and the session", () => {
    const a = traceIdOf("abcdefgh12345678", "AAAAAAAAAAAAAAAAAAAAAA");
    expect(a).toMatch(/^[0-9a-f]{12}$/);
    expect(traceIdOf("abcdefgh12345678", "AAAAAAAAAAAAAAAAAAAAAA")).toBe(a);
    expect(traceIdOf("abcdefgh12345678", "AAAAAAAAAAAAAAAAAAAAAB")).not.toBe(a);
    expect(traceIdOf("abcdefgh12345679", "AAAAAAAAAAAAAAAAAAAAAA")).not.toBe(a);
  });

  it("holds none of the session id's own characters in order", () => {
    const session = "MARKERmarkerMARKER0123";
    expect(traceIdOf("abcdefgh12345678", session)).not.toContain("marker");
  });

  it("spreads many sessions without a collision", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20_000; i++) seen.add(traceIdOf("abcdefgh12345678", `session-${i}-padpadpad`));
    expect(seen.size).toBe(20_000);
  });
});

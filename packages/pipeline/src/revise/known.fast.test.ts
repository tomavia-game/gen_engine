/**
 * The fast half of known.test.ts: a difficulty edit of a stored open world verifies the edited game in full with the
 * stored game's own condition keys as known (VerifyOptions.known), and a game without such a condition with none.
 * Full verification is replaced by the static checks with the same options (the real one takes minutes), so what is
 * asserted is what proveDirect hands to verification and that the condition is then no longer blocking.
 */
import { describe, expect, it, vi } from "vitest";
import { parseSpec, type GameSpec, type VerifyOptions } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { proveDirect } from "./direct";
import { keyEarlyVale } from "./known.fixture";
import { reviseSetup, runFor, settle, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";

const fullCalls: VerifyOptions[] = [];
vi.mock("../adapters/verify", async (orig) => {
  const actual = await orig<typeof import("../adapters/verify")>();
  return {
    ...actual,
    runVerify: async (spec: GameSpec, options: VerifyOptions = {}) => {
      if (options.staticOnly) return actual.runVerify(spec, options);
      fullCalls.push(options);
      return actual.runVerify(spec, { ...options, staticOnly: true });
    },
  };
});

const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });
const harder = (g: GameSpec) => {
  const s = structuredClone(g);
  s.enemies[0]!.toughness = Math.min(5, s.enemies[0]!.toughness + 1) as typeof s.enemies[0]["toughness"];
  return parseSpec(s);
};
const prove = (before: GameSpec) => {
  const s = reviseSetup(before, "Make it harder", triageOut({ areas: ["balance"] }));
  return proveDirect(runFor(s), before, harder(before), { balance: {}, bias: {}, carried: {}, balanced: true, allBosses: true, check: unmeasured, confirm: async () => ({ won: true, note: "fake" }) as never });
};

describe("full verification of an edited stored open world carries its known conditions", () => {
  it("a key handed out early is passed as known and is a warning, not a stop", async () => {
    fullCalls.length = 0;
    const proof = await prove(keyEarlyVale());
    expect(fullCalls).toHaveLength(1);
    expect(fullCalls[0]!.known?.some((k) => k.startsWith("open.key_early|"))).toBe(true);
    expect(proof.failed).toBeUndefined();
    expect(proof.report.issues.find((i) => i.code === "open.key_early")?.severity).toBe("warn");
  }, 120_000);

  it("a game without such a condition is verified with no known conditions", async () => {
    fullCalls.length = 0;
    await prove(settle(parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!))));
    expect(fullCalls).toHaveLength(1);
    expect(fullCalls[0]!.known).toBeUndefined();
  }, 120_000);
});

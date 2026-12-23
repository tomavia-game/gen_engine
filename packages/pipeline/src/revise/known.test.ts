import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { proveDirect } from "./direct";
import { keyEarlyVale } from "./known.fixture";
import { reviseSetup, runFor, triageOut } from "./testkit";
import type { CheckBossFight } from "./confirm";

const unmeasured: CheckBossFight = (spec) => ({ measured: false, pass: false, difficulty: spec.meta.difficulty, profile: "average" });

describe("a stored open world with a known condition, edited for difficulty", () => {
  it("its full verification runs the playtests", async () => {
    const before = keyEarlyVale();
    const plain = await runVerify(before, { staticOnly: true });
    expect(plain.report.issues.some((i) => i.code === "open.key_early" && i.severity === "error")).toBe(true);
    const after = structuredClone(before);
    after.enemies[0]!.toughness = Math.min(5, after.enemies[0]!.toughness + 1) as typeof after.enemies[0]["toughness"];
    const s = reviseSetup(before, "Make it harder", triageOut({ areas: ["balance"] }));
    const proof = await proveDirect(runFor(s), before, parseSpec(after), { balance: {}, bias: {}, carried: {}, balanced: true, allBosses: true, check: unmeasured, confirm: async () => ({ won: true, note: "fake" }) as never });
    expect(proof.report.playtests.length).toBeGreaterThan(0);
    expect(proof.report.issues.find((i) => i.code === "open.key_early")?.severity).toBe("warn");
  }, 1_200_000);
});

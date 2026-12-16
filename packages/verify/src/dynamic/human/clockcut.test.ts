/**
 * Integration review A2: a boss the clock left unmeasured ships no harder than written. The balance stage before the
 * human stage may have multiplied the Bit Bounce boss's health (it shipped at x3.76 once); with no time for the test
 * player, its health and damage multipliers end at most 1, and the creator's line says it was not tested.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";

const raw = JSON.parse(readFileSync(new URL("./fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown };
const REF = "metastable";

describe("a boss the clock left unmeasured", () => {
  it("ships with no multiplier above as written, and the line says it was not tested with our test player", async () => {
    const { report } = await verify(parseSpec(raw.spec), { human: { clockMs: 0 } });
    expect(report.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(true);
    expect(report.balance[`${REF}.hp`] ?? 1).toBeLessThanOrEqual(1);
    expect(report.balance[`${REF}.damage`] ?? 1).toBeLessThanOrEqual(1);
    expect(report.human!.line).toMatch(/Metastable was not tested with our test player/);
  }, 120_000);

  it("a stored balance above x1 for the boss still ships at most x1 when the clock cuts before measuring", async () => {
    // With the human stage on the balance stage writes no boss keys, so the test above holds even without the
    // clamp; a revision's stored balance (VerifyOptions.keep) puts the boss above x1 before the human stage.
    const { report } = await verify(parseSpec(raw.spec), { human: { clockMs: 0 }, keep: { balance: { [`${REF}.hp`]: 3.76, [`${REF}.damage`]: 1.5 } } });
    expect(report.issues.some((i) => i.code === "human.boss_unmeasured")).toBe(true);
    expect(report.balance[`${REF}.hp`] ?? 1).toBeLessThanOrEqual(1);
    expect(report.balance[`${REF}.damage`] ?? 1).toBeLessThanOrEqual(1);
  }, 120_000);
});

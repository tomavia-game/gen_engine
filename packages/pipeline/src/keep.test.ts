import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { verifyKeeping } from "./keep";

const raw = JSON.parse(readFileSync(new URL("../../verify/src/dynamic/fixtures/study/pumpkin-watch.json", import.meta.url), "utf8")) as { spec: GameSpec; balance: Record<string, number> };

describe("verifyKeeping", () => {
  it("keeps the stored numbers of an untouched boss and leaves the creator's bias keys to the caller", async () => {
    const stored = { ...raw.balance, "bias.harvest_moon_stag.hp": 0.8 };
    const { report } = await verifyKeeping(raw.spec, stored, [], { human: { budgetMs: 10_000_000 } });
    expect(report.balance["harvest_moon_stag.hp"]).toBe(1.46);
    expect(report.balance["harvest_moon_stag.damage"]).toBe(1.05);
    expect(Object.keys(report.balance).some((k) => k.startsWith("bias."))).toBe(false);
    expect(report.kept).toEqual(expect.arrayContaining(["harvest_moon_stag.damage", "harvest_moon_stag.hp"]));
    expect(report.retuned).toEqual([]);
  }, 300_000);
});

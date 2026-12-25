import { describe, expect, it } from "vitest";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { verify } from "../index";

describe("a shaped game passes everything a generated game must pass", () => {
  for (const [name, make] of Object.entries(shapeFixtures)) it(name, async () => {
    const { report } = await verify(make());
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message}`)).toEqual([]);
    expect(report.issues.filter((i) => i.fixed).map((i) => i.message)).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
    expect(report.playtests.some((p) => p.profile)).toBe(true);
  }, 60000);
});

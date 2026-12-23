import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";

const bundle = JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-14/bundles/drowned-archive.json", import.meta.url), "utf8"));
const REF = "ink_warden";

describe("a main run lost at an untuned boss (The Drowned Archive)", () => {
  it("is tuned by the human stage and then finished, instead of being left as it was", async () => {
    const spec = parseSpec(bundle.spec);
    const { report } = await verify(spec, { seeds: [spec.meta.seed] });
    expect(report.playtests[0]!.outcome).toBe("lost");
    expect(report.human?.bosses.some((b) => b.ref === REF)).toBe(true);
    expect(Object.keys(report.balance).some((k) => k.startsWith(`${REF}.`))).toBe(true);
    expect(report.playtests.slice(1).some((p) => p.outcome === "won")).toBe(true);
    expect(report.issues.some((i) => i.code === "balance.failed" || i.code === "human.boss_hard")).toBe(false);
  }, 300_000);
});

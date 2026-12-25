import { describe, expect, it } from "vitest";
import { verify } from "..";
import { POUR_GAMES } from "./fixtures/pour";

describe("two whole games that need what the player throws", () => {
  for (const [id, spec] of Object.entries(POUR_GAMES))
    it(`${id}: the bots win it, solve every chamber on the way and cannot do it without`, async () => {
      const { report } = await verify(spec, { seeds: [1, 2] });
      if (process.env.POUR_LOG) (await import("node:fs")).appendFileSync(process.env.POUR_LOG, `${JSON.stringify({ issues: report.issues.map((i) => `${i.severity} ${i.code} ${i.message}`), signature: report.signature, plays: report.playtests.map((p) => [p.seed, p.outcome, p.seconds, p.deaths, p.stuck]) }, null, 1)}\n`);
      expect(report.issues.filter((i) => i.severity === "error" && !i.fixed)).toEqual([]);
      expect(report.playtests.length).toBeGreaterThan(1);
      for (const p of report.playtests) expect(p.outcome).toBe("won");
      expect(report.signature).toMatchObject({ finale: true, without: "blocked", regions: 3 });
      expect(report.signature!.passed).toBe(report.signature!.sites);
    }, 600_000);
});

import { readFileSync } from "node:fs";
import { expect, describe, it, vi } from "vitest";
import { parseSpec, type HumanBossResult } from "@gen/spec";
import { createVerify } from "../../index";

vi.mock("../balance", async (orig) => {
  const real = await orig<typeof import("../balance")>();
  return { ...real, playFrom: (...a: Parameters<typeof real.playFrom>) => stuck(real.playFrom(...a)) };
});
vi.mock("../playtest", async (orig) => {
  const real = await orig<typeof import("../playtest")>();
  return {
    ...real,
    playthrough: (...a: Parameters<typeof real.playthrough>) => {
      const p = real.playthrough(...a);
      if (a[2]?.human) stuck(p.run);
      return p;
    },
  };
});
function stuck<T extends { result: { outcome: string } }>(run: T): T {
  run.result.outcome = "softlock";
  return run;
}
const { humanLine, sayWhatShips } = await import("./stage");
const { HUMAN } = await import("@gen/spec");

const spec = parseSpec(JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-23/data/derelict-nine/bundle.json", import.meta.url), "utf8")).spec);
spec.meta.seed = 10;
const measured = (ref: string): HumanBossResult => ({ ref, tries: 2, wonShare: 1, firstTryShare: 0.33, seconds: 60, hpLostPct: 60, verdict: "ok", judged: 3, eased: true });
const line = (bosses: HumanBossResult[], testedHarder: string[] = []) => humanLine(spec, "standard", HUMAN.average, bosses, 0, "unproven", "did not get to the end when playing it through", [], [], [], [], [], testedHarder);

describe("a step back in the human stage (#334, Hollow Orbit)", () => {
  it("keeps the easing of bosses nobody won when both whole runs got stuck elsewhere, and the line says only what ships", async () => {
    const { report } = await createVerify()(structuredClone(spec), {});
    const balance = report.balance ?? {};
    expect(report.issues.map((i) => i.code)).toContain("balance.stepped_back");
    const softened = spec.bosses.filter((b) => report.human!.line.includes("made easier than written") && report.human!.bosses.find((x) => x.ref === b.id)?.eased);
    expect(softened.map((b) => b.id)).toEqual(["vine_warden"]);
    for (const b of softened) expect(Math.min(balance[`${b.id}.hp`] ?? 1, balance[`${b.id}.damage`] ?? 1), b.id).toBeLessThan(1);
    const applied = report.issues.find((i) => i.code === "balance.applied")!.message;
    const wonWith = Object.fromEntries([...applied.matchAll(/([\w.]+) x([\d.]+\d)/g)].map(([, k, v]) => [k!, Number(v)]));
    for (const [k, v] of Object.entries(balance)) expect(v, k).toBeLessThanOrEqual(wonWith[k] ?? 1);
  }, 300_000);

  it("does not call a boss easier that ships as written", () => {
    const bosses = [measured("vine_warden"), measured("hive_heart")];
    sayWhatShips(bosses, { "hive_heart.hp": 0.4 });
    expect(line(bosses)).toContain("Hive Heart was made easier than written");
    expect(line(bosses)).not.toContain("Vine Warden");
  });

  it("says that a boss was tested at harder numbers than it ships with", () => {
    const { eased: _eased, ...plain } = measured("hive_heart");
    expect(line([plain], ["hive_heart"])).toContain("Hive Heart was tested at harder numbers than the game has");
    expect(line([plain])).not.toContain("harder numbers");
  });
});

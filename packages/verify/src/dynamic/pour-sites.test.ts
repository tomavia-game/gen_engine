import { describe, expect, it } from "vitest";
import { appendFileSync } from "node:fs";
import { POUR_SITES, pourLab } from "@gen/worldgen";
import { passableWithout } from "./sites/without";
import { playPourSite, pourSpec } from "./pour-kit";

const SEEDS = Number(process.env.POUR_SEEDS ?? 20);
const ONLY = process.env.POUR_KIND;

for (const view of ["side", "top"] as const)
  describe(`pour sites, ${view} view, played on ${SEEDS} seeds each`, () => {
    for (const k of POUR_SITES.filter((x) => x.views.includes(view) && (!ONLY || ONLY.split(",").includes(x.kind))))
      it(`${k.kind} with ${k.substance}`, () => {
        const lost: string[] = [];
        let tries = 0;
        let hurt = 0;
        for (let seed = 1; seed <= SEEDS; seed++) {
          const r = playPourSite(view, k, seed);
          if (!r) continue;
          const t = r.tries[0];
          tries += t?.tries ?? 0;
          hurt += r.damage;
          if (!r.passed) lost.push(`seed ${seed}: ${t?.tries} tries, ${t?.note}`);
        }
        if (process.env.POUR_LOG) appendFileSync(process.env.POUR_LOG, `${view} ${k.kind} ${k.substance}: ${SEEDS - lost.length}/${SEEDS}, ${(tries / SEEDS).toFixed(2)} tries, ${(hurt / SEEDS).toFixed(1)} damage\n  ${lost.slice(0, 4).join("\n  ")}\n`);
        expect(lost).toEqual([]);
      }, 240_000);
  });

describe("pour sites, played by the average test player", () => {
  for (const view of ["side", "top"] as const)
    it(`${view}: every kind within two tries`, () => {
      const hard: string[] = [];
      for (const k of POUR_SITES.filter((x) => x.views.includes(view)))
        for (let seed = 1; seed <= 6; seed++) {
          const r = playPourSite(view, k, seed, false, true);
          if (r && (!r.passed || r.tries[0]!.tries > 2)) hard.push(`${k.kind} ${k.substance} ${seed}: ${r.tries[0]?.tries} tries, ${r.tries[0]?.note}`);
        }
      expect(hard).toEqual([]);
    }, 240_000);
});

describe("pour sites, played without the power", () => {
  for (const view of ["side", "top"] as const)
    it(`${view}: nobody gets through by the plan or by running and jumping`, () => {
      const open: string[] = [];
      for (const k of POUR_SITES.filter((x) => x.views.includes(view)))
        for (let seed = 1; seed <= 3; seed++) {
          const spec = pourSpec(view, k, "tap", 1 + (seed % 5));
          const world = pourLab(spec, k, seed);
          if (!world) continue;
          if (passableWithout(spec, world, world.startArea, world.areas[world.startArea]!.sites![0]!, seed)) open.push(`${k.kind} ${k.substance} ${seed}`);
        }
      expect(open).toEqual([]);
    }, 240_000);
});

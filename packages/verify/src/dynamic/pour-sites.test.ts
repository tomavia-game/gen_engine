import { describe, expect, it } from "vitest";
import { appendFileSync } from "node:fs";
import { POUR_SITES } from "@gen/worldgen";
import { playPourSite } from "./pour-kit";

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
          tries += r.tries;
          hurt += r.hurt;
          if (!r.ok) lost.push(`seed ${seed}: ${r.why}`);
        }
        if (process.env.POUR_LOG) appendFileSync(process.env.POUR_LOG, `${view} ${k.kind} ${k.substance}: ${SEEDS - lost.length}/${SEEDS}, ${(tries / SEEDS).toFixed(2)} tries, ${(hurt / SEEDS).toFixed(1)} damage\n  ${lost.slice(0, 4).join("\n  ")}\n`);
        expect(lost).toEqual([]);
      }, 240_000);
  });

/**
 * The oracle's tie-break (OracleOpts.tieBreak: among plans hit at the same moment, the one that leaves the danger
 * soonest) came in with the tall-boss floors it helps prove. This holds it apart from them: on the dodge suite
 * as it was (a boss of normal size against a dash and a double jump, where no body floor applies), the oracle
 * without the tie-break still takes no hit, the same as with it (dodge-side and dodge-top). So the tie-break
 * loosens nothing the old proof proved. GEN_DODGE_MATRIX=1 also runs both and names the patterns whose path changed.
 */
import { describe, expect, it } from "vitest";
import { BOSS_PATTERNS } from "@gen/spec";
import { bossFight, runOracle } from "./dodge-kit";
import { attacksFor } from "./dodge-suite";
import { harmBand, harmHalfWidth } from "./helpers";
import { stalkClear } from "./movement";

for (const view of ["side", "top"] as const) {
  describe(`boss dodge (${view}) without the oracle's tie-break`, () => {
    for (const id of Object.keys(BOSS_PATTERNS)) {
      it(`${id}: no hit without the tie-break, and no body floor applies`, () => {
        const phases = [{ untilHpPct: 0, attacks: attacksFor(id), bark: "" }];
        const a = bossFight(view, phases);
        expect(harmBand(a.g, a.boss)).toBe(Infinity);
        expect(harmHalfWidth(a.g, a.boss)).toBe(Infinity);
        expect(stalkClear(a.boss, a.g)).toBe(0);
        const off = runOracle(a.g, a.boss, 1500, undefined, false);
        expect(off.hurts, `${id}: hit without the tie-break (first at tick ${off.firstHurt})`).toBe(0);
        if (process.env.GEN_DODGE_MATRIX === "1") {
          const b = bossFight(view, phases);
          const on = runOracle(b.g, b.boss, 1500);
          expect(on.hurts).toBe(0);
          if (on.trace !== off.trace) console.log(`tie-break changed the path: ${view} ${id}`);
        }
      }, 300_000);
    }
  });
}

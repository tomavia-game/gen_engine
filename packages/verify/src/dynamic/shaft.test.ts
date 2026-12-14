/**
 * #97: a wall-jump shaft right after a landing (Tick Tock Climb's Weight Shaft, reconstructed in
 * docs/study/2026-12-14/data/clockwork-mouse/repro/). The study's own narrowing: a `side_vertical`
 * region whose `vertical` beat follows the opening landing (recon-v1, recon-v3, recon-shaft_only)
 * softlocks the bot on every skill with 0 jumps tried while checkWorld passes; the same region with
 * `hazards` first (recon-noshaft, recon-v2) or with a `teach wall_jump` shaft (recon-shaft_forced)
 * plays through.
 *
 * Cause: the side navigator's wall-jump column (nav-side.ts `wallColumn`) asked every row above 70% of
 * a plain jump to be in a shaft or beside a wall. The shaft is entered at floor level, so its mouth
 * (open on both sides for a row or two above the floor) failed that test in the inner columns, and the
 * column against the outer wall was blocked by a one-tile foothold in it: no column, no route, 0 jumps.
 * Fails on the round's base f6758bc6 and on this branch before the fix.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld, checkWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

const REPRO = "../../../../docs/study/2026-12-14/data/clockwork-mouse/repro/";

function agree(file: string): { checked: boolean; crossed: boolean } {
  const raw = JSON.parse(readFileSync(new URL(`${REPRO}${file}.json`, import.meta.url), "utf8"));
  const st = runStatic(parseSpec(raw.spec ?? raw), {});
  const seed = st.spec.meta.seed;
  const world = buildWorld(st.spec, seed);
  const checked = checkWorld(st.spec, world).ok;
  const { run } = playthrough(st.spec, world, { seed, skill: "high", hints: planHints({ static: st }), balance: raw.balance });
  return { checked, crossed: run.result.regionsVisited.includes("clock_face") };
}

describe("wall-jump shaft after a landing (#97): checkWorld and the high bot agree", () => {
  it("recon-shaft_forced (a teach wall_jump shaft): both pass", () => {
    expect(agree("recon-shaft_forced")).toEqual({ checked: true, crossed: true });
  }, 120_000);

  for (const f of ["recon-v1", "recon-v3", "recon-shaft_only"]) {
    it(`${f} (vertical beat right after the landing): both pass`, () => {
      expect(agree(f)).toEqual({ checked: true, crossed: true });
    }, 120_000);
  }
});

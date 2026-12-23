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

/**
 * #97: a wall-jump shaft right after a landing (Tick Tock Climb's Weight Shaft, reconstructed in
 * docs/study/2026-12-14/data/clockwork-mouse/repro/recon-shaft_forced.json). The study saw
 * checkWorld pass a world the high bot could not climb; the checker and the bot must agree.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld, checkWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("wall-jump shaft after a landing (#97)", () => {
  it("clockwork-mouse recon: checkWorld and the high bot agree on the shaft", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/data/clockwork-mouse/repro/recon-shaft_forced.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec ?? raw), {});
    const seed = st.spec.meta.seed;
    const world = buildWorld(st.spec, seed);
    const checked = checkWorld(st.spec, world).ok;
    const { run } = playthrough(st.spec, world, { seed, skill: "high", hints: planHints({ static: st }), balance: { "brass_owl.hp": 0.38, "brass_owl.damage": 0.13 } });
    const crossed = run.result.regionsVisited.includes("clock_face");
    expect({ checked, crossed }).toEqual({ checked: true, crossed: true });
  }, 120_000);
});

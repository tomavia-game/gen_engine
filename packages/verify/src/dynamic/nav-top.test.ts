/**
 * Top-view hazard routing (#99): on Pearls in the Snow's world seed 2 the Cold Cellar's spike room
 * has a free lane; the mid bot used to cut through the spikes beside it, die five times and
 * softlock. It now takes the free lane.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("top-view hazard routing (#99)", () => {
  it("hotel-heron, world seed 2: the mid bot crosses the Cold Cellar's spike room without a death", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec), {});
    const seed = 2;
    const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: "mid", balance: raw.balance, hints: planHints({ static: st }) });
    const r = run.result;
    expect(r.stuck, JSON.stringify(r.stuck)).toBeUndefined();
    expect(r.outcome).toBe("won");
    expect(run.regions.cold_cellar?.deaths ?? 0).toBe(0);
  }, 60_000);
});

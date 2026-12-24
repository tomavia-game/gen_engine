import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("survive the waves", () => {
  it("pumpkin-watch: the mid bot clears Survive 5 waves and finishes the quest", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec), {});
    const seed = st.spec.meta.seed;
    const { run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: "mid", hints: planHints({ static: st }) });
    const r = run.result;
    expect(r.stuck, JSON.stringify(r.stuck)).toBeUndefined();
    expect(r.outcome).toBe("won");
    expect(r.questsDone).toContain("guard_the_field");
  }, 60_000);
});

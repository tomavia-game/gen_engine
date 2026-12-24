import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("two block-and-plate rooms in one place", () => {
  it("museum-night, world seed 5: the bot leaves the first block on its plate and pushes the second", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/museum-night.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec), {});
    const { run } = playthrough(st.spec, buildWorld(st.spec, 5), { seed: 5, skill: "mid", balance: raw.balance, hints: planHints({ static: st }) });
    expect(run.result.outcome, JSON.stringify(run.result.stuck)).toBe("won");
  }, 60_000);
});

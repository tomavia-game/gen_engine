import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NO_INPUT, SIM_GUIDE_REACH, parseSpec, type GameSpec, type Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

const raw = JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/palm-castaway.json", import.meta.url), "utf8"));
const spec = parseSpec(raw.spec);
const world = buildWorld(spec, spec.meta.seed);

function camp(sim: number | undefined): Sim {
  const s: GameSpec = { ...spec, meta: { ...spec.meta, sim } };
  const g = createSim({ spec: s, world, seed: spec.meta.seed, balance: raw.balance, autostart: true });
  g.step(NO_INPUT);
  g.inject({ area: "open", pos: { x: 76, y: 96 }, items: { wood_pick: 1, plank: 8, fibre: 4 }, quests: { tools_from_driftwood: 1 } });
  for (let i = 0; i < 31; i++) g.step(NO_INPUT);
  return g;
}

describe("the first stone of Raft Home (#347)", () => {
  it("is in the Palm Jungle at version 4, not across the shut Ash Slopes", () => {
    const now = camp(SIM_GUIDE_REACH).state.guide!;
    expect(now.instruction).toContain("Palm Jungle");
    expect(now.instruction).not.toContain("Ash Slopes");

  });

  it("a game below version 4 marks what it marked before", () => {
    for (const v of [undefined, 3]) {
      const old = camp(v).state.guide!;
      expect(old.instruction).toContain("Ash Slopes");
      expect(old.target).toMatchObject({ x: 125.5, y: 79.5 });
    }
  });
});

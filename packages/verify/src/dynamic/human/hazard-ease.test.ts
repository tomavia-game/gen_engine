import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HAZARD_EASE, parseSpec, type GameSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import type * as Playtest from "../playtest";

const seen = vi.hoisted(() => ({ balances: [] as Record<string, number>[] }));

vi.mock("../playtest", async (original) => {
  const real = await original<typeof Playtest>();
  const playthrough: typeof real.playthrough = (spec, world, o) => {
    const out = real.playthrough(spec, world, o);
    if (!o.human) return out;
    seen.balances.push({ ...o.balance });
    if (seen.balances.length > 1) return out;
    const id = Object.keys(out.run.regions).find((x) => !spec.regions.find((r) => r.id === x)?.boss)!;
    out.bot.waves.length = 0;
    for (const x of Object.values(out.run.regions)) x.deaths = 0;
    const r = out.run.regions[id]!;
    out.run.result.outcome = "lost";
    out.run.result.bossFights = {};
    r.deaths = 1;
    r.hurt = { enemies: {}, hazards: { spikes: 100 }, boss: 0, other: 0, falls: [{ enemies: 0, by: {}, hazard: "spikes", fight: false }] };
    return out;
  };
  return { ...real, playthrough };
});

const mine = (sim: number): GameSpec => {
  const spec = parseSpec(JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-17/bundles/flooded-mine.json", import.meta.url), "utf8")).spec);
  spec.meta.sim = sim;
  return spec;
};

describe("one life: a run lost on spikes eases the spikes and is played again (#301)", () => {
  beforeEach(() => { seen.balances.length = 0; });

  it("at version 4 the second run has the softer hazards, no enemy is eased, and the report says so", async () => {
    const { report } = await verify(mine(4));
    const said = (code: string) => report.issues.find((i) => i.code === code)?.message ?? "";
    expect(seen.balances).toHaveLength(2);
    expect(seen.balances[0]![HAZARD_EASE.key]).toBeUndefined();
    expect(seen.balances[1]).toEqual({ ...seen.balances[0], [HAZARD_EASE.key]: 0.5 });
    expect(report.balance[HAZARD_EASE.key]).toBe(0.5);
    expect(said("human.region_hard")).toContain("its enemies keep their numbers, because they did not cause it. The whole game now has hazard damage at x0.5.");
    expect(said("human.run_eased")).toContain("with hazard damage at x0.5 it played the whole game again and finished");
    expect(said("human.run_lost")).toBe("");
  }, 300_000);

  it("at version 3 nothing can be eased, so the run is lost as before", async () => {
    const { report } = await verify(mine(3));
    expect(seen.balances).toHaveLength(1);
    expect(report.balance[HAZARD_EASE.key]).toBeUndefined();
    expect(report.issues.find((i) => i.code === "human.run_lost")!.message).toContain("its enemies did not cause the fall");
  }, 300_000);
});

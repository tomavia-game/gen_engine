import { describe, expect, it } from "vitest";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { fixture } from "../testkit";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("a bounce pad on the route (#292)", () => {
  for (const seed of [1, 3]) {
    it(`side_emberwake with a pad in Pinewood, world seed ${seed}: the mid bot steers off it and wins`, () => {
      const raw = fixture("side_emberwake");
      raw.objects.push({ ...raw.objects[0]!, id: "ob_pad", type: "bounce_pad", name: "Pad", region: "pinewood", at: "", item: "", flag: "", text: "", hidden: false, gate: undefined });
      const st = runStatic(raw, {});
      const world = buildWorld(st.spec, seed);
      expect(world.areas.pinewood!.spawns.some((s) => s.ref === "ob_pad")).toBe(true);
      const { run } = playthrough(st.spec, world, { seed, skill: "mid", hints: planHints({ static: st }) });
      expect(run.result.stuck, JSON.stringify(run.result.stuck)).toBeUndefined();
      expect(run.result.outcome).toBe("won");
    }, 120_000);
  }
});

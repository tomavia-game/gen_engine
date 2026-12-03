/**
 * The whole pipeline with fake models and elements on: the encounters stage is
 * shown the shortlist, its answer gives an enemy a library behaviour by id,
 * compile inlines it, and the game verifies with the behaviour still in it.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { BEHAVIOR_ELEMENTS } from "@gen/design";
import type { GameSpec } from "@gen/spec";
import { runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { decompile } from "../compile/decompile";
import type { JsonRequest } from "../providers/types";
import { ELEMENTS_INSTRUCTION } from "./prompt";

describe("a game made with a library behaviour", () => {
  vi.setConfig({ testTimeout: 240_000 });

  for (const name of ["side_emberwake", "top_lanternfox"] as const) {
    it(`${name}: the encounters stage sees the shortlist, and the game verifies with the element in it`, async () => {
      const spec: GameSpec = FIXTURES[name]!;
      // The first offered element that fits one of the fixture's enemies (not the spawner nest).
      let chosen: { id: string; enemy: string } | null = null;
      let encountersReq: JsonRequest | null = null;
      const pick = (req: JsonRequest) => {
        encountersReq = req;
        const offered = [...(req.context ?? "").matchAll(/^- ([a-z0-9_]+) \(/gm)].map((m) => m[1]!);
        for (const id of offered) {
          const el = BEHAVIOR_ELEMENTS.find((e) => e.id === id)!;
          const host = spec.enemies.find((e) => e.archetype !== "spawner" && el.archetypes.includes(e.archetype));
          if (host) {
            chosen = { id, enemy: host.id };
            break;
          }
        }
        return { ...decompile(spec).encounters, behaviors: chosen ? [{ ...chosen, states: [] }] : [] };
      };
      const clock = new VirtualClock();
      const meter = new CostMeter();
      const models = new FakeModels(spec, clock, meter, { answers: { encounters: pick } });
      const h = fakeHost({ env: { PIPELINE_ELEMENTS: "1" } });
      const i = await intake("a test game", h.host, { models, meter, clock });
      const { output } = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });

      expect(encountersReq!.context?.startsWith(ELEMENTS_INSTRUCTION)).toBe(true);
      expect(chosen, "no offered element fits this fixture").not.toBeNull();
      const out = output.bundle.spec;
      const host = out.enemies.find((e) => e.id === chosen!.enemy)!;
      expect(host.behavior).toBe(chosen!.id);
      const el = BEHAVIOR_ELEMENTS.find((e) => e.id === chosen!.id)!;
      expect(out.behaviors.find((b) => b.id === chosen!.id)!.states.map((s) => s.id)).toEqual(el.behavior.states.map((s) => s.id));
      expect(output.report.issues.filter((x) => x.severity === "error")).toEqual([]);
      expect(output.report.ok).toBe(true);
      expect(output.report.playtests.some((p) => p.outcome === "won")).toBe(true);
    });
  }
});

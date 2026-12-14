/**
 * The accusation cannot be reached before its stages are done, in the sim (review of c453617a, finding 4).
 * The specs are the detective evidence record with the accusation reached three ways, written by
 * packages/pipeline/src/compile/gate-variants.ts (`gateVariant`): "last" (its start is the last start, the
 * one the sim falls back to), "choice" (a choice of the greeting leads to it) and "next" (the greeting runs
 * straight into it). Talking to Mrs. Crane early never reaches it; once the stage before the choice has
 * passed, it is offered.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { Game } from "@gen/sim";
import { advanceDialogue, chooseDialogue, startDialogue } from "@gen/sim/logic/dialogue";
import { completeStage } from "@gen/sim/logic/quests";
import { run } from "@gen/sim/testing";
import { buildWorld } from "@gen/worldgen";

const load = (k: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`./fixtures/accusation-gate-${k}.spec.json`, import.meta.url), "utf8")));

function play(spec: GameSpec) {
  const g = new Game({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, autostart: true });
  for (let i = 0; i < 600 && g.d.state.mode !== "playing"; i++) run(g, 1);
  const q = spec.quests.find((x) => x.id === spec.win.ref)!;
  /** Every node the conversation shows, following enabled choices (the first) and next, until it ends. */
  const talk = (pickFirstEnabled = true): string[] => {
    const seen: string[] = [];
    startDialogue(g, "mrs_crane_talk", "mrs_crane");
    for (let i = 0; i < 12 && g.d.dialogue; i++) {
      seen.push(g.d.dialogue.node);
      const choices = g.state.dialogue?.choices ?? [];
      if (choices.length) {
        const k = choices.findIndex((c) => c.enabled);
        if (k < 0 || !pickFirstEnabled) break;
        chooseDialogue(g, k);
      } else advanceDialogue(g);
    }
    if (g.d.dialogue) g.d.dialogue = null, (g.d.state.mode = "playing");
    return seen;
  };
  return { g, q, talk };
}

describe("the accusation waits for its stages in the sim", () => {
  for (const k of ["last", "choice", "next"]) {
    it(`${k}: talking to Mrs. Crane early never reaches the accusation; at the last stage it does`, () => {
      const { g, q, talk } = play(load(k));
      completeStage(g, q.id); // the giver's talk
      expect(talk()).not.toContain("accuse");
      while (g.d.quests.find((x) => x.id === q.id)!.stage < q.stages.length - 1) completeStage(g, q.id);
      run(g, 2);
      expect(talk()).toContain("accuse");
    });
  }
});

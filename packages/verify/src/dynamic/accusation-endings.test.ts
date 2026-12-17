/**
 * Both endings of a mystery, played by the bot (#272). The game is round D's "Pearls in the Snow" compiled
 * from its authored sections (fixtures/hotel-heron.spec.json; packages/pipeline/src/compile/hotel-heron.test.ts
 * checks the file is current): the quest ends on the accusation, the right name wins, a wrong name loses.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type SimEvent } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { Bot } from "./bot";
import { planHints } from "./shared";
import { runStatic } from "../static";

const spec = parseSpec(JSON.parse(readFileSync(new URL("../fixtures/hotel-heron.spec.json", import.meta.url), "utf8")));

function play(wrongFirst: boolean) {
  const seed = spec.meta.seed;
  const ends: Extract<SimEvent, { t: "end" }>[] = [];
  const sim = createSim({ spec, world: buildWorld(spec, seed), seed });
  const bot = new Bot(sim, spec, { seed, skill: "mid", maxSeconds: 1800, hints: planHints({ static: runStatic(spec) }), onEvents: (ev) => { for (const e of ev) if (e.t === "end") ends.push(e); } });
  if (wrongFirst) {
    // A player who names the first guest offered instead of the culprit.
    bot.brain.choose = (_d, choices) => {
      const i = choices.findIndex((c) => c.enabled && c.text.startsWith("Accuse "));
      return i >= 0 ? i : choices.findIndex((c) => c.enabled);
    };
  }
  return { run: bot.run(), ends };
}

describe("round D's mystery, both endings", () => {
  it("the bot questions the guests, names the culprit and wins", () => {
    const { run, ends } = play(false);
    expect(run.result.stuck?.objective ?? "").toBe("");
    expect(run.result.outcome).toBe("won");
    expect(ends.map((e) => e.result)).toEqual(["won"]);
  }, 120_000);

  it("a wrong name ends the game as lost, with a line that says so", () => {
    const { run, ends } = play(true);
    expect(ends[0]?.result).toBe("lost");
    expect(ends[0]?.text).toMatch(/is not the one\. Look again at your clues/);
    expect(run.result.outcome).toBe("lost");
  }, 120_000);
});

/**
 * #199: a wave defence lost when the guarded thing falls. On the stored Straw Sentinel with its guard rule written
 * (guardPylons: a defend stage on a Lantern Pumpkin and a rule that loses the game when it falls), the mid bot chased
 * foes across the sealed wave room and the pumpkin fell (stream E: seed 884243080 lost at 13.5 s). The bot now holds by a
 * target whose fall loses the game and fights only near it (verify bot.ts `guardRect`, which holds for every defend stage of a regional game).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { guardPylons } from "./guard";

describe("the bot guards a target whose fall loses the game (#199)", () => {
  it("Straw Sentinel with its guard rule, seed 884243080: the mid bot wins the defence", async () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/data/pumpkin-watch/bundle.json", import.meta.url), "utf8")) as { spec: unknown };
    const spec = parseSpec(raw.spec);
    // Two report lines since the regional stream's rewrite: the defend stage added, and the loss on its fall.
    expect(guardPylons(spec).length).toBe(2);
    spec.meta.seed = 884243080;
    const { report } = await runVerify(parseSpec(spec), { human: { off: true } });
    const main = report.playtests[0]!;
    expect(main.outcome, JSON.stringify(main.stuck ?? {})).toBe("won");
  }, 600_000);
});

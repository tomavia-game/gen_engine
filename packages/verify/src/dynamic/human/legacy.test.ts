/**
 * The bots without a person at the controls are untouched by the human model. The numbers below were
 * recorded on 2026-12-14 from commit d90af96 (main before stream G: no human model at all) and are
 * identical on 5efe50b (the model added). A deliberate change to the sim, worldgen or the bots moves
 * them: re-record them then (run this file, copy the received values) and say so in the commit. An
 * accidental change from the human layer must not.
 *
 * Re-recorded for the body rule (FEEL.bossBodyInAttackOnly, on; stream C): with a boss's body harmless outside its
 * body attacks, every boss fight plays out differently, so five of the six runs moved from the boss on (top_lanternfox
 * mid did not). The claim is unchanged: the bots without a person are untouched by the human model, on that premise.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { fixture } from "../../testkit";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import type { SkillLevel } from "../skill";

const RECORDED: Record<string, { outcome: string; seconds: number; deaths: number; kills: number; damageTaken: number; hash?: string }> = {
  "side_emberwake mid": { outcome: "won", seconds: 156, deaths: 0, kills: 13, damageTaken: 51, hash: "d2bdecb39c98630b" },
  "top_lanternfox mid": { outcome: "won", seconds: 119, deaths: 0, kills: 19, damageTaken: 136, hash: "253a200e3a329c08" },
  "side_emberwake low": { outcome: "lost", seconds: 187.1, deaths: 2, kills: 9, damageTaken: 220 },
  "top_lanternfox low": { outcome: "lost", seconds: 148.8, deaths: 2, kills: 20, damageTaken: 269 },
  "side_emberwake high": { outcome: "won", seconds: 155.2, deaths: 0, kills: 11, damageTaken: 79 },
  "top_lanternfox high": { outcome: "won", seconds: 112.7, deaths: 0, kills: 21, damageTaken: 68 },
};

describe("the bots without a person are as before the human model", () => {
  for (const name of ["side_emberwake", "top_lanternfox"] as const) {
    for (const skill of ["mid", "low", "high"] as SkillLevel[]) {
      it(`${name}, ${skill} bot: same playthrough as recorded before the model`, () => {
        const st = runStatic(fixture(name), {});
        const seed = st.spec.meta.seed;
        const { bot, run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill, hints: planHints({ static: st }) });
        expect(bot.human).toBeNull();
        const r = run.result;
        const want = RECORDED[`${name} ${skill}`]!;
        const got = { outcome: r.outcome, seconds: r.seconds, deaths: r.deaths, kills: r.kills, damageTaken: r.damageTaken, ...(want.hash ? { hash: createHash("sha256").update(JSON.stringify(r)).digest("hex").slice(0, 16) } : {}) };
        expect(got).toEqual(want);
      });
    }
  }
});

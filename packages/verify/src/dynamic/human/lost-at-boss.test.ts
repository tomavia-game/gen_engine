/**
 * A main run lost at a boss nobody had tuned (study game The Drowned Archive, found by stream L): balance leaves
 * bosses to the human stage when the profile is on, and the human stage used to return early on the stage replay
 * that failed with the untuned boss (inject.quest_stage), which it excused only for a WON main run. No pass tuned
 * the Ink Warden and the report failed. Now the stage runs, tunes the boss and the game is finished with the new
 * numbers.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";

const bundle = JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-14/bundles/drowned-archive.json", import.meta.url), "utf8"));
const REF = "ink_warden";

describe("a main run lost at an untuned boss (The Drowned Archive)", () => {
  it("is tuned by the human stage and then finished, instead of being left as it was", async () => {
    const spec = parseSpec(bundle.spec);
    // Premise, the body rule (FEEL.bossBodyInAttackOnly, on): with the body harmless outside its body attacks the mid
    // bot's main run beats the Warden as stored, so the fault's setting no longer arises from the bundle alone. The
    // Warden is made the boss it loses to, every attack one power higher (the main run gives up on it after 2 failed
    // attempts). (More toughness would do it too, but the invulnerable bot of the inject stage then runs out of time on
    // its phases, and that error stops verify before the human stage.)
    for (const p of spec.bosses.find((b) => b.id === REF)!.phases) for (const a of p.attacks) a.power = Math.min(5, a.power + 1);
    const { report } = await verify(spec, { seeds: [spec.meta.seed] });
    // The fault's setting: the mid bot's main run is lost at the Warden.
    expect(report.playtests[0]!.outcome).toBe("lost");
    // The boss was measured and its multipliers written.
    expect(report.human?.bosses.some((b) => b.ref === REF)).toBe(true);
    expect(Object.keys(report.balance).some((k) => k.startsWith(`${REF}.`))).toBe(true);
    // And a later run finished the game with them.
    expect(report.playtests.slice(1).some((p) => p.outcome === "won")).toBe(true);
    expect(report.issues.some((i) => i.code === "balance.failed" || i.code === "human.boss_hard")).toBe(false);
  }, 300_000);
});

/**
 * Proof through the base's own seam (study round A, stream G; docs/study/ROOT-CAUSES.md, docs/feedback/streams/g-difficulty.md).
 *
 * The named checks of #124, #53, #51 and #54 import code the round's base commit (f6758bc6) did not have, so they
 * cannot be run there. This file goes only through what the base already had: `verify(spec, options)` from
 * ../pipeline, run on the study's stored bundles (copied to ./fixtures/study/ because the base has no docs/study),
 * and the base's VerifyReport fields (`balance`, `issues[].code/severity/hint`, `playtests[].outcome/bossFights`),
 * read loosely so the same file type-checks and runs on both trees. Each test fails on the base by assertion and
 * passes on the fixed tree.
 *
 * The human stage's wall-clock budget is raised (an option the base ignores) so the result does not depend on how
 * busy the machine is; the human stage is bounded by simulated seconds as well.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { verify } from "../pipeline";

interface Bundle { spec: unknown; balance: Record<string, number> }

const bundle = (name: string): Bundle =>
  JSON.parse(readFileSync(new URL(`./fixtures/study/${name}.json`, import.meta.url), "utf8")) as Bundle;

const runs = new Map<string, Promise<any>>();
/** One verification per bundle, shared by the tests that read it. */
function report(name: string): Promise<any> {
  if (!runs.has(name)) {
    const options = { human: { budgetMs: 10_000_000 } } as any;
    runs.set(name, verify(parseSpec(bundle(name).spec), options).then((r) => r.report as any));
  }
  return runs.get(name)!;
}

const codes = (r: any): string[] => (r.issues as any[]).map((i) => String(i.code));

describe("study round A, proved through verify on the stored bundles", () => {
  /**
   * #124 "Tough is not tough" (Tick Tock Climb, made as tough; the boss is brass_owl).
   * Base: balance steers every boss to the mid bot's one window, whatever the difficulty, and lands on the shipped
   * flattening again: brass_owl.hp 0.38, brass_owl.damage 0.13.
   * Tip: balance aims at the tough window with the practised player; the owl keeps clearly more damage (about x0.2)
   * and health (about x0.8).
   */
  it("#124: a game made as tough keeps its boss's damage clearly above the old flattening", async () => {
    const shipped = bundle("clockwork-mouse").balance;
    expect(shipped["brass_owl.damage"]).toBe(0.13);
    const r = await report("clockwork-mouse");
    expect(r.balance["brass_owl.damage"] ?? 1).toBeGreaterThanOrEqual(0.15);
    expect(r.balance["brass_owl.hp"] ?? 1).toBeGreaterThanOrEqual(0.6);
  }, 900_000);

  /**
   * #53 "A lost boss fight was answered by cutting every place; the minions were never touched" (same bundle).
   * Base: verify says nothing about the summons (only playtest.lost and balance.boss_window, which the ladder answered
   * with place cuts) and never touches them: no `brass_owl.minions` key.
   * Tip: the summons are softened through the boss's own key (`brass_owl.minions` below 1) and the fight is reported
   * at its floor (`human.boss_floor` or `human.boss_floor_hard`) with a hint naming the summon, the finding the
   * pipeline's boss round answers at the fight. The ladder's order itself lives in the pipeline, which verify cannot
   * import; this proves the verify half.
   */
  it("#53: the boss's summons are softened and named, not left untouched", async () => {
    const r = await report("clockwork-mouse");
    expect(r.balance["brass_owl.minions"] ?? 1).toBeLessThan(1);
    const floor = (r.issues as any[]).find((i) => i.code === "human.boss_floor" || i.code === "human.boss_floor_hard");
    expect(floor, `issues: ${codes(r).join(", ")}`).toBeDefined();
    expect(String(floor.hint ?? "")).toMatch(/summon/);
  }, 900_000);

  /**
   * #51 "A game asked to be tough plays gentle" (Fog and Rye, open-world city, tough; the boss is victor_krall).
   * Base: the mid-bot balance only, victor_krall.hp 1.34 and damage 0.32, exactly as shipped.
   * Tip: the open-world human pass steers Krall for the practised player; his damage rises above the shipped 0.32
   * (about x0.53).
   * PARTIAL, NOT A CLOSING PROOF: on the tip the practised player still wins the finale at the first try on 2 seeds
   * of 3, above tough's range, because it heals through the fight. #51 stays open until the hard floor; this test only
   * proves that balance now steers this fight with the tough game's own player.
   */
  // Withdrawn on the merged tree: with the open-world stream's head merged, steering lands victor_krall's damage at
  // x0.28, under the shipped x0.32, so even the partial claim does not hold. #51 stays open (the hard floor and a
  // finale the practised player cannot heal through are the fix), and no test here claims it.
  it.todo("#51: a tough open world's finale is tough for the practised player (open: not proven on the merged tree)");

  /**
   * #54 "A boss the build's playthrough never fought ships unbalanced and unproven" (The Drowned Archive; the boss is
   * ink_warden).
   * Base: the main run wins through a talk without meeting the Warden: playtests[0].bossFights has no ink_warden, no
   * balance entry exists (`{}`), and verify passes.
   * Tip: the main run meets the Warden and loses there; the Warden gets balance entries (hp and damage below 1) and a
   * later playtest wins the fight.
   */
  it("#54: the boss the game requires is met, balanced and beaten by a later playtest", async () => {
    expect(bundle("drowned-archive").balance).toEqual({});
    const r = await report("drowned-archive");
    const runs = r.playtests as any[];
    expect(runs[0]?.bossFights?.ink_warden, `first run's fights: ${JSON.stringify(runs[0]?.bossFights)}`).toBeDefined();
    expect(r.balance["ink_warden.hp"] ?? 1).toBeLessThan(1);
    expect(r.balance["ink_warden.damage"] ?? 1).toBeLessThan(1);
    expect(runs.slice(1).some((p) => p.outcome === "won" && p.bossFights?.ink_warden?.won === true)).toBe(true);
  }, 900_000);
});

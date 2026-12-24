/**
 * The balancer's overshoot (feedback round, stream G): a game the mid-skill bot WON as played must never ship
 * `balance.failed` because auto-balance then made a fight harder. A confirming run lost after balance steps back
 * what balance raised (balance.ts, stepBack).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type PlaytestResult } from "@gen/spec";
import { createVerify } from "../index";
import type { PlaytestRun } from "./bot";
import { fightKeys, stepBack } from "./balance";

function clockworkMouse(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14-b/bundles/clockwork-mouse.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

/** A stand-in playthrough: only what stepBack reads. */
const run = (outcome: PlaytestResult["outcome"], lostTo?: string): PlaytestRun =>
  ({ result: { outcome, bossFights: lostTo ? { [lostTo]: { won: false, seconds: 30, hpLostPct: 100, attempts: 3 } } : {} } }) as unknown as PlaytestRun;

describe("the balancer's step-back", () => {
  const spec = clockworkMouse();

  it("reads a boss's fight as its own keys, its summons and the enemies of its arena", () => {
    const of = fightKeys(spec, "brass_owl");
    // Summons brass_moth in phase 2; the Clock Face places bolt_turret, brass_moth and gear_mite.
    for (const k of ["brass_owl.hp", "brass_owl.damage", "brass_owl.minions", "brass_moth.damage", "bolt_turret.damage", "gear_mite.damage"]) expect(of(k), k).toBe(true);
    expect(of("tick_beetle.damage")).toBe(false);
  });

  it("steps back only what it raised for the lost fight first, keeps easing, and confirms again", () => {
    const start = {};
    const balance: Record<string, number> = { "tick_beetle.damage": 1.25, "brass_moth.damage": 1.25, "brass_owl.hp": 1.4, "brass_owl.damage": 0.6 };
    const calls: Record<string, number>[] = [];
    const back = stepBack(spec, run("lost", "brass_owl"), start, balance, () => (calls.push({ ...balance }), run("won")));
    expect(calls).toHaveLength(1);
    // The owl's raised health and its summons' raised damage go back to the numbers the main run won with; the
    // eased owl damage stays (easing only helps), and a region outside the fight keeps its raise.
    expect(balance).toEqual({ "tick_beetle.damage": 1.25, "brass_owl.damage": 0.6 });
    expect(back.run?.result.outcome).toBe("won");
    expect(back.note).toContain("brass_owl.hp x1");
  });

  it("then every raise, keeps what was eased, and never replays more than twice", () => {
    const start = { "brass_owl.damage": 0.5 };
    const balance: Record<string, number> = { "tick_beetle.damage": 1.25, "brass_owl.damage": 0.8, "bolt_turret.damage": 0.7 };
    let calls = 0;
    const back = stepBack(spec, run("lost", "brass_owl"), start, balance, () => (calls++, run("lost", "brass_owl")));
    expect(calls).toBe(2);
    expect(balance).toEqual({ "brass_owl.damage": 0.5, "bolt_turret.damage": 0.7 });
    expect(back.run).toBeUndefined();
    expect(back.note).toContain("What was made easier stays: bolt_turret.damage x0.7");
  });

  it("takes no easing back when nothing was raised, and replays nothing (#334)", () => {
    const eased = { "brass_owl.hp": 0.4, "brass_owl.damage": 0.15 };
    const balance: Record<string, number> = { ...eased };
    let calls = 0;
    const back = stepBack(spec, run("softlock"), {}, balance, () => (calls++, run("won")));
    expect(balance).toEqual(eased);
    expect(calls).toBe(0);
    expect(back.note).toContain("nothing was made harder");
  });

  it("does not replay the main run's own numbers", () => {
    const balance: Record<string, number> = { "tick_beetle.damage": 1.25 };
    let calls = 0;
    const back = stepBack(spec, run("lost"), {}, balance, () => (calls++, run("won")));
    // Nothing raised in the fight; the one raise goes back and leaves the main run's numbers: nothing to replay.
    expect(calls).toBe(0);
    expect(balance).toEqual({});
    expect(back.run).toBeUndefined();
  });

  // The stored game (seed 651536832). With the body rule on, on the tree of 14 December, the main run won the Brass Owl
  // and the confirming playthrough then gave up on it after the trivial regions raised brass_moth, bolt_turret and
  // gear_mite: balance.failed before the step-back. On the integration tree of 16 December the confirming run wins at
  // those raises with the rule on or off, so the step-back has nothing to do here; the stand-ins above prove it. What
  // must hold either way: the game the main run won is not failed, and any key stepped back ships no harder than x1.
  it("passes Tick Tock Climb, which the main run won as played", async () => {
    const { report } = await createVerify()(spec, {});
    expect(report.issues.filter((i) => i.code === "balance.failed")).toEqual([]);
    if (report.issues.some((i) => i.code === "balance.stepped_back")) {
      for (const k of ["brass_moth.damage", "bolt_turret.damage", "gear_mite.damage"]) expect(report.balance?.[k] ?? 1, k).toBeLessThanOrEqual(1);
    }
    expect(report.ok).toBe(true);
  }, 300_000);
});

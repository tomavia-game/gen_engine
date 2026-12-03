import { describe, expect, it, vi } from "vitest";
import type { Behavior } from "@gen/spec";
import { PROOF_MINION, proveBehavior } from "./prove";

const step = (d: string, n = 0, ref = "", text = "") => ({ do: d, n, ref, text }) as Behavior["states"][number]["enter"][number];
const tr = (to: string, when: string, n = 0) => ({ to, when, n, ref: "" }) as Behavior["states"][number]["transitions"][number];

/** Keeps its distance and shoots, charges when hurt. */
const GOOD: Behavior = {
  id: "good",
  states: [
    { id: "wait", enter: [step("stop")], tick: [], every: 1, transitions: [tr("shoot", "player_near", 9)] },
    { id: "shoot", enter: [step("move_away_from_player", 0.8)], tick: [step("shoot_at_player", 1)], every: 2, transitions: [tr("rush", "hp_below", 60)] },
    { id: "rush", enter: [step("move_toward_player", 1.3), step("spawn_minion", 1, PROOF_MINION)], tick: [], every: 1, transitions: [] },
  ],
};

/** Shields itself and never lowers the shield: unbeatable. */
const WALL: Behavior = {
  id: "wall",
  states: [
    { id: "a", enter: [], tick: [], every: 1, transitions: [tr("b", "timer", 0.5)] },
    { id: "b", enter: [step("become_invulnerable"), step("stop")], tick: [], every: 1, transitions: [] },
  ],
};

/** Never leaves its first state. */
const STILL: Behavior = { id: "still", states: [{ id: "a", enter: [step("stop")], tick: [], every: 1, transitions: [tr("b", "hp_below", 1)] }, { id: "b", enter: [], tick: [], every: 1, transitions: [] }] };

describe("proveBehavior", () => {
  for (const view of ["side", "top"] as const) {
    it(`passes a fair, killable behaviour that changes state (${view})`, () => {
      const r = proveBehavior({ behavior: GOOD, archetype: "chaser", view, seeds: [1, 2] });
      expect(r.reasons).toEqual([]);
      expect(r.pass).toBe(true);
      expect(r.states.length).toBeGreaterThanOrEqual(2);
      expect(r.signals).toContain("tell");
      expect(r.unfair).toBe(0);
    });
  }

  it("fails a behaviour that makes the enemy unkillable", () => {
    const r = proveBehavior({ behavior: WALL, archetype: "walker", view: "top", seeds: [1, 2], huntSeconds: 20 });
    expect(r.pass).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/killed it on 0/);
  });

  it("fails a behaviour that never leaves its first state", () => {
    const r = proveBehavior({ behavior: STILL, archetype: "walker", view: "side", seeds: [1], huntSeconds: 2, watchSeconds: 2 });
    expect(r.reasons.join(" ")).toMatch(/never left its first state/);
  });

  it("fails a behaviour the sim has to disable", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const loop: Behavior = { id: "loop", states: [{ id: "a", enter: [], tick: [], every: 1, transitions: [tr("b", "always")] }, { id: "b", enter: [], tick: [], every: 1, transitions: [tr("a", "always")] }] };
    const r = proveBehavior({ behavior: loop, archetype: "walker", view: "top", seeds: [1], huntSeconds: 3, watchSeconds: 1 });
    expect(r.reasons.join(" ")).toMatch(/disabled/);
    warn.mockRestore();
  });

  it("is deterministic", () => {
    const a = proveBehavior({ behavior: GOOD, archetype: "shooter", view: "top", seeds: [3] });
    const b = proveBehavior({ behavior: GOOD, archetype: "shooter", view: "top", seeds: [3] });
    expect(a).toEqual(b);
  });
});

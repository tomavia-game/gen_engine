/**
 * The defend rules of #69 switch on with the game's simulation version (SIM_DEFEND); a game at an older version
 * (every stored game) plays as before.
 */
import { describe, expect, it } from "vitest";
import { DEFEND_TARGET_HP, GEN_SIEGE, SIM_DEFEND, t5, type GameSpec, type Quest } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { asciiWorld, run } from "../testing";
import { bareSpec, game } from "../test-utils";
import { DEFEND, defendFalls, siegeTarget } from "./defend";

const MAP = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #.............P..............#
  #............................#
  #............................#
  #............................#
  ##############################`;

function defendGame(sim: number | undefined, mut?: (s: GameSpec) => void): Game {
  const spec = bareSpec("top", (s) => {
    s.meta.gen = GEN_SIEGE;
    if (sim) s.meta.sim = sim;
    s.objects.push({ id: "core_pylon", type: "pylon", name: "Core Pylon", region: "marsh_road", at: "", item: "", flag: "", text: "", hidden: false });
    s.regions.find((r) => r.id === "marsh_road")!.enemies = [{ enemy: "mill_rat", weight: 1 }];
    const q: Quest = { id: "q", title: "Q", desc: "", main: true, auto: true, rewards: [], next: "", stages: [
      { text: "Defend the Core Pylon", objective: { type: "defend", ref: "core_pylon", to: "", n: 30 }, then: [] },
      { text: "Reach the mill", objective: { type: "reach", ref: "old_mill", to: "", n: 1 }, then: [] },
    ] };
    s.quests = [q];
    s.rules.push({ id: "pylon_lost", on: "object_destroyed", ref: "core_pylon", n: 0, once: true, if: [], do: [{ do: "lose", ref: "", n: 0, at: "", text: "The Core Pylon fell." }] } as never);
    mut?.(s);
  });
  const w = asciiWorld({
    start: "marsh_road",
    areas: { marsh_road: { view: "top", region: "marsh_road", map: MAP.replace("P", "."), anchors: { start: { x: 6.5, y: 5.5 } }, spawns: [{ uid: "cp", kind: "object", ref: "core_pylon", x: 3.5, y: 5.5 }] } },
  });
  return game(spec, w);
}
const pylon = (g: Game) => (g.state.entities as Entity[]).find((e) => e.ref === "core_pylon")!;

describe("defend rules by simulation version (#69, SIM_DEFEND)", () => {
  it("a guarded pylon is as sturdy as its region's tier from SIM_DEFEND; before, it has 40", () => {
    const g = defendGame(SIM_DEFEND);
    run(g, 2);
    const tierOf = g.spec.regions.find((r) => r.id === "marsh_road")!.difficulty;
    expect(pylon(g).maxHp).toBe(t5(DEFEND_TARGET_HP, tierOf));
    const old = defendGame(undefined);
    run(old, 2);
    expect(pylon(old).maxHp).toBe(40);
  });

  it("an attacker that cannot see the player guarding the target heads for the target from SIM_DEFEND, not before", () => {
    for (const [sim, want] of [[SIM_DEFEND, true], [undefined, false]] as const) {
      const g = defendGame(sim);
      run(g, 2);
      const p = pylon(g);
      g.player.x = p.x + 2;
      // Across the field: farther from the player than the target is not, out of sight.
      const foe = { x: p.x + 20, y: p.y, ai: { wave: true, see: false, pdist: 18, aggro: 30 } } as unknown as Entity;
      expect(siegeTarget(g, foe) === p, String(sim)).toBe(want);
      // Once it sees the player within DEFEND.threat, it fights the player as before.
      const near = { x: p.x + 6, y: p.y, ai: { wave: true, see: true, pdist: 4, aggro: 30 } } as unknown as Entity;
      expect(siegeTarget(g, near), String(sim)).toBeUndefined();
      void DEFEND;
    }
  });

  it("the fall loses the game; an invulnerable player (verify's injected checks) restarts the stage instead from SIM_DEFEND", () => {
    const g = defendGame(SIM_DEFEND);
    run(g, 2);
    expect(defendFalls(g, pylon(g))).toBe(true);
    expect(g.state.mode).toBe("lost");
    const checking = defendGame(SIM_DEFEND);
    run(checking, 2);
    checking.d.pl.godMode = true;
    expect(defendFalls(checking, pylon(checking))).toBe(true);
    expect(checking.state.mode).toBe("playing");
    // Under the old rules an invulnerable player's check still signals the fall, as it was verified.
    const old = defendGame(undefined);
    run(old, 2);
    old.d.pl.godMode = true;
    defendFalls(old, pylon(old));
    expect(old.state.mode).toBe("lost");
  });
});

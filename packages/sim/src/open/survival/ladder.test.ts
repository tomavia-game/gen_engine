/**
 * Acceptance: on the survival fixture a scripted player goes from nothing to an iron pick
 * by input alone (moves, Attack taps, the craft and build commands, a pointer cell):
 * wood, a workbench, a wooden pick, stone, a stone pick and a furnace, through the
 * Ironroot Seal for iron, coal, ingots, an anvil and the iron pick.
 */
import { describe, expect, it } from "vitest";
import { Game } from "../../game";
import { stateHash } from "../../testing";
import { gathered, minedCount } from "./api";
import { LadderScript } from "./ladder-script";
import { valeSpec, valeWorld } from "./test-helpers";

function ladder(seed: number): { g: Game; s: LadderScript; seconds: Record<string, number> } {
  const spec = valeSpec();
  const g = new Game({ spec, world: valeWorld(spec, seed), seed, autostart: true });
  // Nights bring creatures; the script does not fight, so it cannot be hurt.
  g.inject({ godMode: true });
  const s = new LadderScript(g);
  const seconds: Record<string, number> = {};
  const mark = (k: string) => (seconds[k] = Math.round(g.d.playTime));
  s.gather("oak_log", 3);
  s.gather("fiber", 1);
  mark("wood");
  s.craft("r_planks", 3);
  s.craft("r_workbench");
  s.home();
  s.place("workbench_item");
  s.craft("r_wood_pick");
  mark("wood_pick");
  s.gather("stone", 11);
  s.home();
  s.craft("r_stone_pick");
  s.craft("r_furnace");
  s.place("furnace_item");
  mark("stone_pick");
  s.gather("coal", 6);
  s.gather("iron_ore", 6);
  s.home();
  s.craft("r_ingot", 6);
  s.craft("r_anvil");
  s.place("anvil_item");
  s.craft("r_iron_pick");
  mark("iron_pick");
  return { g, s, seconds };
}

describe("survival ladder", () => {
  it("wood to iron by scripted input on the survival fixture", () => {
    const { g, seconds } = ladder(1);
    expect(g.state.player.inventory.iron_pick).toBe(1);
    // The seal had to be broken with the stone pick on the way to the iron.
    expect(minedCount(g, "delve_seal")).toBeGreaterThan(0);
    expect(gathered(g, "iron_ore")).toBeGreaterThanOrEqual(6);
    // Every tier takes minutes, not hours (docs/OPENWORLD.md: about 45 minutes for the whole game).
    // Measured on seed 1: wooden pick at 12 s, stone pick at 34 s, iron pick at 204 s of play.
    expect(seconds.iron_pick).toBeLessThan(20 * 60);
    expect(seconds.wood_pick).toBeLessThan(seconds.stone_pick!);
  });

  it("is deterministic: the same seed gives the same game", () => {
    const a = ladder(2);
    const b = ladder(2);
    expect(a.s.ticks).toBe(b.s.ticks);
    expect(stateHash(a.g)).toBe(stateHash(b.g));
  });
});

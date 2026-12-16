/**
 * #220: which run world a restart plays. A game with meta.runs has a small fixed set of worlds the bots
 * proved (@gen/spec runs.ts); a fall ends the run (one life), and "Play again" after it starts the next
 * run in the next world. A restart without a fall (the pause menu) plays the same world again. The run
 * counter is not kept across a page reload: regional games keep no browser save, so a reload starts at
 * run 0 (the world the share page shows).
 */
import { runCount, runWorldSeed, type GameSpec } from "@gen/spec";

/** The run a restart plays: the next one after a fall in a game with run worlds, else the same. */
export function runAfterRestart(spec: GameSpec, run: number, mode: string): number {
  return mode === "lost" && runCount(spec) > 1 ? run + 1 : run;
}

/** World and simulation seed of run `run` (`base`: the play seed, run 0's). */
export function seedOfRun(spec: GameSpec, run: number, base: number): number {
  return runWorldSeed(spec, run, base);
}

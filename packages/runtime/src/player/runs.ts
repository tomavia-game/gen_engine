import { runCount, runWorldSeed, type GameSpec } from "@gen/spec";

export function runAfterRestart(spec: GameSpec, run: number, mode: string): number {
  return mode === "lost" && runCount(spec) > 1 ? run + 1 : run;
}

export function seedOfRun(spec: GameSpec, run: number, base: number): number {
  return runWorldSeed(spec, run, base);
}

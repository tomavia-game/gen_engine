/**
 * The line under "You fell": the engine's death line (SimState.deathText: what knocked the
 * player down, where, and what to try), else the game's lose text for older builds.
 */
import type { GameSpec, SimState } from "@gen/spec";

export function deathScreenText(spec: Pick<GameSpec, "lose">, state: Pick<SimState, "deathText">): string {
  return state.deathText || spec.lose.text;
}

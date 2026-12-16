/**
 * The down card's words (#134): the engine's heading (SimState.deathTitle: "You fell" for a
 * fall, "Knocked down" for anything else) and line (SimState.deathText: what knocked the
 * player down, where, what to try and, in an open world, what it cost), else plain
 * fallbacks for older builds. The count under them counts times down, never "falls".
 */
import type { GameSpec, SimState } from "@gen/spec";

export function deathScreenText(spec: Pick<GameSpec, "lose">, state: Pick<SimState, "deathText">): string {
  return state.deathText || spec.lose.text;
}

export function deathScreenTitle(state: Pick<SimState, "deathTitle">): string {
  return state.deathTitle || "Knocked down";
}

/** "Knocked down 1 time" .. "Knocked down 3 times"; "" before the first. */
export function timesDownText(deaths: number): string {
  return deaths > 0 ? `Knocked down ${deaths} ${deaths === 1 ? "time" : "times"}` : "";
}

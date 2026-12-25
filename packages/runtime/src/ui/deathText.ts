import type { GameSpec, SimState } from "@gen/spec";

export function deathScreenText(spec: Pick<GameSpec, "lose">, state: Pick<SimState, "deathText">): string {
  return state.deathText || spec.lose.text;
}

export function deathScreenTitle(state: Pick<SimState, "deathTitle">): string {
  return state.deathTitle || "Knocked down";
}

export function timesDownText(deaths: number): string {
  return deaths > 0 ? `Knocked down ${deaths} ${deaths === 1 ? "time" : "times"}` : "";
}

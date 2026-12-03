/**
 * Pure helpers of the L1 life HUD (LifeHud.tsx), kept apart so tests need no DOM.
 * Every word the HUD shows comes from the sim (names, event text); these only decide how
 * a state reads. The nearby prompt's acts are in the prompt stack (input/prompts.ts,
 * PromptStack.tsx), which gives each its control.
 */
import type { CompanionView } from "@gen/spec";

export const COMPANION_STATE: Record<CompanionView["state"], string> = {
  follow: "Following",
  wait: "Waiting",
  fight: "Fighting",
  down: "Down: go and help them up",
  riding: "Riding with you",
};

/** Every companion waits, or none does: the strip offers the one order that changes something. */
export function stripOrder(comps: readonly CompanionView[]): { id: "wait" | "follow"; label: string } | null {
  const up = comps.filter((c) => c.state !== "down");
  if (!up.length) return null;
  const many = comps.length > 1;
  return up.every((c) => c.state === "wait")
    ? { id: "follow", label: many ? "All follow me" : `${up[0]!.name}, follow me` }
    : { id: "wait", label: many ? "All wait here" : `${up[0]!.name}, wait here` };
}

export function timeLeftText(s: number): string {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

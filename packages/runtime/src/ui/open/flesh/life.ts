/**
 * Pure helpers of the L1 life HUD (LifeHud.tsx), kept apart so tests need no DOM.
 * Every word the HUD shows comes from the sim (act labels, names, event text); these
 * only decide which control goes with which act and how a state reads.
 */
import { Flag, type CompanionView, type NearbyView, type SimState } from "@gen/spec";
import { LIFE_ACT_KEYS } from "../../../input/openBindings";

export interface PromptAct {
  id: string;
  label: string;
  /** "interact" (the game's Interact control), a keyboard key label, or "" (button only). */
  control: "interact" | string;
  /** Key code that does it on a keyboard ("" for Interact, which the sim reads itself). */
  code: string;
}

/**
 * The acts the nearby prompt lists, each with its control. The first act is Interact.
 * When the core's own prompt already offers Interact for this entity (a named character
 * with dialogue or a shop), that first act is left out here so it is not shown twice.
 */
export function promptActs(state: SimState, nb: NearbyView | null | undefined): PromptAct[] {
  if (!nb?.acts.length) return [];
  const ent = state.entities.find((e) => e.id === nb.entity);
  const coreHasIt = !!ent && ent.kind === "npc" && (ent.flags & Flag.Interactable) !== 0 && nb.acts[0]!.id === "talk";
  const out: PromptAct[] = [];
  nb.acts.forEach((a, i) => {
    if (i === 0) {
      if (!coreHasIt) out.push({ ...a, control: "interact", code: "" });
      return;
    }
    const k = LIFE_ACT_KEYS[i - 1];
    out.push({ ...a, control: k?.label ?? "", code: k?.code ?? "" });
  });
  return out;
}

/** The act id a key press does, or "". */
export function actForKey(acts: readonly PromptAct[], code: string): string {
  return acts.find((a) => a.code && a.code === code)?.id ?? "";
}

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

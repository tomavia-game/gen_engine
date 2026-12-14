/**
 * #30: one modal card on screen at a time. Each game mode has at most one card of its own
 * (the title, the intro pager, a dialogue, the shop, the level-up pick, the down card, the end
 * card, an open world's screens), and the pause menu or "What now?" sits on top of it. An end
 * or death card is the whole screen, so while the game is paused over one, only the pause
 * menu shows; a new run starts on the title, where no end card can survive. Pure.
 */
import type { SimState } from "@gen/spec";

export type Modal = "title" | "intro" | "dialogue" | "shop" | "levelup" | "dead" | "end" | "open" | "pause" | "help";

/** The card a mode shows, or null when play has the screen. */
export function modeModal(mode: SimState["mode"]): Modal | null {
  switch (mode) {
    case "title":
    case "intro":
    case "dialogue":
    case "shop":
    case "levelup":
    case "dead":
      return mode;
    case "won":
    case "lost":
      return "end";
    case "menu":
    case "offer":
    case "failed":
    case "sleep":
      return "open";
    default:
      return null;
  }
}

/** The modal cards on screen, bottom first: the mode's own, then the pause menu or "What now?". */
export function modalStack(mode: SimState["mode"], paused: boolean, help: boolean): Modal[] {
  const own = modeModal(mode);
  const top: Modal | null = paused ? (help ? "help" : "pause") : null;
  if (!top) return own ? [own] : [];
  // A full-screen end or death card steps aside for the pause menu instead of showing through it.
  if (own === "dead" || own === "end") return [top];
  return own ? [own, top] : [top];
}

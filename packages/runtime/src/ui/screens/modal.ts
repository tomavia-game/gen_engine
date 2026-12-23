import type { SimState } from "@gen/spec";

export type Modal = "title" | "intro" | "dialogue" | "shop" | "levelup" | "dead" | "end" | "open" | "pause" | "help";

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

export function modalStack(mode: SimState["mode"], paused: boolean, help: boolean): Modal[] {
  const own = modeModal(mode);
  const top: Modal | null = paused ? (help ? "help" : "pause") : null;
  if (!top) return own ? [own] : [];
  if (own === "dead" || own === "end") return [top];
  return own ? [own, top] : [top];
}

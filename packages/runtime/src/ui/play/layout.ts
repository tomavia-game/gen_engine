import type { InputKind } from "../../contracts";

export type BossSlot = "top" | "bottom";

export function bossSlot(view: "side" | "top", kind: InputKind, open: boolean): BossSlot {
  if (open) return "bottom";
  return view === "side" || kind === "touch" ? "top" : "bottom";
}

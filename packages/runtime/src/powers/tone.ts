import type { PowerId, PowerView, SubstanceId } from "@gen/spec";
import { atLuma, blend, lumaOf, type Tones } from "@gen/design";

export const POWER_HUE: Record<Exclude<PowerId, "pour">, string> = {
  gravity_flip: "#9d86f2", time_stop: "#86d6e6", recall: "#f0b25a", world_swap: "#46d3a6", size_shift: "#c6dc62",
};
export const STUFF_HUE: Record<SubstanceId, string> = { fire: "#f2813a", water: "#4a9fdc", cold: "#a9e2f7", charge: "#f4e069", smoke: "#a9a4a8", oil: "#7a5c9a" };

export interface PowerTone {
  main: string;
  light: string;
  dark: string;
  other: string;
}

const LEAN = { storybook: 0.08, grit: 0.24, ink: 0.06, minimal: 0.16 } as const;

export function powerTone(p: Pick<PowerView, "power" | "substance">, t: Tones): PowerTone {
  const base = p.power === "pour" ? STUFF_HUE[p.substance ?? "water"] : POWER_HUE[p.power];
  const raw = blend(base, t.second, LEAN[t.family]);
  const main = atLuma(raw, Math.max(0.56, Math.min(0.74, lumaOf(raw))));
  return { main, light: blend(main, t.light, 0.62), dark: blend(main, t.dark, 0.72), other: atLuma(blend("#e0719c", t.accent, 0.3), 0.55) };
}

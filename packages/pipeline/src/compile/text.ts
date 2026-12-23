import { pickTextStyle } from "@gen/design";
import type { GameSpec, TextStyle } from "@gen/spec";
import type { Axes } from "../authoring/axes";

export function styleFor(axes: Pick<Axes, "genre" | "mood" | "narrative" | "text">): TextStyle {
  const picked = pickTextStyle({ genre: axes.genre, mood: axes.mood, narrative: axes.narrative });
  return { voice: axes.text?.voice ?? picked.voice, density: axes.text?.density ?? picked.density };
}

export function settleTextStyle(spec: GameSpec, stored: TextStyle | null | undefined, axes: Axes): void {
  if (stored === null) delete spec.meta.text;
  else spec.meta.text = stored ?? styleFor(axes);
}

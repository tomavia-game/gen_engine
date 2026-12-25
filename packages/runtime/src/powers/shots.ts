import type { PowerId, SubstanceId } from "@gen/spec";
import type { Tones } from "@gen/design";
import type { AssetLibrary, Visual } from "../assets/library";
import { shotArt } from "./art";
import { globArt } from "./stuffArt";
import { stuffTone } from "./stuffTone";
import { powerTone } from "./tone";

const GLOB = "glob_";

export const isPowerShot = (variant: string): boolean => variant === "site_shot" || variant.startsWith(GLOB);
export const substanceOf = (variant: string): SubstanceId => variant.slice(GLOB.length) as SubstanceId;

export function shotColor(variant: string, t: Tones): string {
  if (!variant.startsWith(GLOB)) return t.accent;
  return powerTone({ power: "pour" as PowerId, substance: substanceOf(variant) }, t).main;
}

export function shotVisual(lib: AssetLibrary, t: Tones, variant: string, held: boolean): Visual {
  const key = `power:${variant}:${held}:${t.family}:${t.ground}:${t.dark}:${t.accent}:${t.second}`;
  return lib.visual(key, key, () => ({
    canvas: variant.startsWith(GLOB) ? globArt(t, stuffTone(t), substanceOf(variant)) : shotArt(t, powerTone({ power: "time_stop" }, t), held), frames: {}, tiles: 0.8, facing: "right",
  }));
}

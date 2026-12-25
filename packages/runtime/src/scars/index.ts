import type { Area, GameSpec } from "@gen/spec";
import { ScarArt } from "./art";
import { dressScars, type Dressed } from "./dress";
import { scarGround, type ScarGround } from "./ground";
import { openScars, type OpenScars } from "./open";

export { SCAR_TINTS, scarredLook } from "./tints";
export { ScarArt, scarKey } from "./art";
export { dressScars } from "./dress";
export { scarSmoke } from "./smoke";
export { openScars, type OpenScars } from "./open";

export interface ScarScene extends Dressed {
  art: ScarArt;
  ground: ScarGround | null;
  open?: OpenScars;
}

export function scarScene(spec: GameSpec, area: Area, origin: Area | undefined): ScarScene | null {
  if (area.open) {
    const open = openScars(spec, area);
    return open && { area: open.area, art: open.art, smoke: open.smoke, flats: [], ground: null, open };
  }
  if (!area.scarred?.length) return null;
  const dressed = dressScars(area), art = new ScarArt(spec, area, area.scarred);
  return { ...dressed, art, ground: scarGround(spec, area, origin, art, dressed.flats) };
}

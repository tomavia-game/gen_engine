import { parseSpec, GameSpec } from "../spec";
import { sideEmberwake } from "./side_emberwake";
import { topLanternfox } from "./top_lanternfox";
import { openSaltmarrow } from "./open_saltmarrow";
import { openSunderedVale } from "./open_sundered_vale";
import { openStillwater } from "./open_stillwater";
import { openHighfold } from "./open_highfold";
import { applyShape } from "../shapePlan";

export const OPEN_FIXTURES: Record<string, GameSpec> = {
  open_saltmarrow: parseSpec(openSaltmarrow),
  open_sundered_vale: parseSpec(openSunderedVale),
};

export const OPEN_SHAPE_FIXTURES: Record<string, GameSpec> = {
  open_stillwater: applyShape(GameSpec.parse(openStillwater)),
  open_highfold: applyShape(GameSpec.parse(openHighfold)),
};

export const REGIONAL_FIXTURES: Record<string, GameSpec> = {
  side_emberwake: parseSpec(sideEmberwake),
  top_lanternfox: parseSpec(topLanternfox),
};

export const FIXTURES: Record<string, GameSpec> = { ...REGIONAL_FIXTURES, ...OPEN_FIXTURES };

export { sideEmberwake, topLanternfox, openSaltmarrow, openSunderedVale, openStillwater, openHighfold };

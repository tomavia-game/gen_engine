import type { ComponentType, ReactElement } from "react";
import { useHud } from "../context";
import { KITS } from "../kits/defs";
import type { KitScreens } from "../kits/types";
import { BleedMap } from "./map/BleedMap";
import { DeviceMap } from "./map/DeviceMap";
import { FoldedMap } from "./map/FoldedMap";
import { GridMap } from "./map/GridMap";
import { MAP_INKS } from "./map/inks";
import type { MapViewProps } from "./map/model";
import { ModalMap } from "./map/ModalMap";
import { ScopeMap } from "./map/ScopeMap";
import { StageMap } from "./map/StageMap";

export const MAP_VIEWS: Record<KitScreens["map"], ComponentType<MapViewProps>> = {
  modal: ModalMap,
  bleed: BleedMap,
  scope: ScopeMap,
  stage: StageMap,
  device: DeviceMap,
  folded: FoldedMap,
  grid: GridMap,
};

export function MapScreen({ active }: { active: boolean }): ReactElement {
  const def = useHud().kit?.def ?? KITS.classic;
  const View = MAP_VIEWS[def.screens.map];
  return <View active={active} ink={MAP_INKS[def.mapScreen.ink]} />;
}

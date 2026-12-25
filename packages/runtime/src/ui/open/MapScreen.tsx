import type { ComponentType, ReactElement } from "react";
import { useHud } from "../context";
import { KITS } from "../kits/defs";
import type { KitScreens } from "../kits/types";
import { BleedMap } from "./map/BleedMap";
import { DeviceMap } from "./map/DeviceMap";
import { FoldedMap } from "./map/FoldedMap";
import { GridMap } from "./map/GridMap";
import { MAP_INKS, madeInk } from "./map/inks";
import { MadeMap } from "./map/MadeMap";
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
  made: MadeMap,
};

export function MapScreen({ active }: { active: boolean }): ReactElement {
  const kit = useHud().kit;
  const def = kit?.def ?? KITS.classic;
  const View = MAP_VIEWS[def.screens.map];
  return <View active={active} ink={kit?.design ? madeInk(kit.design) : MAP_INKS[def.mapScreen.ink]} />;
}

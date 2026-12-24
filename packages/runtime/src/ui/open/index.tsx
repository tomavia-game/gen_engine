import { useInsertionEffect, type ReactElement } from "react";
import { useHud } from "../context";
import { BagScreen } from "./BagScreen";
import { FailedCard, OfferCard, SleepScreen } from "./MissionCards";
import { MapScreen } from "./MapScreen";
import { WeaponWheel } from "./WeaponWheel";
import { injectOpenStyles } from "./styles";

export { OpenHud } from "./OpenHud";
export { OpenTitle } from "./Title";
export { OpenTouch } from "./OpenTouch";
export { OpenControls } from "./Controls";
export { handleOpenEvents } from "./status";

export function OpenScreen({ active }: { active: boolean }): ReactElement | null {
  const { state } = useHud();
  useInsertionEffect(() => injectOpenStyles(), []);
  const menu = state.mode === "menu" ? state.open?.menu ?? null : null;
  if (!state.open) return null;
  switch (state.mode) {
    case "offer":
      return <OfferCard active={active} />;
    case "failed":
      return <FailedCard active={active} />;
    case "sleep":
      return <SleepScreen />;
    case "menu":
      if (menu === "map") return <MapScreen active={active} />;
      if (menu === "weapons") return <WeaponWheel active={active} />;
      if (menu === "inventory" || menu === "craft") return <BagScreen active={active} />;
      return null;
    default:
      return null;
  }
}

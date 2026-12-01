/**
 * The open-world HUD (U1, docs/OPENWORLD.md). Games without `state.open` never reach
 * any of this: PlayHud mounts `OpenHud` only when `state.open` exists, the HUD root
 * shows `OpenScreen` only in the open-world modes, and `OpenTitle` falls back to the
 * ordinary title screen when there is no save.
 */
import { useInsertionEffect, type ReactElement } from "react";
import { useHud } from "../context";
import { useOpenKeys } from "./keys";
import { useMenuActions } from "./common";
import { BagScreen } from "./BagScreen";
import { FailedCard, OfferCard, SleepScreen } from "./MissionCards";
import { MapScreen } from "./MapScreen";
import { WeaponWheel } from "./WeaponWheel";
import { injectOpenStyles } from "./styles";

export { OpenHud } from "./OpenHud";
export { OpenTitle } from "./Title";
export { handleOpenEvents } from "./status";

/** The screen for the open-world modes: a menu, the mission offer, a failed mission, or sleep. */
export function OpenScreen({ active }: { active: boolean }): ReactElement | null {
  const { state } = useHud();
  const act = useMenuActions();
  useInsertionEffect(() => injectOpenStyles(), []);
  const menu = state.mode === "menu" ? state.open?.menu ?? null : null;
  // The key that opened a menu closes it again.
  useOpenKeys(act, active && !!menu);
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

import type { IconName } from "../icons";

const POWER_ICON: Readonly<Record<string, IconName>> = {
  gravity_flip: "flip", time_stop: "halt", recall: "recall", world_swap: "split", size_shift: "scale", pour: "pour",
};

export const powerIcon = (power: string | undefined): IconName => (power ? POWER_ICON[power] : undefined) ?? "sparkle";

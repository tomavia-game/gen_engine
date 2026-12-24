import { SIM_ROOM_CLEARED, type GameSpec, type Rule } from "@gen/spec";
import { offersAfterRoom } from "@gen/verify";
import type { Axes } from "../authoring/axes";

export const ROOM_UPGRADE_RULE_ID = "upgrade_after_room";

export const isRoomRuns = (axes: Pick<Axes, "structure" | "genre" | "secondaryGenre">): boolean =>
  axes.genre === "roguelite_chambers" || axes.secondaryGenre === "roguelite_chambers" || axes.structure === "runs";

export function offerUpgradeAfterRooms(spec: GameSpec, axes: Pick<Axes, "structure" | "genre" | "secondaryGenre">, fix: (msg: string) => void): boolean {
  if (spec.open || !isRoomRuns(axes) || !spec.upgrades.length) return false;
  if ((spec.meta.sim ?? 1) < SIM_ROOM_CLEARED) return false;
  if (!spec.regions.some((r) => r.layout === "top_chambers")) return false;
  if (offersAfterRoom(spec)) return true;
  const rule: Rule = { id: ROOM_UPGRADE_RULE_ID, on: "room_cleared", ref: "", n: 0, if: [], once: false, do: [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }] };
  spec.rules.push(rule);
  fix("runs: a choice of upgrades after every cleared room");
  return true;
}

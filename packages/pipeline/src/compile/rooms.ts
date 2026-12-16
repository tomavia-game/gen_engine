/**
 * A game of runs through chains of rooms offers its choice of upgrades after every room it clears (#221, round C's
 * Fox Fold: "after each room I choose one of three folds"). Until SIM_ROOM_CLEARED the engine opened the draft of
 * three only on a level-up, and the text pass rewrote the promise to say so (text/loops.ts).
 *
 * The rule needs the `room_cleared` signal, which the simulation sends only from SIM_ROOM_CLEARED on, so compile
 * writes it only into a game played at that version or later (spec.meta.sim, settled by compile/sim.ts). A rebuild
 * of a stored game keeps its stored version and so does not gain the rule. The level-up drafts stay: the room's
 * choice and the level-up's draw from the same pool (progression.draft, each upgrade capped by maxStacks), and once
 * the pool is spent the choice simply stops opening (sim/logic/progression.ts openDraft).
 */
import { SIM_ROOM_CLEARED, type GameSpec, type Rule } from "@gen/spec";
import { offersAfterRoom } from "@gen/verify";
import type { Axes } from "../authoring/axes";

/** The rule id; stable, so a rebuild writes the same rule. */
export const ROOM_UPGRADE_RULE_ID = "upgrade_after_room";

/** A game of runs through rooms: the roguelite genre (first or second) or the "Short runs" structure. */
export const isRoomRuns = (axes: Pick<Axes, "structure" | "genre" | "secondaryGenre">): boolean =>
  axes.genre === "roguelite_chambers" || axes.secondaryGenre === "roguelite_chambers" || axes.structure === "runs";

/**
 * Call after settleSimVersion. Writes nothing for an open world, a game with no upgrades or no chambers, or a
 * game played before SIM_ROOM_CLEARED. Returns whether the rule is now in the spec.
 */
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

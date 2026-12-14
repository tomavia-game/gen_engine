/**
 * G2: the `how` lines of exploration (guide/how.ts, GuideView.how): the `discover`
 * objective and the roof steps the route guide writes (guide.ts). The Jump control
 * climbs, jumps across, rides a zip line and drops down; Interact searches and reads.
 */
import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";
import { rideWords } from "../../guide/ride";
import { registerTodoSource } from "../tutorial/todo";
import { exploreTodo } from "./todo";

/** Does this game hide anything on roofs the player can climb to? */
const roofs = (h: HowCtx) => (h.g.spec.open?.explore?.roofs ?? 0) > 0 && h.g.has("climb");

function discover(h: HowCtx): string {
  const ref = h.o?.ref ?? "";
  if (ref === "collectible") return `Walk over a find to pick it up; the marker shows the nearest.${roofs(h) ? " Some are up on roofs: press {jump} at a ladder to climb." : ""}`;
  if (ref === "secret") {
    const up = roofs(h) ? " Some are up on roofs: press {jump} at a ladder to climb." : "";
    return `Look for a glint. Press {interact} to search a stash or read a note; walk over a find to pick it up.${up}`;
  }
  return `Walk or ${rideWords(h.g).go} to the marker. A place counts as found once you reach it.`;
}

/** The how lines and the free-roam source of exploration (one line in register.ts). */
export function registerExploreHow(): void {
  registerTodoSource(exploreTodo);
  registerHow("discover", discover);
  registerHow("step:search", () => "Walk up to it and press {interact}.");
  registerHow("step:climb_up", () => "Stand at its foot and press {jump} to climb up.");
  registerHow("step:climb_down", () => "Stand at the top and press {jump} to climb down.");
  registerHow("step:roof_jump", () => "Walk to the edge facing the next roof and press {jump} to jump across.");
  registerHow("step:zip", () => "Stand at the post and press {jump} to ride the zip line.");
  registerHow("step:drop", () => "Walk to the edge and press {jump} to drop down. A drop from high up hurts a little.");
}

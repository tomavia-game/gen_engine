/**
 * G2: the `how` lines of the story system (guide/how.ts, GuideView.how):
 *
 *   tail          the objective: keep the gauge in its band, sneak, stay out of sight
 *   step:tail     "Drop back from ..." / "Catch up with ..." (the tail guide's corrections)
 *   fail:spotted  added to any step of a stage that fails when a watcher sees the player:
 *                 sneak (the Sneak control toggles it) and stay out of the sight cones
 *
 * The Sneak line only names the control when the player can sneak (ability `sneak`).
 */
import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";

const canSneak = (h: HowCtx) => h.g.has("sneak");

function tail(h: HowCtx): string {
  const sneak = canSneak(h) ? " Press {sneak} to sneak." : "";
  return `Keep them in sight but not too close: keep the dot on the gauge inside its band.${sneak} Keep out of their sight cone.`;
}

function spotted(h: HowCtx): string {
  if (h.driving) return "Do not let them see you: keep out of the cones on the ground.";
  return canSneak(h) ? "Press {sneak} to sneak, and keep out of the cones on the ground." : "Keep out of the cones on the ground: they show where they look.";
}

export function registerStoryHow(): void {
  registerHow("tail", tail);
  registerHow("step:tail", tail);
  registerHow("fail:spotted", spotted);
}

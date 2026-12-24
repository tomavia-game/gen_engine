import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";

const canSneak = (h: HowCtx) => h.g.has("sneak");

function tail(h: HowCtx): string {
  const sneak = canSneak(h) ? " {sneak} to sneak." : "";
  return `Keep the dot inside the band. Stay out of their cone.${sneak}`;
}

function spotted(h: HowCtx): string {
  if (h.driving) return "Stay out of the cones on the ground.";
  return canSneak(h) ? "Stay out of the cones. {sneak} to sneak." : "Stay out of the cones on the ground.";
}

export function registerStoryHow(): void {
  registerHow("tail", tail);
  registerHow("step:tail", tail);
  registerHow("fail:spotted", spotted);
}

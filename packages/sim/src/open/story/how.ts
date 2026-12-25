import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";

const canSneak = (h: HowCtx) => h.g.has("sneak");

function tail(h: HowCtx): string {
  const sneak = canSneak(h) ? " Sneak with {sneak}." : "";
  return `Don't get too close or too far, and avoid the cone.${sneak}`;
}

function spotted(h: HowCtx): string {
  if (h.driving) return "Stay out of the cones on the ground.";
  return canSneak(h) ? "Stay out of the cones. Sneak with {sneak}." : "Stay out of the cones on the ground.";
}

export function registerStoryHow(): void {
  registerHow("tail", tail);
  registerHow("step:tail", tail);
  registerHow("fail:spotted", spotted);
}

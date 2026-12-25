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

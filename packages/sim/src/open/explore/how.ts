import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";
import { rideWords } from "../../guide/ride";
import { registerTodoSource } from "../tutorial/todo";
import { exploreTodo } from "./todo";

const roofs = (h: HowCtx) => (h.g.spec.open?.explore?.roofs ?? 0) > 0 && h.g.has("climb");

function discover(h: HowCtx): string {
  const ref = h.o?.ref ?? "";
  if (ref === "collectible") return `Walk over each one.${roofs(h) ? " Some are on roofs. Climb ladders with {jump}." : ""}`;
  if (ref === "secret") {
    const up = roofs(h) ? " Some are on roofs. Climb ladders with {jump}." : "";
    return `Look for something shiny and press {interact}.${up}`;
  }
  return `Walk or ${rideWords(h.g).go} to the marker.`;
}

export function registerExploreHow(): void {
  registerTodoSource(exploreTodo);
  registerHow("discover", discover);
  registerHow("step:search", () => "Press {interact} beside it.");
  registerHow("step:climb_up", () => "Press {jump} at the bottom.");
  registerHow("step:climb_down", () => "Press {jump} at the top.");
  registerHow("step:roof_jump", () => "Press {jump} at the edge facing the next roof.");
  registerHow("step:zip", () => "Press {jump} at the post.");
  registerHow("step:drop", () => "Press {jump} at the edge. A long drop hurts.");
}

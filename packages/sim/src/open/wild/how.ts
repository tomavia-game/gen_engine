import type { HowCtx } from "../../guide/registry";
import { registerHow } from "../../guide/registry";
import { registerTodoSource } from "../tutorial/todo";
import { feedsNeeded, tamable } from "./tame";
import { wildTodo } from "./todo";

const guns = (h: HowCtx) => !!h.g.spec.open?.arsenal;

function tame(h: HowCtx): string {
  const c = (h.g.spec.creatures ?? []).find((x) => tamable(x) && (!h.o?.ref || x.id === h.o.ref));
  const n = c ? feedsNeeded(c) : 1;
  const times = n > 1 ? ` Feed it ${n} times.` : "";
  return `Carry its food. Walk up slowly and press {interact}.${times}`;
}

export function registerWildHow(): void {
  registerTodoSource(wildTodo);
  registerHow("tame", tame);
  registerHow("step:harvest", () => "Press {interact} at the grown crop.");
  registerHow("step:grow", () => "It grows while you are away. Harvest it later with {interact}.");
  registerHow("step:plant", () => "Face open ground and press {interact}.");
  registerHow("step:hunt", (h) => (guns(h) ? "Shoot from a distance with {attack}. It runs when you get close." : "Walk up to it slowly, then hit with {attack}."));
  registerHow("step:fish", () => "Face the water and press {interact}. Press again when the bobber dips.");
  registerHow("step:collect", () => "Press {interact} beside your animal.");
  registerHow("step:eat", () => "Press {item} to eat.");
  registerHow("step:warm", () => "Stand by a fire or go indoors.");
}

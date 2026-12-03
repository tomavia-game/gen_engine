/**
 * G2: the `how` lines of survival depth (guide/how.ts, GuideView.how): taming, and the
 * steps the wild item sources write (guide.ts: harvest, grow, plant, hunt, fish, collect),
 * plus eating and warming up, which the to-do list names. Every press names its control
 * with a token; the prompt over the thing uses the same verb.
 */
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
  return `With its food in your bag, walk up slowly and press {interact} to feed it.${times}`;
}

/** The how lines and the free-roam source of survival depth (one line in register.ts). */
export function registerWildHow(): void {
  registerTodoSource(wildTodo);
  registerHow("tame", tame);
  registerHow("step:harvest", () => "Stand at the grown crop and press {interact} to harvest it.");
  registerHow("step:grow", () => "Crops grow while you do other things, even while you sleep. Come back and press {interact} when it is ripe.");
  registerHow("step:plant", () => "With seeds in your bag, face open ground and press {interact} to plant them.");
  registerHow("step:hunt", (h) => (guns(h) ? "Aim at it and press {attack} to fire. It runs when you get close, so shoot from further away." : "Creep up and hit it with {attack}. It runs when you get close."));
  registerHow("step:fish", () => "Face the water with the rod in your bag and press {interact} to cast. When the bobber dips, press {interact} again.");
  registerHow("step:collect", () => "Walk up to your animal and press {interact} to collect what it gives.");
  registerHow("step:eat", () => "Press {item} to eat, or press Eat under the food bar.");
  registerHow("step:warm", () => "Stand close to a lit fire or torch, or go indoors.");
}

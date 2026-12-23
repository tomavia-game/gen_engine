import type { Entity } from "../entity";
import type { Game } from "../game";
import { walker } from "./archetypes/walker";
import { chaser } from "./archetypes/chaser";
import { shooter } from "./archetypes/shooter";
import { MORE_ARCHETYPES } from "./archetypes/index";

export interface Archetype {
  init(e: Entity, g: Game): void;
  update(e: Entity, g: Game): void;
  onDeath?(e: Entity, g: Game): void;
  interrupt?(e: Entity, g: Game): void;
}

export const ARCHETYPES: Record<string, Archetype> = {
  walker,
  chaser,
  shooter,
  ...MORE_ARCHETYPES,
};

const warned = new Set<string>();

export function archetypeFor(_g: Game, id: string): Archetype {
  const a = ARCHETYPES[id];
  if (a) return a;
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[sim] enemy archetype "${id}" is not implemented; falling back to chaser`);
  }
  return ARCHETYPES.chaser!;
}

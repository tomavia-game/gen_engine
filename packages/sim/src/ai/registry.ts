/**
 * Enemy archetype registry. An archetype is a module `{ init, update, onDeath? }`
 * registered here by ENEMY_ARCHETYPES id. See ARCHITECTURE.md, "How to add an
 * enemy archetype".
 */
import type { Entity } from "../entity";
import type { Game } from "../game";
import { walker } from "./archetypes/walker";
import { chaser } from "./archetypes/chaser";
import { shooter } from "./archetypes/shooter";
import { MORE_ARCHETYPES } from "./archetypes/index";

export interface Archetype {
  /** Called once when the enemy spawns (after stats are set). Initialise e.ai fields here. */
  init(e: Entity, g: Game): void;
  /**
   * Called every active tick unless the enemy is spawning, stunned or staggered.
   * Set e.vx / e.vy (the kernel integrates gravity and collision afterwards),
   * the animation, and use the telegraph helpers for every attack.
   */
  update(e: Entity, g: Game): void;
  /** Optional: runs when the enemy dies (splitting, last words). */
  onDeath?(e: Entity, g: Game): void;
  /**
   * Optional: runs when a stagger or stun interrupts the enemy. The kernel has
   * already cleared telegraphs and set e.ai.st = "idle"; reset anything else here.
   */
  interrupt?(e: Entity, g: Game): void;
}

export const ARCHETYPES: Record<string, Archetype> = {
  walker,
  chaser,
  shooter,
  ...MORE_ARCHETYPES,
};

const warned = new Set<string>();

/** The archetype module for an id, falling back to chaser (one warning per id per process). */
export function archetypeFor(_g: Game, id: string): Archetype {
  const a = ARCHETYPES[id];
  if (a) return a;
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[sim] enemy archetype "${id}" is not implemented; falling back to chaser`);
  }
  return ARCHETYPES.chaser!;
}

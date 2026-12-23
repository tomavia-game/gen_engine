import type { Behavior, EnemyArchetype, View } from "@gen/spec";

export const MINION_REF = "$minion";

export type ElementNeed = "minion";
export const ELEMENT_NEEDS: readonly ElementNeed[] = ["minion"];

export interface BehaviorElement {
  id: string;
  kind: "behavior";
  title: string;
  summary: string;
  archetypes: EnemyArchetype[];
  views: View[];
  tags: string[];
  needs: ElementNeed[];
  behavior: Behavior;
  edited?: boolean;
}

export const ELEMENT_LIMITS = {
  states: [2, 6],
  stepsPerList: 6,
  transitionsPerState: 4,
  every: [0.3, 10],
  attackEvery: 1.2,
  moveSpeed: [0.3, 1.6],
  shotCount: [1, 3],
  ringCount: [4, 12],
  explodeRadius: [1, 3],
  spawnCount: [1, 2],
  healPct: [5, 30],
  lightRadius: [1, 6],
  tellSeconds: [0.4, 1.5],
  nearTiles: [1.5, 10],
  farTiles: [3, 16],
  timerSeconds: [0.3, 15],
  hpBelowPct: [5, 95],
  sayChars: 80,
  says: 2,
  titleChars: [3, 40],
  summaryChars: [40, 280],
  tags: [1, 8],
} as const;

export const ATTACK_STEPS = new Set(["shoot_at_player", "shoot_ring", "explode"]);

export const BANNED_STEPS = new Set(["set_flag", "clear_flag", "give_item"]);
export const BANNED_WHENS = new Set(["flag_set", "flag_clear"]);

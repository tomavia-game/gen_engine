/**
 * Saved data of the clarity system (g.d.ow.tutorial): which opening lessons are done,
 * the one on screen, the mission the player chose to track, and what the plain-reason
 * notes last saw. Plain JSON, so a loaded game continues exactly like the original run.
 */
import type { Game } from "../../game";
import { owData } from "../systems";

export const TUTORIAL_VERSION = 1;

export interface TutorialData {
  v: number;
  /** Injection.noTutorial: no lessons at all. */
  skip: boolean;
  /** Lessons done (by doing the thing, or timed out), in the order they finished. */
  done: string[];
  /** The lesson on screen ("" none), when it appeared (play seconds) and where the player stood then. */
  shown: string;
  at: number;
  from: { x: number; y: number };
  /** Play seconds when the last lesson finished: the next waits a moment. */
  last: number;
  /** Things done since the lesson appeared (signals and states the lessons wait for). */
  saw: string[];
  /** The mission the guide and beacon follow when none is active ("" the story). */
  track: string;
  /** Plain-reason notes: last wanted level, clock phase and respawn count seen, and what downed the player. */
  wanted: number;
  phase: string;
  respawns: number;
  cause: string;
  money: number;
}

export function tutorial(g: Game): TutorialData {
  const d = owData<TutorialData>(g, "tutorial", fresh);
  if (d.v !== TUTORIAL_VERSION) migrate(d);
  return d;
}

function fresh(): TutorialData {
  return { v: TUTORIAL_VERSION, skip: false, done: [], shown: "", at: 0, from: { x: 0, y: 0 }, last: -1e9, saw: [], track: "", wanted: 0, phase: "", respawns: 0, cause: "", money: 0 };
}

function migrate(d: TutorialData): void {
  if (d.v > TUTORIAL_VERSION) throw new Error(`sim: tutorial save version ${d.v} is newer than this engine (${TUTORIAL_VERSION})`);
  const f = fresh() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in f) if (cur[k] === undefined) cur[k] = f[k];
  d.v = TUTORIAL_VERSION;
}

/** The mission the player tracks, when it can still be followed (read by the guide). */
export function trackedQuest(g: Game): string {
  const t = (g.d.ow?.tutorial as TutorialData | undefined)?.track ?? "";
  if (!t) return "";
  const q = g.d.quests.find((x) => x.id === t);
  return q && q.state !== "done" ? t : "";
}

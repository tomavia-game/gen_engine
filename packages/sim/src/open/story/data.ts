/**
 * Saved data of the story system (g.d.ow.story). Plain JSON: the call queue and the call
 * on screen, the act announced last, the ending, the notice meters of watchers and the
 * tail in progress all live here, so a loaded game continues exactly like the original.
 */
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when StoryData changes shape, and fill new fields in `story`. */
export const STORY_VERSION = 1;

export interface QueuedCall {
  from: string;
  name: string;
  text: string;
  /** A stage's begin call: "quest:stage" and the tick it was queued, so it is dropped when its mission ends in that tick (dropBeginCalls). */
  stage?: string;
  tick?: number;
}

export interface TailData {
  quest: string;
  stage: number;
  /** Seconds the mission stage had run at the last tick (a smaller value means the stage was retried). */
  lastT: number;
  /** The target has started moving (the player came close enough). */
  go: number;
  /** The target reached the destination. */
  done: number;
  /** 0..1: how close the target is to noticing the player. */
  notice: number;
  /** Seconds the player has been further than `far`. */
  lostT: number;
  /** Where the NPC stood when the stage began (a retry puts it back). */
  sx: number;
  sy: number;
  /** Entity id of the vehicle the target drives, 0 on foot. */
  veh: number;
  /** Walking route along the roads, and the next point on it. */
  path: { x: number; y: number }[];
  pi: number;
  /** Last distance band: -1 too close, 0 good, 1 falling behind. */
  band: number;
  dist: number;
  /** Where the walking target stood last tick (a trip into an interior and back must not move it). */
  lx?: number;
  ly?: number;
  /** Seconds the walking target has made no headway, and the sidestep under way (seconds left, side 1 or -1). */
  stall?: number;
  dodge?: number;
  side?: number;
  /** Where the walking target last made headway (tiles) and the seconds since: boxed in by parked cars, it slips through (tail.ts). */
  bx?: number;
  by?: number;
  bt?: number;
}

export interface StoryData {
  v: number;
  /** Calls waiting, oldest first; the call on screen and its seconds left; seconds before the next may show. */
  queue: QueuedCall[];
  call: (QueuedCall & { t: number }) | null;
  gap: number;
  /** Begin-action calls already heard during the current stage ("quest:stage:index"), so a retry does not repeat them. */
  heard: string[];
  /** The act announced last (0 before the first), the act an injection put the story in, the banner's seconds left. */
  act: number;
  actFloor: number;
  banner: number;
  /** Ending chosen by set_ending ("" none) and the ending shown on winning ("" none yet). */
  chosen: string;
  ending: string;
  /** The win has been handled (ending picked or none). */
  ended: boolean;
  /** Notice 0..1 per watcher entity id, and that watcher's faction. */
  notice: Record<string, number>;
  fac: Record<string, string>;
  /** Last stealth state announced by the `stealth` event. */
  seen: "hidden" | "noticed" | "spotted";
  sneaking: boolean;
  tail: TailData | null;
}

function fresh(): StoryData {
  return {
    v: STORY_VERSION, queue: [], call: null, gap: 0, heard: [], act: 0, actFloor: 0, banner: 0, chosen: "", ending: "", ended: false,
    notice: {}, fac: {}, seen: "hidden", sneaking: false, tail: null,
  };
}

export function story(g: Game): StoryData {
  const d = owData<StoryData>(g, "story", fresh);
  if (d.v !== STORY_VERSION) {
    if (d.v > STORY_VERSION) throw new Error(`sim: story save version ${d.v} is newer than this engine (${STORY_VERSION})`);
    const f = fresh() as unknown as Record<string, unknown>;
    const cur = d as unknown as Record<string, unknown>;
    for (const k in f) if (cur[k] === undefined) cur[k] = f[k];
    d.v = STORY_VERSION;
  }
  return d;
}

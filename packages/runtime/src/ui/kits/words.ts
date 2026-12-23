import type { SimState } from "@gen/spec";
import type { HudCtx } from "../context";

export interface TrackerWords {
  quest: string;
  title: string;
  line: string;
  next: string;
  why: string;
}

export interface ScreenWords {
  tracker: TrackerWords | null;
  side: readonly TrackerWords[];
}

export function screenWords(ctx: HudCtx): ScreenWords | null {
  const director = (ctx as { director?: { screen(state: SimState): ScreenWords } }).director;
  return director ? director.screen(ctx.state) : null;
}

export function trackerFor(words: ScreenWords | null, quest: string): TrackerWords | null {
  return words?.tracker && words.tracker.quest === quest ? words.tracker : null;
}

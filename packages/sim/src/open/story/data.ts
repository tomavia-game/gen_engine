import type { Game } from "../../game";
import { owData } from "../systems";

export const STORY_VERSION = 1;

export interface QueuedCall {
  from: string;
  name: string;
  text: string;
  stage?: string;
  tick?: number;
}

export interface TailData {
  quest: string;
  stage: number;
  lastT: number;
  go: number;
  done: number;
  notice: number;
  lostT: number;
  sx: number;
  sy: number;
  veh: number;
  path: { x: number; y: number }[];
  pi: number;
  band: number;
  dist: number;
  lx?: number;
  ly?: number;
  stall?: number;
  dodge?: number;
  side?: number;
  bx?: number;
  by?: number;
  bt?: number;
}

export interface StoryData {
  v: number;
  queue: QueuedCall[];
  call: (QueuedCall & { t: number }) | null;
  gap: number;
  heard: string[];
  act: number;
  actFloor: number;
  banner: number;
  chosen: string;
  ending: string;
  ended: boolean;
  notice: Record<string, number>;
  fac: Record<string, string>;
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

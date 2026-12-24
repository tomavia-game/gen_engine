import type { Game } from "../../game";
import { owData } from "../systems";

export const TUTORIAL_VERSION = 1;

export interface TutorialData {
  v: number;
  skip: boolean;
  done: string[];
  shown: string;
  at: number;
  from: { x: number; y: number };
  last: number;
  saw: string[];
  track: string;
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

export function trackedQuest(g: Game): string {
  const t = (g.d.ow?.tutorial as TutorialData | undefined)?.track ?? "";
  if (!t) return "";
  const q = g.d.quests.find((x) => x.id === t);
  return q && q.state !== "done" ? t : "";
}

/**
 * A mission that says "race" and has no race (study round C, #248): the compile or the repair ladder turned
 * a race into a drive or a walk and left the words, so "Race Rook through 8 gates" passed on stepping
 * through a door. `open.race_not_raced` reports each stage line and each sentence of the mission's
 * description that tells the player to race when no stage of the mission is a `race`. The pipeline rewrites
 * those lines from the objective (stages/consistency.ts `raceWords`); a mission that keeps one does not ship.
 */
import { splitSentences, type GameSpec } from "@gen/spec";
import type { Ctx } from "../context";

/** "Race" as an instruction: at the start of a sentence or clause, or after a word that hands the step to the player. */
const RACE_STEP = /(?:^|[.!?:;,]\s*|\b(?:then|and|first|now|go|you|you'll|you will|you must|you need to|you have to|need you to|to)\s+)race\b/i;

export interface RaceLine {
  quest: string;
  /** Issue path: the stage's text or the mission's description. */
  path: string;
  /** -1 for the description. */
  stage: number;
  /** The line, or the sentence of the description. */
  text: string;
}

/** Whether a line tells the player to race. */
export const saysRace = (text: string): boolean => splitSentences(text).some((s) => RACE_STEP.test(s.trim()));

export function findRacesNotRaced(spec: GameSpec): RaceLine[] {
  if (!spec.open) return [];
  const out: RaceLine[] = [];
  spec.quests.forEach((q, qi) => {
    if (!q.mission || q.stages.some((s) => s.objective.type === "race")) return;
    q.stages.forEach((s, k) => {
      if (saysRace(s.text)) out.push({ quest: q.id, path: `quests[${qi}].stages[${k}].text`, stage: k, text: s.text });
    });
    for (const s of splitSentences(q.desc)) if (RACE_STEP.test(s.trim())) out.push({ quest: q.id, path: `quests[${qi}].desc`, stage: -1, text: s });
  });
  return out;
}

export function checkRaceLines(ctx: Ctx): void {
  for (const f of findRacesNotRaced(ctx.spec)) {
    ctx.add("open.race_not_raced", f.path, `Mission ${f.quest} tells the player to race ("${f.text}"), but none of its stages is a race.`,
      "Say what the stage really asks (a drive, a place to reach), or make the stage a race that finishes on the roads.");
  }
}

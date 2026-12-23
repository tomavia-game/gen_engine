import { splitSentences, type GameSpec } from "@gen/spec";
import type { Ctx } from "../context";

const RACE_STEP = /(?:^|[.!?:;,]\s*|\b(?:then|and|first|now|go|you|you'll|you will|you must|you need to|you have to|need you to|to)\s+)race\b/i;

export interface RaceLine {
  quest: string;
  path: string;
  stage: number;
  text: string;
}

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

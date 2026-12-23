/**
 * Play length against the length asked (#94). Nothing compared the bots' measured time with
 * `meta.minutes`; a game the ladder cut down to a third of its length shipped silently. This
 * reads the mid bot's won playtests (any won one when no mid run won), scales them for a person
 * with `PACE` (@gen/spec tuning) and reports a game under `PACE.shortShare` of the length asked:
 * a warning in the report and one plain line for the creator. Never blocking. Regional games only.
 */
import { PACE, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";

export interface PaceShort {
  issue: Issue;
  /** The line for the creator (Job.changes). */
  line: string;
  personMinutes: number;
}

export function paceShort(spec: GameSpec, playtests: VerifyReport["playtests"], humanMinutes = 0): PaceShort | null {
  if (spec.open || !spec.meta.minutes) return null;
  const won = playtests.filter((p) => p.outcome === "won");
  const mid = won.filter((p) => p.skill === "mid");
  const runs = (mid.length ? mid : won).map((p) => p.seconds).sort((a, b) => a - b);
  if (!runs.length) return null;
  const median = runs[Math.floor((runs.length - 1) / 2)]!;
  const played = humanMinutes > 0;
  const personMinutes = played ? humanMinutes : (median * PACE.personPerMidBot) / 60;
  if (personMinutes >= PACE.shortShare * spec.meta.minutes) return null;
  const about = Math.max(1, Math.round(personMinutes));
  return {
    personMinutes,
    issue: {
      code: "pace.short", severity: "warn", path: "meta.minutes", fixed: false,
      message: `The mid bot finished in ${Math.round(median)} s; ${played ? "our test player took" : "a person would take"} about ${about} min, under ${Math.round(PACE.shortShare * 100)}% of the ${spec.meta.minutes} min the game asks for.`,
      hint: "Add places, quests or challenge, or ask for a shorter game.",
    } as Issue,
    line: `The game is shorter than asked: about ${about} minute${about === 1 ? "" : "s"} for a first play, against the ${spec.meta.minutes} minutes you chose.`,
  };
}

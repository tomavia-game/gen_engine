/**
 * Loops the engine does not run (round C, Fox Fold): the rooms do not change between runs, and the draft of
 * three opens on a level-up, not after every room. The text pass says what is true (templates.ts); the creator
 * reads one line when their prompt or the game's text asked for the loop (stages/repair.ts). From SIM_ROOM_CLEARED a
 * game of runs offers the choice after every cleared room (compile/rooms.ts), and its promise stands.
 */
import { plainTextIssues } from "@gen/verify";
import { draftPromiseSentences, offersAfterRoom, runPromiseSentences, upgradeNoun } from "@gen/verify";
import type { GameSpec } from "@gen/spec";

/** What a line that only promised new rooms becomes. */
export const RUN_TRUTH = "If you fall, the run starts over from the beginning.";
/** The creator's line when the prompt or the text asked for other rooms on a new run. */
export const RUN_LINE = "Every run uses the same rooms: this engine does not yet rebuild the rooms for a new run.";

const an = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

/** The creator's line when the prompt or the text asked for a choice after every room. */
export function draftLine(spec: GameSpec): string {
  const noun = upgradeNoun(spec);
  return `You pick ${an(noun)} ${noun} when you level up, not after every room.`;
}

const DEADLINE = /\b(?:time limit|against (?:the clock|time)|beat the clock)\b|\bbefore (?!each\b|every\b)[^.,;!?]{1,40}?\b(?:closes?|shuts?|leaves?|departs?|runs? out)\b(?! in\b)/gi;
const NO_DEADLINE = /\b(?:no|not|never|without)\b[^.,;!?]{0,12}$/i;

export function timeLimitLine(prompt: string, shipped: GameSpec): string {
  const asked = [...prompt.matchAll(DEADLINE)].find((m) => !NO_DEADLINE.test(prompt.slice(0, m.index)));
  if (!asked || shipped.lose.timeLimit > 0 || shipped.quests.some((q) => q.stages.some((st) => (st.timer ?? 0) > 0))) return "";
  return `You wrote "${asked[0]}"; the game has no time limit.`;
}

/** Creator lines for the loops the prompt or the written game asked for and this game does not run. */
export function loopLines(prompt: string, authored: GameSpec, shipped: GameSpec): string[] {
  const asked = plainTextIssues(authored);
  const out: string[] = [];
  // #220: a game shipped with run worlds rebuilds the rooms for a new run, so nothing is missing.
  if (!shipped.meta.runs && (runPromiseSentences(prompt).length || asked.some((i) => i.code === "text.run_promise"))) out.push(RUN_LINE);
  // A game that offers the choice after every cleared room (#221) runs the loop: no line.
  if (shipped.progression.xp && !offersAfterRoom(shipped) && (draftPromiseSentences(shipped, prompt).length || asked.some((i) => i.code === "text.draft_promise"))) out.push(draftLine(shipped));
  const time = timeLimitLine(prompt, shipped);
  if (time) out.push(time);
  return out;
}

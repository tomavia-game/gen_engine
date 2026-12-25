import { plainTextIssues } from "@gen/verify";
import { draftPromiseSentences, offersAfterRoom, runPromiseSentences, upgradeNoun } from "@gen/verify";
import type { GameSpec } from "@gen/spec";

export const RUN_TRUTH = "If you fall, the run starts over from the beginning.";
export const RUN_LINE = "Every run uses the same rooms: this engine does not yet rebuild the rooms for a new run.";

const an = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

export function draftLine(spec: GameSpec): string {
  const noun = upgradeNoun(spec);
  return `You pick ${an(noun)} ${noun} when you level up, not after every room.`;
}

const DEADLINE = /\b(?:time limit|against (?:the clock|time)|beat the clock)\b|\bbefore (?!each\b|every\b)[^.,;!?]{1,40}?\b(?:closes?|shuts?|leaves?|departs?|runs? out)\b(?! in\b)/gi;
const NO_DEADLINE = /\b(?:no|not|never|without)\b[^.,;!?]{0,12}$/i;

export function timeLimitLine(prompt: string, shipped: GameSpec): string {
  const asked = [...prompt.matchAll(DEADLINE)].find((m) => !NO_DEADLINE.test(prompt.slice(0, m.index)));
  if (!asked || shipped.lose.timeLimit > 0 || shipped.quests.some((q) => q.stages.some((st) => (st.timer ?? 0) > 0))) return "";
  return `You wrote "${asked[0]}", but the game has no time limit.`;
}

export function loopLines(prompt: string, authored: GameSpec, shipped: GameSpec): string[] {
  const asked = plainTextIssues(authored);
  const out: string[] = [];
  if (!shipped.meta.runs && (runPromiseSentences(prompt).length || asked.some((i) => i.code === "text.run_promise"))) out.push(RUN_LINE);
  if (shipped.progression.xp && !offersAfterRoom(shipped) && (draftPromiseSentences(shipped, prompt).length || asked.some((i) => i.code === "text.draft_promise"))) out.push(draftLine(shipped));
  const time = timeLimitLine(prompt, shipped);
  if (time) out.push(time);
  return out;
}

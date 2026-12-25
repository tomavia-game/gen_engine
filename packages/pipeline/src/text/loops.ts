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

export function loopLines(prompt: string, authored: GameSpec, shipped: GameSpec): string[] {
  const asked = plainTextIssues(authored);
  const out: string[] = [];
  if (!shipped.meta.runs && (runPromiseSentences(prompt).length || asked.some((i) => i.code === "text.run_promise"))) out.push(RUN_LINE);
  if (shipped.progression.xp && !offersAfterRoom(shipped) && (draftPromiseSentences(shipped, prompt).length || asked.some((i) => i.code === "text.draft_promise"))) out.push(draftLine(shipped));
  return out;
}

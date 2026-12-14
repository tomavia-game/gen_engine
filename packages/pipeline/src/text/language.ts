/**
 * Strong language the creator asked for survives the text pass (#95).
 *
 * With `language` among the confirmed themes, the writing stages may give a hard-boiled
 * character a swear word in dialogue (the mature-themes skill). The text pass then rewrites
 * failing lines (the model's repair, the templates) to make them plain, and a rewritten line
 * can lose the one word that set the voice. This puts the sentence that carried it back on
 * the line when it fits. It adds nothing new: only a sentence the game's own writers wrote
 * for that line, and only in dialogue (never objectives, signs, items, goal, win or lose).
 * It does not touch the content limits (packages/spec/src/content.ts).
 */
import { splitSentences, type GameSpec } from "@gen/spec";
import { PLAIN_LIMITS } from "@gen/verify";
import { keyForPath } from "./keys";

/** Common swear words and oaths. Matching one only marks a line as carrying the voice the creator asked for. */
export const STRONG = /\b(damn(ed|it)?|goddamn(ed)?|hell|bastards?|bloody|shit\w*|crap|arse|ass(hole)?s?|bitch\w*|piss(ed)?|fuck\w*|bollocks|screw (you|it|this))\b/i;

/** Rewrites (by stable key) that restore a strong sentence a dialogue line lost between `before` and `after`. */
export function keepStrongLanguage(before: GameSpec, after: GameSpec): Record<string, string> {
  const fixes: Record<string, string> = {};
  for (const d of before.dialogues) {
    const da = after.dialogues.find((x) => x.id === d.id);
    if (!da) continue;
    for (const n of d.nodes) {
      if (n.who === "player" || !STRONG.test(n.text)) continue;
      const ni = da.nodes.findIndex((x) => x.id === n.id);
      const na = da.nodes[ni];
      if (!na || STRONG.test(na.text)) continue;
      const strong = splitSentences(n.text).find((s) => STRONG.test(s));
      if (!strong) continue;
      // The rewritten line's first sentence carries the instruction; later ones give way to the strong one when it does not fit.
      const kept = splitSentences(na.text.trim());
      while (kept.length > 1 && `${kept.join(" ")} ${strong}`.length > PLAIN_LIMITS.dialogue) kept.pop();
      const text = `${kept.join(" ")} ${strong}`.trim();
      if (text.length > PLAIN_LIMITS.dialogue) continue;
      fixes[keyForPath(after, `dialogues[${after.dialogues.indexOf(da)}].nodes[${ni}].text`)] = text;
    }
  }
  return fixes;
}

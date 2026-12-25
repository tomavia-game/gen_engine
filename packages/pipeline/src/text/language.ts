import { splitSentences, type GameSpec } from "@gen/spec";
import { PLAIN_LIMITS } from "@gen/verify";
import { keyForPath } from "./keys";

export const STRONG = /\b(damn(ed|it)?|goddamn(ed)?|hell|bastards?|bloody|shit\w*|crap|arse|ass(hole)?s?|bitch\w*|piss(ed)?|fuck\w*|bollocks|screw (you|it|this))\b/i;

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
      const kept = splitSentences(na.text.trim());
      while (kept.length > 1 && `${kept.join(" ")} ${strong}`.length > PLAIN_LIMITS.dialogue) kept.pop();
      const text = `${kept.join(" ")} ${strong}`.trim();
      if (text.length > PLAIN_LIMITS.dialogue) continue;
      fixes[keyForPath(after, `dialogues[${after.dialogues.indexOf(da)}].nodes[${ni}].text`)] = text;
    }
  }
  return fixes;
}

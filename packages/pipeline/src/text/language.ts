import { overLimit, splitSentences, wholeSentences, wordCount, type GameSpec } from "@gen/spec";
import { PLAIN_LIMITS, writtenLimits } from "@gen/verify";
import { keyForPath } from "./keys";
import { plainReply } from "./whole";

export const STRONG = /\b(damn(ed|it)?|goddamn(ed)?|hell|bastards?|bloody|shit\w*|crap|arse|ass(hole)?s?|bitch\w*|piss(ed)?|fuck\w*|bollocks|screw (you|it|this))\b/i;

export function keepStrongLanguage(before: GameSpec, after: GameSpec): Record<string, string> {
  const fixes: Record<string, string> = {};
  const limit = writtenLimits(after)?.byKind.dialogue ?? null;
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
      const over = (t: string) => (limit ? !!overLimit(t, limit) : t.length > PLAIN_LIMITS.dialogue);
      while (kept.length > (limit ? 0 : 1) && over(`${kept.join(" ")} ${strong}`.trim())) {
        if (limit) kept.splice(kept.reduce((least, x, i) => (wordCount(x) < wordCount(kept[least]!) ? i : least), 0), 1);
        else kept.pop();
      }
      const text = `${kept.join(" ")} ${strong}`.trim();
      if (over(text)) continue;
      fixes[keyForPath(after, `dialogues[${after.dialogues.indexOf(da)}].nodes[${ni}].text`)] = text;
    }
  }
  return fixes;
}

export function leaveOutStrongLanguage(spec: GameSpec): Record<string, string> {
  if (!wholeSentences(spec.meta.text)) return {};
  const fixes: Record<string, string> = {};
  spec.dialogues.forEach((d, i) => d.nodes.forEach((n, j) => {
    if (!STRONG.test(n.text)) return;
    const mild = splitSentences(n.text).filter((x) => !STRONG.test(x)).join(" ").trim();
    fixes[keyForPath(spec, `dialogues[${i}].nodes[${j}].text`)] = mild || plainReply(`${d.id}/${n.id}`);
  }));
  return fixes;
}

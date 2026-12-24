import { TEXT_RULES, limitsOf, parseSpec, type GameSpec, type TextStyle } from "@gen/spec";
import type { Models } from "../providers/types";
import { castNotes, coldRead, problemsOf, together, wordsIn, placeTips, writeLines, type EditorCall } from "./editor";
import { applyTextFixes } from "./keys";
import { enforcePlainText } from "./templates";
import { makeTrue, type FactsDone } from "./truth";
import { keepQuiet } from "./cards";
import { settleVisits } from "./visits";
import { OPENING_STEP, settleWhole, spareSlots } from "./whole";

export interface Rewritten {
  spec: GameSpec;
  words: { before: number; after: number };
  lines: { rewritten: number; again: number; edited: number; slots: number };
  people: string;
  facts: FactsDone;
  left: string[];
}

export interface RewriteOptions {
  style: TextStyle;
  seed: string;
  timeoutMs?: number;
  about?: string;
  editor?: boolean;
  log?: (line: string) => void;
}

const COLD_READS = 2;
const REWRITES_FOR_TRUTH = 2;

function premiseOf(spec: GameSpec): string {
  const story = spec.open?.story;
  const old = [spec.meta.synopsis, ...spec.text.intro, ...(story?.acts ?? []).map((a) => a.intro), ...(story?.endings ?? []).map((e) => `Ending: ${e.text}`)].filter((l) => l.trim());
  return `The premise, in the old wording (keep its people and places, not how it says it): ${old.join(" ")}`;
}

export async function rewriteText(models: Models, base: GameSpec, o: RewriteOptions): Promise<Rewritten> {
  const spec = structuredClone(base);
  spec.meta.text = { ...o.style, rules: TEXT_RULES };
  const call: EditorCall = { models, timeoutMs: o.timeoutMs ?? 240_000, about: o.about ?? premiseOf(base), ...(o.log ? { log: o.log } : {}) };
  if (limitsOf(spec.meta.text)?.introLines) spec.text.intro = [spec.text.intro.find((l) => l.trim() && !OPENING_STEP.test(l)) ?? spec.meta.synopsis];
  const lines = { rewritten: 0, again: 0, edited: 0, slots: spareSlots(spec) };
  settleVisits(spec);
  settleWhole(spec, true);
  const { text: people, tips } = await castNotes(call, spec, o.seed);
  placeTips(spec, tips);
  const put = (fixes: Record<string, string>): number => {
    const n = applyTextFixes(spec, fixes);
    settleWhole(spec);
    return n;
  };
  const again = async (problems: ReadonlyMap<string, readonly string[]>) => (problems.size ? put(await writeLines(call, spec, { label: "text_again", people, problems })) : 0);
  lines.rewritten = put(await writeLines(call, spec, { label: "text_rewrite", people }));
  for (let pass = 0; pass < (o.editor === false ? 0 : COLD_READS); pass++) lines.edited += await again(together(await coldRead(call, spec), problemsOf(spec)));
  const facts = await makeTrue({
    call: () => call, spec: () => spec, put, rewrites: REWRITES_FOR_TRUTH, ...(people ? { story: people } : {}),
    write: (problems) => writeLines(call, spec, { label: "text_again", people, problems }),
  });
  lines.again = facts.rewritten;
  keepQuiet(base, spec);
  enforcePlainText(spec);
  return { spec: parseSpec(spec), people, facts, words: { before: wordsIn(base), after: wordsIn(spec) }, lines, left: [...problemsOf(spec)].map(([path, why]) => `${path}: ${why.join(" ")}`) };
}

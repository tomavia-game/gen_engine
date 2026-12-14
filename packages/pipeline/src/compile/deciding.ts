/**
 * Deciding choice (issue #36): make a final choice that decides nothing decide.
 *
 * Verify's `choice.decides_nothing` finds a `choice` stage of the winning quest whose
 * options set different outcome flags that nothing reads, so every option wins. When
 * code can tell which option is right, the wrong options lose (with the model's own
 * wrong-outcome line when the node they lead to has one) and no longer set the stage's
 * flag, so only the right option finishes the quest. Bracketed consequences are taken
 * out of the labels. When code cannot tell, the spec is left alone: the verify error
 * stands and the model repair is asked to write the `lose` itself.
 *
 * Regional games only; open worlds have their own endings (`set_ending`).
 */
import type { Action, GameSpec } from "@gen/spec";
import { idleChoices, LABEL_SPOILER, type StageChoice } from "@gen/verify";
import { clip } from "../util/text";

/** Words that mark an outcome as the bad one, in a flag name or the line the option leads to. */
const BAD = /\b(wrong|false|innocent|fail|failed|fails|lost|lose|loses|bad|escapes?|escaped|slips?|got away|gets away|too late|walks free)\b/i;
/** Parts of an outcome flag that name the act, not who or what was chosen. */
const ACT_WORDS = new Set(["chose", "choose", "chosen", "picked", "pick", "accused", "accuse", "named", "name", "blamed", "blame", "sided", "side", "with", "the", "a", "an", "of", "to"]);
const TITLES = new Set(["Mr", "Mrs", "Ms", "Miss", "Dr", "Lady", "Lord", "Sir", "Captain", "The"]);
const ACTION_TEXT_MAX = 120;

export interface Decision {
  choice: StageChoice;
  /** Option indexes (in the node's choices) that are wrong. */
  wrong: number[];
  why: string;
}

/** Which options are wrong, or null when code cannot tell without guessing. */
export function decide(spec: GameSpec, c: StageChoice): Decision | null {
  const options = c.options.filter((o) => o.finishes);
  const d = spec.dialogues[c.dialogueIndex]!;
  const nodeText = (id: string) => d.nodes.find((n) => n.id === id)?.text ?? "";
  const bad = new Set<number>();
  const reasons: string[] = [];
  for (const o of options) {
    if (o.loses) (bad.add(o.index), reasons.push(`option ${o.index + 1} already loses`));
    else if (o.outcomeFlags.some((f) => BAD.test(f.replace(/_/g, " ")))) (bad.add(o.index), reasons.push(`flag ${o.outcomeFlags.join(",")} names a bad outcome`));
    else if (BAD.test(nodeText(o.next))) (bad.add(o.index), reasons.push(`option ${o.index + 1} leads to a bad-ending line`));
  }
  const right = rightByWin(spec, c);
  if (bad.size > 0 && bad.size < options.length) {
    if (right !== undefined && bad.has(right)) return null;
    return { choice: c, wrong: [...bad], why: reasons.join("; ") };
  }
  if (bad.size === 0 && right !== undefined) {
    return { choice: c, wrong: options.map((o) => o.index).filter((i) => i !== right), why: `only option ${right + 1} names who the win text names` };
  }
  return null;
}

/** The one option whose chosen name appears in the win's own text, if exactly one does. */
function rightByWin(spec: GameSpec, c: StageChoice): number | undefined {
  const winTexts: string[] = [spec.win.text];
  const collect = (acts: Action[]) => { if (acts.some((a) => a.do === "win")) winTexts.push(...acts.filter((a) => a.do === "win" || a.do === "banner" || a.do === "toast").map((a) => a.text)); };
  for (const r of spec.rules) collect(r.do);
  for (const q of spec.quests) collect(q.rewards);
  const text = winTexts.join(" ").toLowerCase();
  const hits = c.options.filter((o) => o.finishes && namesOf(o.text, o.outcomeFlags).some((n) => new RegExp(`\\b${n.toLowerCase()}\\b`).test(text)));
  return hits.length === 1 ? hits[0]!.index : undefined;
}

/** Who or what an option picks: proper names in its label (past the verb) and the telling parts of its flags. */
function namesOf(label: string, flags: string[]): string[] {
  const words = label.replace(LABEL_SPOILER, " ").split(/[^A-Za-z']+/).filter(Boolean).slice(1);
  const proper = words.filter((w) => /^[A-Z]/.test(w) && !TITLES.has(w) && w.length > 2);
  const fromFlags = flags.flatMap((f) => f.split("_")).filter((w) => w.length > 2 && !ACT_WORDS.has(w) && !BAD.test(w));
  return [...new Set([...proper, ...fromFlags])].filter((w) => /^[A-Za-z']+$/.test(w));
}

/** The line a wrong option loses with: the model's own bad-ending line, else a plain template. */
function loseText(spec: GameSpec, c: StageChoice, index: number): string {
  const d = spec.dialogues[c.dialogueIndex]!;
  const o = c.options.find((x) => x.index === index)!;
  const line = d.nodes.find((n) => n.id === o.next)?.text ?? "";
  if (line && BAD.test(line)) {
    const withTip = `${line.trim()} Try again.`;
    return withTip.length <= ACTION_TEXT_MAX ? withTip : clip(line, ACTION_TEXT_MAX);
  }
  const label = o.text.replace(LABEL_SPOILER, " ").trim().replace(/[.!?]+$/, "");
  return clip(`That was the wrong choice (${label}). Look again at what you found, and try again.`, ACTION_TEXT_MAX);
}

/**
 * Apply every decision code can make; returns what changed. Mutates `spec`.
 * The stage's flag stays on the right options only, so the win needs the right choice.
 */
export function decideChoices(spec: GameSpec, fix: (msg: string) => void = () => {}): string[] {
  if (spec.open) return [];
  const changes: string[] = [];
  for (const c of idleChoices(spec)) {
    const decision = decide(spec, c);
    if (!decision) continue;
    const node = spec.dialogues[c.dialogueIndex]!.nodes[c.nodeIndex]!;
    for (const i of decision.wrong) {
      const opt = node.choices[i]!;
      const text = loseText(spec, c, i);
      opt.do = opt.do.filter((a) => !(a.do === "set_flag" && a.ref === c.flag));
      if (!opt.do.some((a) => a.do === "lose")) opt.do.push({ do: "lose", ref: "", n: 0, at: "", text });
    }
    for (const o of c.options) {
      const opt = node.choices[o.index]!;
      opt.text = opt.text.replace(LABEL_SPOILER, " ").replace(/\s+/g, " ").trim();
    }
    const msg = `quest ${c.quest}: the choice in ${c.dialogue} now decides the ending: ${decision.wrong.map((i) => `"${node.choices[i]!.text}"`).join(", ")} lose (${decision.why})`;
    changes.push(msg);
    fix(msg);
  }
  return changes;
}

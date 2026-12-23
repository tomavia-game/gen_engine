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
import { parseSpec, type Action, type GameSpec } from "@gen/spec";
import { idleChoices, LABEL_SPOILER, type StageChoice } from "@gen/verify";
import { clip } from "../util/text";
import { otherPages } from "./adopt";

/** Words that mark an outcome as the bad one, in a flag name or the line the option leads to. */
const BAD = /\b(wrong|false|innocent|fail|failed|fails|lost|lose|loses|bad|escapes?|escaped|slips?|got away|gets away|too late|walks free)\b/i;
/** Parts of an outcome flag that name the act, not who or what was chosen. */
const ACT_WORDS = new Set(["chose", "choose", "chosen", "picked", "pick", "accused", "accuse", "named", "name", "blamed", "blame", "sided", "side", "with", "the", "a", "an", "of", "to"]);
const TITLES = new Set(["Mr", "Mrs", "Ms", "Miss", "Dr", "Lady", "Lord", "Sir", "Captain", "The"]);
const ACTION_TEXT_MAX = 120;
/** How the creator's line about this repair opens (stages/repair.ts finds it by these words). */
export const DECIDING_LINE = "The final choice now decides the ending";

export interface Decision {
  choice: StageChoice;
  /** Option indexes (in the node's choices) that are wrong. */
  wrong: number[];
  why: string;
}

/**
 * Which options are wrong, or null when code cannot tell without guessing. Only a positive signal decides
 * (review d9): an option that already leads to a `lose` (the others are right), or the win's own text (the win
 * text, a winning rule's lines, a winning quest reward) naming whom exactly one option picks. The word list
 * (wrong, innocent, escape...) only supports such a signal: alone it never makes an option a loss, so a mercy
 * or flavour choice ("Let the fox escape", "Declare him innocent") is left alone.
 */
export function decide(spec: GameSpec, c: StageChoice): Decision | null {
  const options = c.options.filter((o) => o.finishes);
  const d = spec.dialogues[c.dialogueIndex]!;
  const nodeText = (id: string) => d.nodes.find((n) => n.id === id)?.text ?? "";
  const losing = options.filter((o) => o.loses).map((o) => o.index);
  if (losing.length > 0 && losing.length < options.length) return { choice: c, wrong: losing, why: `option ${losing.map((i) => i + 1).join(", ")} already loses` };
  const byItem = rightByItemRule(spec, c);
  if (byItem !== undefined) return { choice: c, wrong: options.map((o) => o.index).filter((i) => i !== byItem), why: `only option ${byItem + 1} asks for the item the winning rule on "${c.flag}" checks` };
  if (c.kind === "fate") return null;
  const right = rightByWin(spec, c);
  if (right === undefined) return null;
  const worded = (o: (typeof options)[number]) => o.outcomeFlags.some((f) => BAD.test(f.replace(/_/g, " "))) || BAD.test(nodeText(o.next));
  // The words contradict the win text (the option it names reads as the bad ending): do not guess.
  if (worded(options.find((o) => o.index === right)!)) return null;
  const wrong = options.map((o) => o.index).filter((i) => i !== right);
  const support = options.filter((o) => wrong.includes(o.index) && worded(o)).length;
  return { choice: c, wrong, why: `only option ${right + 1} names who the win text names${support ? `; ${support} wrong option(s) also read as the bad ending` : ""}` };
}

/**
 * The shape a model writes when it hangs the ending on a rule: a rule on the choice flag wins only
 * with item X, a sibling rule on the same flag without X does not lose, and exactly one option asks
 * for X in its own condition. That option is the right one (the smoke detective: "Accuse Valli" needs
 * the Pearl Clasp; the other accusations only showed a banner and the game went on).
 */
function rightByItemRule(spec: GameSpec, c: StageChoice): number | undefined {
  const onFlag = spec.rules.filter((r) => r.on === "flag_set" && r.ref === c.flag);
  const needs = (conds: GameSpec["rules"][number]["if"], item: string) => conds.some((x) => x.test === "has_item" && x.ref === item && (x.op === "ge" || x.op === "gt" || x.op === "is") && (x.op !== "gt" || x.n >= 0));
  for (const win of onFlag.filter((r) => r.do.some((a) => a.do === "win"))) {
    const item = win.if.find((x) => x.test === "has_item" && (x.op === "ge" || x.op === "gt"))?.ref;
    if (!item) continue;
    const sibling = onFlag.some((r) => r !== win && !r.do.some((a) => a.do === "lose" || a.do === "win") && !needs(r.if, item));
    if (!sibling) continue;
    const d = spec.dialogues[c.dialogueIndex]!;
    const node = d.nodes[c.nodeIndex]!;
    const asking = c.options.filter((o) => o.finishes && needs(node.choices[o.index]?.if ?? [], item));
    if (asking.length === 1) return asking[0]!.index;
  }
  return undefined;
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
    // A question asked in pages (compile pages more than four choices, #272): the right option is on this page,
    // so an option on another page that still passes the stage is wrong like the rest.
    const dlg = spec.dialogues[c.dialogueIndex]!;
    for (const page of otherPages(dlg, node)) {
      for (const opt of page.choices) {
        if (!opt.do.some((a) => a.do === "set_flag" && a.ref === c.flag)) continue;
        opt.do = opt.do.filter((a) => !(a.do === "set_flag" && a.ref === c.flag));
        const line = dlg.nodes.find((n) => n.id === opt.next)?.text ?? "";
        const label = opt.text.replace(LABEL_SPOILER, " ").trim().replace(/[.!?]+$/, "");
        const text = line && BAD.test(line) && `${line.trim()} Try again.`.length <= ACTION_TEXT_MAX ? `${line.trim()} Try again.` : clip(`That was the wrong choice (${label}). Look again at what you found, and try again.`, ACTION_TEXT_MAX);
        if (!opt.do.some((a) => a.do === "lose")) opt.do.push({ do: "lose", ref: "", n: 0, at: "", text });
        opt.text = opt.text.replace(LABEL_SPOILER, " ").replace(/\s+/g, " ").trim();
      }
    }
    const msg = `quest ${c.quest}: the choice in ${c.dialogue} now decides the ending: ${decision.wrong.map((i) => `"${node.choices[i]!.text}"`).join(", ")} lose (${decision.why})`;
    changes.push(msg);
    fix(msg);
    // The creator reads what changed (Job.changes, stages/repair.ts picks these lines up by their opening words).
    const right = c.options.filter((o) => o.finishes && !decision.wrong.includes(o.index)).map((o) => `"${node.choices[o.index]!.text}"`);
    const line = `${DECIDING_LINE}: choosing anything but ${right.join(" or ")} loses.`;
    changes.push(line);
    fix(line);
  }
  return changes;
}

/**
 * The deciding-choice repair as a pure function for a stored game (the republish path, stream F's
 * reverify): no models, no host, deterministic. The same spec object comes back when nothing
 * changes; `changes` holds only the creator's plain sentence ("The final choice now decides the
 * ending: …"), one per mended choice.
 */
export function mendDecidingChoices(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (spec.open) return { spec, changes: [] };
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const all = decideChoices(s);
  if (!all.length) return { spec, changes: [] };
  return { spec: parseSpec(s), changes: all.filter((line) => line.startsWith(DECIDING_LINE)) };
}

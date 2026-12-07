/**
 * Text after structural repair. When the repair ladder removes or renames
 * regions, bosses, NPCs, items or landmarks, the text the models wrote for the
 * authored game still names them. A line that sends the player somewhere that
 * does not exist is worse than a vague one, so every such line is rewritten:
 * the sentences naming a removed thing are dropped, and a line left empty is
 * rebuilt from the templates with the final spec's own names. Then the
 * plain-text enforcement runs again on the final spec.
 *
 * Deterministic: the same specs always give the same rewrites.
 */
import { bossInSentence, type GameSpec, type Issue } from "@gen/spec";
import { finalBoss } from "../stages/fixes";
import { goneNames, namesPhrase, staleNameIssues, stepsGivenBy, unkeptOpenings } from "@gen/verify";
import { clip } from "../util/text";
import { getText, limits, setText } from "./keys";
import { SMALL_TALK, directionLine, enforcePlainText, goalTemplate, itemEffect, questTitleTemplate, shopLine, stepLine, stepPhrase, storyTemplate } from "./templates";

type Spec = GameSpec;

const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** The text without the sentences that name any of `gone`. */
export function dropStale(text: string, gone: readonly string[]): string {
  return sentences(text).filter((s) => !gone.some((n) => namesPhrase(s, n))).join(" ").trim();
}

/** The first step of the main quest as a line, or "". */
function firstStep(spec: Spec): string {
  const q = spec.quests.find((x) => x.main) ?? spec.quests[0];
  const st = q?.stages[0];
  return st ? `${stepPhrase(spec, st.objective)}.` : "";
}

/** What a line at `path` becomes when nothing of it survives, built from the final spec. */
function fallback(spec: Spec, path: string): string {
  let m: RegExpMatchArray | null;
  if (path === "text.goal" || path === "meta.tagline") return goalTemplate(spec);
  if (path === "meta.synopsis") return `${goalTemplate(spec)} ${firstStep(spec)}`.trim();
  if (path === "win.text") {
    const boss = spec.bosses.find((b) => b.id === finalBoss(spec));
    return boss ? `You defeated ${bossInSentence(boss.name)}. You won!` : `You did it: ${lowerFirst(goalTemplate(spec).replace(/\.$/, ""))}.`;
  }
  if (path === "lose.text") return "You fell. Try again from the last checkpoint.";
  if ((m = path.match(/^text\.intro\[(\d+)\]$/))) return Number(m[1]) === 0 ? goalTemplate(spec) : Number(m[1]) === 1 ? firstStep(spec) : "";
  if ((m = path.match(/^quests\[(\d+)\]\.title$/))) return questTitleTemplate(spec, Number(m[1]));
  if ((m = path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]\.text$/))) {
    const o = spec.quests[Number(m[1])]?.stages[Number(m[2])]?.objective;
    return o ? stepPhrase(spec, o) : "";
  }
  if ((m = path.match(/^items\[(\d+)\]\.desc$/))) {
    const it = spec.items[Number(m[1])];
    const eff = it ? itemEffect(spec, it.id) : "";
    return eff ? `${eff.charAt(0).toUpperCase()}${eff.slice(1)}.` : "";
  }
  if ((m = path.match(/^regions\[(\d+)\]\.intro$/))) return spec.regions[Number(m[1])]?.name ?? "";
  if ((m = path.match(/^dialogues\[(\d+)\]\.nodes\[\d+\]\.text$/))) {
    const d = spec.dialogues[Number(m[1])]!;
    const step = stepsGivenBy(spec, d.id)[0];
    if (step) return stepLine(spec, step);
    const npc = spec.npcs.find((n) => n.dialogue === d.id);
    return (npc?.shop.length ? shopLine(spec, npc.id) : "") || (npc ? directionLine(spec, npc.id) : "") || "Good luck out there.";
  }
  if (/\.choices\[\d+\]\.text$/.test(path)) return "Go on.";
  // Story text (acts, endings) from the final game; small talk left empty is dropped by the plain-text pass.
  if (/^open\.story\./.test(path)) return storyTemplate(spec, path);
  if (SMALL_TALK.test(path)) return "";
  if ((m = path.match(/^objects\[(\d+)\]\.text$/))) {
    const o = spec.objects[Number(m[1])];
    return spec.regions.find((r) => r.id === o?.region)?.name ?? "";
  }
  if (/\.text$/.test(path) && /(then|rewards|do)\[\d+\]\.text$/.test(path)) return "Done.";
  return "";
}

export interface StaleResult {
  /** Names of removed things that text mentioned before the rewrite. */
  gone: string[];
  rewrites: string[];
  /** Lines that still name a removed thing (should be none). */
  left: Issue[];
}

/**
 * Make the final spec's text consistent with the final spec: rewrite every
 * line naming something `authored` had and `spec` no longer has, then enforce
 * the plain-text rules again. Mutates `spec`.
 */
export function refreshText(spec: Spec, authored: Spec, opts: { restructured?: boolean } = {}): StaleResult {
  const gone = goneNames(authored, spec);
  const rewrites: string[] = [];
  // The main quest was rebuilt (the ladder's spine): the opening and the ending describe the old one, even
  // where every name in them still exists. They are rebuilt from the final game.
  if (opts.restructured) {
    spec.text.goal = goalTemplate(spec);
    spec.text.intro = [goalTemplate(spec), firstStep(spec)].filter(Boolean);
    const win = fallback(spec, "win.text");
    if (win) spec.win.text = clip(win, limits(spec).get("win.text") ?? 240);
    rewrites.push("text.goal, text.intro, win.text: rebuilt for the simplified main quest");
  }
  if (gone.length) {
    const max = limits(spec);
    const emptyIntro: number[] = [];
    for (const i of staleNameIssues(spec, gone)) {
      const cur = getText(spec, i.path) ?? "";
      let next = dropStale(cur, gone);
      if (!next) next = fallback(spec, i.path);
      // A template that reuses authored text (an item's description) may still name a removed thing.
      if (gone.some((n) => namesPhrase(next, n))) next = dropStale(next, gone);
      const m = i.path.match(/^text\.intro\[(\d+)\]$/);
      if (!next && m) {
        emptyIntro.push(Number(m[1]));
        continue;
      }
      next = clip(next, max.get(i.path) ?? 240);
      if (next !== cur && setText(spec, i.path, next)) rewrites.push(`${i.path}: dropped ${gone.filter((n) => namesPhrase(cur, n)).join(", ")}`);
    }
    if (emptyIntro.length) {
      spec.text.intro = spec.text.intro.filter((_, k) => !emptyIntro.includes(k));
      rewrites.push(`text.intro: ${emptyIntro.length} lines about removed places dropped`);
      if (!spec.text.intro.length) spec.text.intro = [goalTemplate(spec), firstStep(spec)].filter(Boolean);
    }
  }
  rewrites.push(...dropUnkeptPromises(spec));
  rewrites.push(...enforcePlainText(spec).rewrites);
  return { gone, rewrites, left: staleNameIssues(spec, gone) };
}

/**
 * Issue #22: a mission description or act intro saying a district opens when the shipped game seals nothing
 * there (the model never gated it, or a repair rung opened the way) loses that sentence; a line left empty is
 * rebuilt from the final game (the mission's first step, the act's template). Mutates `spec`; the rewrites made.
 */
export function dropUnkeptPromises(spec: Spec): string[] {
  const out: string[] = [];
  const max = limits(spec);
  for (const u of unkeptOpenings(spec)) {
    let next = u.kept;
    if (!next) {
      const m = u.path.match(/^quests\[(\d+)\]\.desc$/);
      const o = m ? spec.quests[Number(m[1])]?.stages[0]?.objective : undefined;
      next = o ? `${stepPhrase(spec, o)}.` : fallback(spec, u.path);
    }
    next = clip(next, max.get(u.path) ?? 240);
    if (next && next !== u.text && setText(spec, u.path, next)) out.push(`${u.path}: dropped the promise that ${u.districts.join(", ")} opens (no gate seals it)`);
  }
  return out;
}

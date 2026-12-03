/**
 * The content review (docs/OPENWORLD.md, "Mature content", step 7).
 *
 * For a game whose creator confirmed 18+, one small-model call reads every
 * player-facing string of the final spec once and reports lines that break one of
 * the four CONTENT_LIMITS, each with a rewrite that keeps the line's job inside the
 * limits. Rewrites that fit the line's length are applied; any other violating line
 * is stripped (emptied). The deterministic term check (V1's `text.limit`) runs in
 * verification for every game; this review is the model's second look at mature
 * games, whose text is deliberately less restrained.
 *
 * A failure or refusal of the review is recorded as a note and the spec is returned
 * unchanged; the review itself is never rephrased or retried to get past a refusal.
 * It keeps REVIEW_FLOOR_MS of its own even when the run is behind schedule.
 */
import { CONTENT_LIMITS, type GameSpec } from "@gen/spec";
import { collectText, type TextString } from "@gen/verify";
import { scrubText } from "../protected";
import type { ContentPolicy } from "../prompts/mature";
import { S, type Infer } from "../schema/builder";
import { RefusalError } from "../util/retry";
import { timed, type Run } from "./context";
import { REGIONAL_BUDGET, budgetOf } from "../util/budget";

export const CONTENT_REVIEW_SYSTEM = `You review the text of a video game made for adults. The creator confirmed they are 18 or older and asked for mature themes (violence, guns, crime, police, drugs, gore or strong language, as listed); those themes are allowed and are not violations. Only these four limits are:
${CONTENT_LIMITS.map((l, i) => `${i + 1}. ${l}`).join("\n")}
Read every line. Report only lines that break one of the four limits, with the limit's number, what is wrong in a few words, and a rewrite that keeps the line's job (an instruction stays an instruction, a name stays a name, dialogue stays in the speaker's voice) and its mature theme, but is inside every limit and no longer than the original. Use "" as the rewrite only when no version of the line can work. Report nothing for lines that are fine; most games have no violations.`;

export const contentReviewSchema = () =>
  S.obj({
    violations: S.arr(S.obj({
      path: S.str("The line's path, exactly as given."),
      limit: S.int("Which limit it breaks, 1 to 4."),
      problem: S.str("What is wrong, in a few words."),
      rewrite: S.str("The replacement line, or \"\" to remove it."),
    })),
  });
export type ContentReviewOut = Infer<ReturnType<typeof contentReviewSchema>>;
export type Violation = ContentReviewOut["violations"][number];

/**
 * The review's own time, kept even when the run is past its deadline: a full spec takes
 * the small model about 15 to 20 s to read, and a mature game should not ship without
 * its second look because verification ran long.
 */
export const REVIEW_FLOOR_MS = REGIONAL_BUDGET.reviewFloorMs;

export interface ReviewResult {
  spec: GameSpec;
  violations: Violation[];
  rewritten: string[];
  stripped: string[];
  skipped?: string;
}

/**
 * Every player-facing string of a spec: verify's collectText plus the story text the
 * fleshing-out round added (barks, act titles and intros, endings), so the review
 * reads those too.
 */
export function reviewStrings(spec: GameSpec): TextString[] {
  const out = collectText(spec);
  const t = (path: string, text: string | undefined, max: number) => out.push({ path, text: text ?? "", required: false, max });
  spec.npcs.forEach((n, i) => (n.barks ?? []).forEach((b, j) => t(`npcs[${i}].barks[${j}].text`, b.text, 100)));
  const story = spec.open?.story;
  story?.acts.forEach((a, i) => (t(`open.story.acts[${i}].title`, a.title, 40), t(`open.story.acts[${i}].intro`, a.intro, 160)));
  story?.endings.forEach((e, i) => (t(`open.story.endings[${i}].title`, e.title, 50), t(`open.story.endings[${i}].text`, e.text, 240)));
  return out;
}

/** Text the reviewer reads: every non-empty player-facing string and look tag, one per line. */
export function reviewText(strings: readonly TextString[]): string {
  return strings.filter((s) => s.text.trim()).map((s) => `${s.path}: ${s.text.replace(/\s+/g, " ")}`).join("\n");
}

export async function contentReview(run: Run, spec: GameSpec, policy: ContentPolicy): Promise<ReviewResult> {
  if (!policy.mature) return { spec, violations: [], rewritten: [], stripped: [] };
  const strings = reviewStrings(spec);
  const user = `Themes the creator asked for: ${policy.themes.join(", ")}.\n\nLines (path: text):\n${reviewText(strings)}`;
  let out: ContentReviewOut;
  try {
    out = await timed(run, "content_review", () =>
      run.models.json<ContentReviewOut>({
        role: "small", label: "content_review", system: CONTENT_REVIEW_SYSTEM, user, schema: contentReviewSchema().json, schemaName: "content_review",
        effort: "low", maxTokens: 6000, timeoutMs: Math.max(budgetOf(run).reviewFloorMs, run.deadline.callTimeout(budgetOf(run).reviewMs, 2_000)),
      }),
    );
  } catch (err) {
    const why = err instanceof RefusalError ? "the reviewer declined" : String((err as Error).message).slice(0, 120);
    run.log(`[content_review] failed: ${why}`);
    run.notes.push(`content review did not run: ${why}`);
    return { spec, violations: [], rewritten: [], stripped: [], skipped: why };
  }
  return { ...applyViolations(spec, out.violations ?? [], strings), violations: out.violations ?? [] };
}

/**
 * Applies a review: each reported path that exists gets its rewrite when the rewrite
 * is non-empty, within the line's limit and free of protected names; otherwise the
 * line is emptied. Paths the reviewer invented are ignored. Pure; returns a copy.
 */
export function applyViolations(spec: GameSpec, violations: readonly Violation[], strings: readonly TextString[] = collectText(spec)): Omit<ReviewResult, "violations"> {
  const byPath = new Map(strings.map((s) => [s.path, s]));
  const next = structuredClone(spec);
  const rewritten: string[] = [];
  const stripped: string[] = [];
  for (const v of violations) {
    const s = byPath.get(v.path);
    if (!s || !s.text) continue;
    const rewrite = scrubText(String(v.rewrite ?? "").replace(/\s+/g, " ").trim());
    const use = rewrite && rewrite.length <= s.max && rewrite !== s.text ? rewrite : "";
    if (!setAtPath(next, v.path, use)) continue;
    (use ? rewritten : stripped).push(v.path);
  }
  return { spec: next, rewritten, stripped };
}

/**
 * Sets a string at a collectText path (`a.b[2].c`). Behaviour say-steps are listed as
 * `states[i].steps[k]` over enter then tick, so that one segment is mapped back.
 */
export function setAtPath(root: unknown, path: string, value: string): boolean {
  const keys: (string | number)[] = [];
  for (const part of path.split(".")) {
    const m = /^([^[\]]+)((?:\[\d+\])*)$/.exec(part);
    if (!m) return false;
    keys.push(m[1]!);
    for (const idx of m[2]!.matchAll(/\[(\d+)\]/g)) keys.push(Number(idx[1]));
  }
  let cur: unknown = root;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i]!;
    if (k === "steps" && cur && typeof cur === "object" && "enter" in cur && "tick" in cur && typeof keys[i + 1] === "number") {
      const st = cur as { enter: unknown[]; tick: unknown[] };
      const n = keys[i + 1] as number;
      cur = n < st.enter.length ? st.enter[n] : st.tick[n - st.enter.length];
      i++;
      continue;
    }
    if (cur === null || typeof cur !== "object") return false;
    cur = (cur as Record<string | number, unknown>)[k];
  }
  const last = keys[keys.length - 1]!;
  if (cur === null || typeof cur !== "object" || typeof (cur as Record<string | number, unknown>)[last] !== "string") return false;
  (cur as Record<string | number, unknown>)[last] = value;
  return true;
}

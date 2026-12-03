/**
 * The consistency pass (docs/FLESHOUT.md, Q2): K1's open-world consistency helpers from
 * `@gen/verify` (`consistencyFindings`, `fixFor`, `applyFix`) run in the pipeline.
 *
 * - `open.drop_tool`, `open.count_unmet` and `open.choice_unset` are fixed in code, before
 *   any model repair: a block gives a material instead of a tool, a count asks for what the
 *   world holds, a choice is set by the talking character's first dialogue choice (or the
 *   stage becomes a talk).
 * - `open.dialogue_promise` (a giver's line promising a step, place or item none of their
 *   missions has; the open-world ladder leaves these behind when it cuts or simplifies a
 *   mission) goes to the text repair with the line and the reason. The helper's own rewrite
 *   (the line without the sentences carrying the promise) is the fallback when the model
 *   does not fix it, or when there is no time to ask.
 *
 * Where it runs: the text pass adds the promises to its rewrite call (text/pass.ts); the
 * static phase of `verifyAndRepair` applies `consistencyFix` (code fixes plus the fallback
 * rewrite) and re-applies it after every rebuild; the open-world ladder's clean step applies
 * the code fixes; and after the ladder `settleConsistency` runs everything once more on the
 * game that ships, keeping a code fix only when static verification finds nothing new.
 */
import type { GameSpec, Issue, VerifyReport } from "@gen/spec";
import { applyFix, consistencyFindings, fixFor, type ConsistencyFinding } from "@gen/verify";
import type { Fix } from "./fixes";
import { blocking } from "./fixes";
import { applyTextFixes } from "../text/keys";

/** Codes fixed in code, without a model. */
export const CODE_FIXED: ReadonlySet<ConsistencyFinding["code"]> = new Set(["open.drop_tool", "open.count_unmet", "open.choice_unset"]);

type Promise_ = Extract<ConsistencyFinding, { code: "open.dialogue_promise" }>;

/** The dialogue promises of a spec (open worlds only; empty otherwise). */
export function promiseFindings(spec: GameSpec): Promise_[] {
  return consistencyFindings(spec).filter((f): f is Promise_ => f.code === "open.dialogue_promise");
}

/**
 * Applies `pick`ed findings' fixes one at a time, finding again after each (a removed drop
 * shifts the indices of the rest). A fix that changes nothing, or that is proposed again
 * after it was applied, is not tried twice, so the loop always ends.
 */
function fixAll(spec: GameSpec, pick: (f: ConsistencyFinding) => boolean): { spec: GameSpec; changes: string[] } {
  let s = spec;
  const changes: string[] = [];
  const tried = new Set<string>();
  for (let round = 0; round < 64; round++) {
    const f = consistencyFindings(s).find((x) => pick(x) && !tried.has(keyOf(s, x)));
    if (!f) break;
    tried.add(keyOf(s, f));
    const fix = fixFor(s, f);
    const next = applyFix(s, fix);
    if (JSON.stringify(next) === JSON.stringify(s)) continue;
    s = next;
    changes.push(`${f.code} at ${f.path}: ${fix.why}`);
  }
  return { spec: s, changes };
}

const keyOf = (spec: GameSpec, f: ConsistencyFinding) => `${f.code}|${f.path}|${JSON.stringify(fixFor(spec, f).value ?? null)}`;

/** The code fixes: drop_tool, count_unmet, choice_unset. */
export function codeConsistency(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open) return { spec, changes: [] };
  return fixAll(spec, (f) => CODE_FIXED.has(f.code));
}

/** The fallback for dialogue promises: each line loses the sentences that carry a promise (the helper's rewrite). */
export function promiseFallback(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open) return { spec, changes: [] };
  return fixAll(spec, (f) => f.code === "open.dialogue_promise");
}

/** Code fixes and the promise fallback, as a static-phase fix the repair stage re-applies after every rebuild. */
export const consistencyFix: Fix = {
  name: "consistency",
  apply(spec) {
    const a = codeConsistency(spec);
    const b = promiseFallback(a.spec);
    return { spec: b.spec, changes: [...a.changes, ...b.changes] };
  },
};

/** A line the text repair should rewrite, and why. */
export interface PromiseLine {
  path: string;
  text: string;
  problem: string;
}

/**
 * The text repair's view of the promises: one entry per line, with the reason in words a
 * writer can act on (what the line promises, what the giver's missions really ask).
 */
export function promiseLines(spec: GameSpec): PromiseLine[] {
  const byPath = new Map<string, PromiseLine>();
  for (const f of promiseFindings(spec)) {
    const npc = spec.npcs.find((n) => n.id === f.npc)?.name ?? f.npc;
    const what = f.kind === "step" ? `a "${f.word}" step` : f.kind === "place" ? `a trip to ${f.word}` : `the item ${f.word}`;
    const asks = f.quests.map((id) => spec.quests.find((q) => q.id === id)).filter((q): q is GameSpec["quests"][number] => !!q)
      .map((q) => `"${q.title}": ${q.stages.map((s) => s.text).join("; ")}`).join(" | ");
    const problem = `${npc} promises ${what}, but none of their missions has it, so the player would look for something that never comes. Their missions ask only: ${asks || "nothing"}. Rewrite the line so it asks only for what these missions do, in ${npc}'s voice.`;
    const cur = byPath.get(f.path);
    if (cur) cur.problem = `${cur.problem} Also: ${problem}`;
    else byPath.set(f.path, { path: f.path, text: f.text, problem });
  }
  return [...byPath.values()];
}

/** Marks report issues of the given codes as fixed (the pass changed the spec they were about). */
export function markFixed(report: VerifyReport, codes: ReadonlySet<string>): void {
  for (const i of report.issues) if (codes.has(i.code) && !i.fixed) i.fixed = true;
}

/** Blocking codes a spec has now that it did not have before (by code and path): what a late fix broke. */
export function newBlocking(before: VerifyReport, after: VerifyReport): Issue[] {
  const had = new Set(blocking(before).map((i) => `${i.code}|${i.path}`));
  return blocking(after).filter((i) => !i.code.startsWith("playtest.") && !had.has(`${i.code}|${i.path}`));
}

export interface SettleDeps {
  /** Static verification of a changed spec (the repair stage's `verifyStatic`). */
  verifyStatic(spec: GameSpec): Promise<{ spec: GameSpec; report: VerifyReport }>;
  /** The text repair call: rewrites keyed by stable key (text/pass.ts `textRepair`); absent or failing means the fallback. */
  rewrite?(spec: GameSpec, lines: PromiseLine[]): Promise<Record<string, string>>;
  /** Whether there is time for the rewrite call. */
  canRewrite?(): boolean;
  log?(line: string): void;
}

/**
 * The pass on the game that ships, after the open-world ladder. Code fixes are kept only when
 * static verification of the result finds no blocking error the played game did not have
 * (the ladder proved that game; a late fix must not break it). Dialogue promises go to the
 * text repair when there is time, and whatever is left gets the helper's rewrite. Only
 * dialogue text changes on that path, so the playtests still stand.
 */
export async function settleConsistency(v: { spec: GameSpec; report: VerifyReport }, deps: SettleDeps): Promise<{ spec: GameSpec; report: VerifyReport; changes: string[] }> {
  if (!v.spec.open) return { ...v, changes: [] };
  let spec = v.spec;
  const report: VerifyReport = { ...v.report, issues: v.report.issues.map((i) => ({ ...i })) };
  const changes: string[] = [];
  const code = codeConsistency(spec);
  if (code.changes.length) {
    const st = await deps.verifyStatic(code.spec);
    const broke = newBlocking(v.report, st.report);
    if (!broke.length) {
      spec = st.spec;
      changes.push(...code.changes);
      const still = new Set(st.report.issues.filter((i) => CODE_FIXED.has(i.code as ConsistencyFinding["code"])).map((i) => `${i.code}|${i.path}`));
      for (const i of report.issues) if (CODE_FIXED.has(i.code as ConsistencyFinding["code"]) && !still.has(`${i.code}|${i.path}`)) i.fixed = true;
    } else deps.log?.(`[consistency] code fixes after the ladder kept out: they would add ${broke.map((i) => i.code).join(", ")}`);
  }
  const lines = promiseLines(spec);
  if (lines.length) {
    let next = structuredClone(spec);
    if (deps.rewrite && (deps.canRewrite?.() ?? true)) {
      try {
        const fixes = await deps.rewrite(next, lines);
        const n = applyTextFixes(next, fixes);
        const left = new Set(promiseLines(next).map((l) => l.path));
        const fixedByModel = lines.filter((l) => !left.has(l.path)).length;
        if (n) changes.push(`dialogue promises: ${fixedByModel} of ${lines.length} lines rewritten by the text repair`);
      } catch (err) {
        deps.log?.(`[consistency] text repair failed: ${String((err as Error).message).slice(0, 160)}`);
        next = structuredClone(spec);
      }
    }
    const fb = promiseFallback(next);
    if (fb.changes.length) changes.push(...fb.changes.map((c) => `fallback: ${c}`));
    spec = fb.spec;
    if (!promiseFindings(spec).length) markFixed(report, new Set(["open.dialogue_promise"]));
  }
  return { spec, report, changes };
}

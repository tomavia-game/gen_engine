/**
 * The full proof of a behaviour element: structural validation (@gen/design),
 * the game's own static checks on the behaviour's text, then the sim proof
 * (@gen/verify) on every view and archetype the element claims. Used by the
 * generator (scripts/elements.ts) to decide what to keep, and by the
 * committed-library test to show that what was kept still passes.
 */
import { MINION_REF, validateBehaviorElement, type BehaviorElement } from "@gen/design";
import { staticCheck } from "@gen/verify";
import { PROOF_MINION, proofSpec, proveBehavior, type ProofReport } from "@gen/verify/elements/prove";
import type { Behavior, EnemyArchetype, View } from "@gen/spec";

export interface ElementProof {
  /** Structural problems (validation and static text checks); the sim is not run when there are any. */
  structural: string[];
  /** Sim proofs by "view/archetype". */
  runs: Record<string, ProofReport>;
  /** Views and archetypes that passed: a view is kept when an archetype passes in it, an archetype when it passes in every kept view. */
  views: View[];
  archetypes: EnemyArchetype[];
  pass: boolean;
}

/** The behaviour with its minion placeholder filled with the proof arena's minion. */
export function forProof(b: Behavior): Behavior {
  return {
    id: b.id,
    states: b.states.map((s) => ({
      ...s,
      enter: s.enter.map((x) => (x.ref === MINION_REF ? { ...x, ref: PROOF_MINION } : x)),
      tick: s.tick.map((x) => (x.ref === MINION_REF ? { ...x, ref: PROOF_MINION } : x)),
    })),
  };
}

const readsLight = (b: Behavior) => b.states.some((s) => s.transitions.some((t) => t.when === "in_light" || t.when === "in_dark"));

/** Static checks of the game (text, references) that point at the behaviour. */
function staticIssues(el: BehaviorElement): string[] {
  const view = el.views[0] ?? "side";
  const { spec } = proofSpec({ behavior: forProof(el.behavior), archetype: el.archetypes[0] ?? "walker", view });
  return staticCheck(spec).issues
    .filter((i) => i.path.startsWith("behaviors") && (i.severity === "error" || i.code.startsWith("text.")))
    .map((i) => `${el.id}: ${i.code} at ${i.path}: ${i.message}`);
}

export function proveElement(el: BehaviorElement, opts: { seeds?: number[] } = {}): ElementProof {
  const structural = validateBehaviorElement(el);
  if (!structural.length) structural.push(...staticIssues(el));
  const runs: Record<string, ProofReport> = {};
  if (structural.length) return { structural, runs, views: [], archetypes: [], pass: false };
  const behavior = forProof(el.behavior);
  const dark = readsLight(el.behavior);
  for (const view of el.views) {
    for (const archetype of el.archetypes) runs[`${view}/${archetype}`] = proveBehavior({ behavior, archetype, view, dark, seeds: opts.seeds });
  }
  const passing = (vs: View[]) => el.archetypes.filter((a) => vs.length > 0 && vs.every((v) => runs[`${v}/${a}`]!.pass));
  let views = el.views.filter((v) => el.archetypes.some((a) => runs[`${v}/${a}`]!.pass));
  // No archetype passes in both views: keep the view where most do.
  if (views.length > 1 && !passing(views).length) views = [[...views].sort((x, y) => passing([y]).length - passing([x]).length)[0]!];
  const archetypes = passing(views);
  return { structural, runs, views, archetypes, pass: views.length > 0 && archetypes.length > 0 };
}

/**
 * When the progression solver and the sim disagree, the sim decides (round B's detective hotel,
 * 2026-12-14: the solver called a game unwinnable that both playtests won).
 *
 * The solver's claims `win.unreachable` and `quest.stage_unreachable` say no order of play gets
 * there; a whole playthrough that won on every seed played, and in which the named quest was
 * completed, shows one does. `progress.softlock` is different: it says SOME order of play loses
 * the game, and a guide-following bot may simply never walk that order, so a won run proves
 * nothing. That claim is outranked only when the solver's own path, played in the sim
 * (solver-replay.ts), leaves the named stage completable; a path that cannot be played leaves it.
 *
 * An outranked claim leaves the errors and becomes the warning `verify.solver_disagrees`, with the
 * solver's chain and the run's seed and time, so the build record shows what to fix in the solver.
 *
 * What the report cannot tell: PlaytestResult names the quests a run completed, not which stages
 * were completed by their own objective rather than by an action. "The named quest was completed
 * in a won run" stands in for "the named stage was completed by its objective".
 */
import type { BuiltWorld, GameSpec, Issue, VerifyReport } from "@gen/spec";
import { replaySoftlock, type SoftlockReplay } from "./dynamic/solver-replay";

export const SOLVER_CLAIMS: ReadonlySet<string> = new Set(["progress.softlock", "win.unreachable", "quest.stage_unreachable"]);

/**
 * The quest (and stage, 0-based) a claim is about, or null when it cannot be identified; a claim
 * with no target is never outranked. quest.stage_unreachable carries its quest in its path
 * (`quests[i]` for a quest that never starts or never progresses, `quests[i].stages[k]...` for a
 * stage); win.unreachable and progress.softlock name the stage in the explainer's text ("stage 4
 * of find_pearls") or the win quest ("(quest x)"). Nothing falls back to the win quest.
 */
export function claimTarget(spec: GameSpec, i: Issue): { quest: string; stage?: number } | null {
  const known = (id: string | undefined) => !!id && spec.quests.some((q) => q.id === id);
  if (i.code === "quest.stage_unreachable") {
    const p = /^quests\[(\d+)\](?:\.stages\[(\d+)\])?/.exec(i.path);
    const q = p ? spec.quests[Number(p[1])] : undefined;
    if (!q) return null;
    return p![2] !== undefined ? { quest: q.id, stage: Number(p![2]) } : { quest: q.id };
  }
  const m = /stage (\d+) of (\w+)/.exec(i.message);
  if (m && known(m[2])) return { quest: m[2]!, stage: Number(m[1]) - 1 };
  const w = /\(quest (\w+)\)/.exec(i.message);
  if (w && known(w[1])) return { quest: w[1]! };
  return null;
}

export type Replay = (spec: GameSpec, world: BuiltWorld, seed: number, target?: { quest: string; stage: number }) => SoftlockReplay;

/** Turn solver claims the sim's play disproves into warnings (mutates the report). */
export function outrankSolver(spec: GameSpec, report: VerifyReport, worldOf: (seed: number) => BuiltWorld, replay: Replay = replaySoftlock): void {
  // Whole playthroughs only: not a replay from the boss, not a human-profile run.
  const whole = report.playtests.filter((p) => !p.from && !p.profile);
  if (!whole.length || whole.some((p) => p.outcome !== "won")) return;
  const run = whole[0]!;
  const keep: Issue[] = [];
  const notes: Issue[] = [];
  for (const i of report.issues) {
    if (!SOLVER_CLAIMS.has(i.code) || i.severity !== "error" || i.fixed) { keep.push(i); continue; }
    const t = claimTarget(spec, i);
    // Downgraded only when every winning run completed the quest the claim is about.
    if (!t || !whole.every((p) => p.questsDone.includes(t.quest))) { keep.push(i); continue; }
    let played = "";
    if (i.code === "progress.softlock") {
      const r = replay(spec, worldOf(run.seed), run.seed, t.stage !== undefined ? { quest: t.quest, stage: t.stage } : undefined);
      if (!r.driven || !r.completed) { keep.push(i); continue; }
      played = ` The solver's path (${r.steps.join(" → ")}) played in the sim (seed ${run.seed}, ${r.seconds.toFixed(0)} s): ${r.note}.`;
    }
    notes.push({
      code: "verify.solver_disagrees", severity: "warn", path: i.path,
      message: `The ${run.skill}-skill bot won every whole run (seed ${run.seed}, ${run.seconds.toFixed(0)} s${whole.length > 1 ? `, ${whole.length} runs` : ""}) of a game the progression solver calls unwinnable; the sim outranks the solver here (${i.code}: ${i.message}).${played}`,
      hint: "The solver models an event differently from the sim. Fix the solver; the game ships.",
    });
  }
  if (!notes.length) return;
  report.issues = [...keep, ...notes];
}

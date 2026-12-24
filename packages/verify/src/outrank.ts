import type { BuiltWorld, GameSpec, Issue, VerifyReport } from "@gen/spec";
import { replaySoftlock, type SoftlockReplay } from "./dynamic/solver-replay";

export const SOLVER_CLAIMS: ReadonlySet<string> = new Set(["progress.softlock", "win.unreachable", "quest.stage_unreachable"]);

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

export function outrankSolver(spec: GameSpec, report: VerifyReport, worldOf: (seed: number) => BuiltWorld, replay: Replay = replaySoftlock): void {
  const whole = report.playtests.filter((p) => !p.from && !p.profile);
  if (!whole.length || whole.some((p) => p.outcome !== "won")) return;
  const run = whole[0]!;
  const keep: Issue[] = [];
  const notes: Issue[] = [];
  for (const i of report.issues) {
    if (!SOLVER_CLAIMS.has(i.code) || i.severity !== "error" || i.fixed) { keep.push(i); continue; }
    const t = claimTarget(spec, i);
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

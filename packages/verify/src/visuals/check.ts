/**
 * `visual.state_uncovered`: a state the game's mechanics can reach that nothing would draw.
 *
 * Statically there is no art to look at, so a state counts as covered when its row in `VISUAL_STATES` has a
 * runtime stand-in (every row has one today, so this static part guards the table and the reach walk against
 * drifting apart). The pipeline's visual plan sees the resolved art: it drops the issue for a state the bundle's
 * art covers, and raises it on the real table for a state whose stand-in is drawn from the thing's own sprite
 * (`char`, `tint`, `frame`) when that sprite is unresolved (packages/pipeline/src/visuals/plan.ts).
 */
import { VISUAL_STATES, type GameSpec, type Issue, type VisualStateDef } from "@gen/spec";
import { CODES } from "../codes";
import type { Ctx } from "../context";
import { reachableStates, type VisualNeed } from "./reach";

/** Path of the issue for one need; the pipeline matches issues to needs by it. */
export const visualIssuePath = (n: Pick<VisualNeed, "state" | "subject">) => `visuals.${n.state}.${n.subject}`;

/** The issues for a spec, against a table (a test passes a row without a stand-in). */
export function visualStateIssues(spec: GameSpec, table: readonly VisualStateDef[] = VISUAL_STATES): Issue[] {
  const rows = new Map(table.map((r) => [r.id, r]));
  const out: Issue[] = [];
  for (const n of reachableStates(spec)) {
    const row = rows.get(n.state);
    if (row?.standIn) continue;
    out.push({
      code: "visual.state_uncovered", severity: CODES["visual.state_uncovered"].severity, path: visualIssuePath(n),
      message: `Nothing draws the state ${n.state} of ${n.subject === "*" ? "this game" : n.subject} (${n.why}): ${row ? "its row has no stand-in" : "it has no row in VISUAL_STATES"} and no art covers it.`,
      hint: "Give the state a runtime stand-in in VISUAL_STATES (packages/spec/src/visuals.ts) and the renderers, or library art for one of its slots.",
    });
  }
  return out;
}

export function checkVisualStates(ctx: Ctx): void {
  ctx.issues.push(...visualStateIssues(ctx.spec));
}

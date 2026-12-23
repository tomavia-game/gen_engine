import { VISUAL_STATES, type GameSpec, type Issue, type VisualStateDef } from "@gen/spec";
import { CODES } from "../codes";
import type { Ctx } from "../context";
import { reachableStates, type VisualNeed } from "./reach";

export const visualIssuePath = (n: Pick<VisualNeed, "state" | "subject">) => `visuals.${n.state}.${n.subject}`;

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

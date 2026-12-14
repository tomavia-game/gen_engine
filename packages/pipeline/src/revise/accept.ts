/**
 * Never ship a worse game: the rule that decides whether a revised, verified game may
 * replace the current version (docs/feedback/streams/e-revise.md).
 */
import type { GameSpec, RevisionArea, VerifyReport } from "@gen/spec";
import type { RepairResult } from "../stages/repair";

export interface AcceptInput {
  /** The game as it is now. */
  before: GameSpec;
  /** The revised game as the rewrite wrote it, compiled, before verification and repair. */
  written: GameSpec;
  /** The revised game after verification and repair: what would ship. */
  after: GameSpec;
  report: VerifyReport;
  ladder: RepairResult["ladder"];
  areas: RevisionArea[];
}

export type Acceptance = { ok: true } | { ok: false; reason: string; suggestions: string[] };

export function acceptRevision(input: AcceptInput): Acceptance {
  // Placeholder until the real rule lands (stream E, W2).
  if (input.report.ok) return { ok: true };
  return { ok: false, reason: "We couldn't make that change and keep the game playable, so your game is unchanged.", suggestions: ["Ask for a smaller change."] };
}

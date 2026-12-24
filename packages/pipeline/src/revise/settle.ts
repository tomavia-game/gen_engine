/**
 * Stream K's compile-settled conditions of a stored open world, on the section path of a revision
 * (stages/repair.ts STORED_SETTLES: an ending whose choice is never offered, a companion who joins early, an enemy
 * kind two factions list, a story key found early, a job stage that names no job).
 *
 * Compile settles these in every build, so a stored game that has one cannot be its own unedited rebuild: the keep
 * (keep.ts) would put the faulty stored value back and the game would again carry the static error, which the repair
 * ladder then settles in the edited game and the confinement guard reads as the edit straying. The order, therefore:
 *
 *   1. settle: each settle whose code is in the stored game's OWN static report, in list order (nothing else);
 *   2. the settled game is the baseline of everything after it: the rebuild gate and its keeps, the sections the
 *      edit rewrites, pinned text, the never-worse check, the stray-text restore, the change list's diff and the
 *      confinement guard. Comparing with the settled game is comparing with the stored game with exactly the paths
 *      a settle wrote (`paths`, diffById(stored, settled)) exempted, and stricter: a settle's path the edit then
 *      moved again outside the request's areas still counts;
 *   3. each settle that changed the game is named in the change list with its own line.
 *
 * When the settled, edited game is not proved cleanly (verification throws, or the ladder had to repair it), the
 * revision does not publish and answers with the uncounted engine-repair outcome (run.ts ENGINE_REPAIR, preexisting):
 * the section path's verification has no `known` option, so the unsettled stored game cannot be the fallback there.
 */
import { REVISION_NEVER_CUT, type GameSpec } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import { repairLines } from "../rebalance";
import { settleStoredRegional, STORED_SETTLES } from "../stages/repair";
import { diffById } from "./confine";

export interface StoredSettle {
  /** The stored game with its own conditions settled; the stored game itself (same object) when nothing changed. */
  spec: GameSpec;
  /** The codes settled, in the order applied. */
  codes: string[];
  /** The creator's line of each settle that changed the game. */
  lines: string[];
  /** The paths the settles wrote (diffById of the stored and the settled game). */
  paths: string[];
}

export const ENDING_MENDED = "We also repaired the end of your game, which you did not ask for: it had a choice that was never offered or did not end the game.";

export const noSettle = (stored: GameSpec): StoredSettle => ({ spec: stored, codes: [], lines: [], paths: [] });

export async function settleStored(stored: GameSpec): Promise<StoredSettle> {
  const none = noSettle(stored);
  const { report } = await runVerify(stored, { staticOnly: true });
  if (!stored.open) {
    const r = settleStoredRegional(stored, report);
    if (!r.codes.length) return none;
    const lines = [ENDING_MENDED, ...repairLines(stored, r.spec, { issues: [] })].slice(0, REVISION_NEVER_CUT.settles);
    return { spec: r.spec, codes: r.codes, lines, paths: diffById(stored, r.spec).map((d) => d.path) };
  }
  const had = new Set(blocking(report).map((i) => i.code));
  let cur = stored;
  const codes: string[] = [];
  const lines: string[] = [];
  for (const s of STORED_SETTLES) {
    if (!had.has(s.code)) continue;
    const r = s.fix.apply(cur);
    if (!r.changes.length) continue;
    cur = r.spec;
    codes.push(s.code);
    lines.push(s.line);
  }
  return cur === stored ? none : { spec: cur, codes, lines, paths: diffById(stored, cur).map((d) => d.path) };
}

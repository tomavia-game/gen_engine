import { REVISION_NEVER_CUT, type GameSpec } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import { repairLines } from "../rebalance";
import { settleStoredRegional, STORED_SETTLES } from "../stages/repair";
import { diffById } from "./confine";

export interface StoredSettle {
  spec: GameSpec;
  codes: string[];
  lines: string[];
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

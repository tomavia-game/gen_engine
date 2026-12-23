import type { GameSpec } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import { STORED_SETTLES } from "../stages/repair";
import { diffById } from "./confine";

export interface StoredSettle {
  spec: GameSpec;
  codes: string[];
  lines: string[];
  paths: string[];
}

export async function settleStored(stored: GameSpec): Promise<StoredSettle> {
  const none: StoredSettle = { spec: stored, codes: [], lines: [], paths: [] };
  if (!stored.open) return none;
  const had = new Set(blocking((await runVerify(stored, { staticOnly: true })).report).map((i) => i.code));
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

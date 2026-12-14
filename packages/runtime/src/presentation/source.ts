/**
 * Reads the presentation-relevant parts of the sim contract straight from the text of
 * `packages/spec/src/sim.ts`: the `SimEvent` kinds with their discriminator values, the
 * `Flag` keys and the `Anim` values. A type-level check does not fail under vitest, so the
 * coverage test works on the source (design decision 6 in docs/feedback/streams/b-visuals.md).
 *
 * Pure: takes text, returns data. The test feeds it the real file and doctored copies.
 */

/** Fields whose string-literal union splits an event kind into one row per value. */
export const DISCRIMINATORS = ["state", "fx", "phase", "result", "stage"] as const;

export interface EventShape {
  kind: string;
  /** Discriminator field to its literal values, for the fields in `DISCRIMINATORS` that are literal unions. */
  discs: Record<string, string[]>;
  /** Has both `x` and `y`: something happens at a place a player would look at. */
  world: boolean;
}

export interface SimContract {
  events: EventShape[];
  flags: string[];
  anims: string[];
}

function block(text: string, start: RegExp, end: RegExp): string {
  const m = start.exec(text);
  if (!m) throw new Error(`sim.ts: ${start} not found`);
  const from = m.index + m[0].length;
  const rest = text.slice(from);
  const e = end.exec(rest);
  return e ? rest.slice(0, e.index + e[0].length) : rest;
}

const literals = (s: string): string[] => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);

/** Parse the contract. Comments are stripped so documented examples do not count as kinds. */
export function parseSimContract(text: string): SimContract {
  const plain = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  // The union runs from its declaration to the member that closes it with "};".
  const union = block(plain, /export type SimEvent\s*=/, /\}\s*;/);
  const events: EventShape[] = [];
  for (const m of union.matchAll(/\{\s*t:\s*"([^"]+)"\s*;?([^{}]*)\}/g)) {
    const kind = m[1]!;
    const body = m[2] ?? "";
    const discs: Record<string, string[]> = {};
    for (const d of DISCRIMINATORS) {
      const f = new RegExp(`(?:^|[;\\s])${d}\\??:\\s*((?:"[^"]+"\\s*\\|?\\s*)+)`).exec(body);
      if (f) discs[d] = literals(f[1]!);
    }
    const world = /(?:^|[;\s])x\??:\s*number/.test(body) && /(?:^|[;\s])y\??:\s*number/.test(body);
    events.push({ kind, discs, world });
  }
  const flagBody = block(plain, /export const Flag\s*=\s*\{/, /\}\s*as const/);
  const flags = [...flagBody.matchAll(/(\w+)\s*:\s*1\s*<</g)].map((m) => m[1]!);
  const anims = literals(block(plain, /export type Anim\s*=/, /;/));
  return { events, flags, anims };
}

/** The row ids a contract demands. Discriminated kinds need one row per value instead of one for the kind. */
export function requiredRowIds(c: SimContract): { events: string[]; flags: string[]; anims: string[] } {
  const events: string[] = [];
  for (const e of c.events) {
    const fields = Object.keys(e.discs);
    if (!fields.length) events.push(`event:${e.kind}`);
    for (const f of fields) for (const v of e.discs[f]!) events.push(`event:${e.kind}:${v}`);
  }
  return { events, flags: c.flags.map((f) => `flag:${f}`), anims: c.anims.map((a) => `anim:${a}`) };
}

export interface ContractCheck {
  /** Demanded by the contract and not in the table. */
  missing: string[];
  /** In the table, not planned, and no longer (or not yet) in the contract. */
  stale: string[];
  /** Planned rows whose kind or flag has not landed yet: skipped, listed for the report. */
  waiting: string[];
}

/**
 * Compare a table's row ids with a contract. `anim:<value>` is met by any row whose id starts
 * with it (`anim:dead@vehicle`). Rows outside the event, flag and anim families (`visual:*`)
 * are not checked here.
 */
export function checkContract(c: SimContract, rows: readonly { id: string; planned?: string }[]): ContractCheck {
  const req = requiredRowIds(c);
  const have = new Set(rows.map((r) => r.id));
  const missing: string[] = [];
  for (const id of [...req.events, ...req.flags]) if (!have.has(id)) missing.push(id);
  for (const id of req.anims) if (![...have].some((h) => h === id || h.startsWith(`${id}@`))) missing.push(id);
  const known = new Set([...req.events, ...req.flags]);
  const animVals = new Set(c.anims);
  const stale: string[] = [];
  const waiting: string[] = [];
  for (const r of rows) {
    let present: boolean;
    if (r.id.startsWith("event:") || r.id.startsWith("flag:")) present = known.has(r.id);
    else if (r.id.startsWith("anim:")) present = animVals.has(r.id.slice(5).split("@")[0]!);
    else continue;
    if (present) continue;
    (r.planned ? waiting : stale).push(r.id);
  }
  return { missing, stale, waiting };
}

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

const strip = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

/**
 * A union member may be written as `({ t: "destruct" } & import("./destruction").DestructEvent)`:
 * the payload lives in another file of the spec. This writes such members out in place
 * (`{ t: "destruct"; ...the interface's fields }`), with the named literal unions and
 * `(typeof LIST)[number]` types of that file replaced by their literals, so the parser below
 * sees the discriminator values. `read` returns the text of a spec source file by its
 * relative module name ("./destruction"). A member it cannot resolve throws: a silent miss
 * would let a new event through without rows.
 */
export function inlineImported(text: string, read: (module: string) => string): string {
  return text.replace(/\(\s*\{\s*t:\s*"([^"]+)"\s*;?\s*\}\s*&\s*import\("([^"]+)"\)\.(\w+)\s*\)/g, (_all, kind: string, mod: string, name: string) => {
    const src = strip(read(mod));
    const body = new RegExp(`export interface ${name}\\s*\\{([^{}]*)\\}`).exec(src)?.[1];
    if (body === undefined) throw new Error(`sim.ts: cannot read interface ${name} from ${mod} for event "${kind}"`);
    const lists = new Map<string, string>();
    for (const m of src.matchAll(/export const (\w+)\s*=\s*\[([^\]]*)\]\s*as const/g)) lists.set(m[1]!, literals(m[2]!).map((v) => `"${v}"`).join(" | "));
    const aliases = new Map<string, string>();
    for (const m of src.matchAll(/export type (\w+)\s*=\s*([^;]+);/g)) {
      const rhs = m[2]!.trim();
      const viaList = /^\(typeof (\w+)\)\[number\]$/.exec(rhs);
      if (viaList && lists.has(viaList[1]!)) aliases.set(m[1]!, lists.get(viaList[1]!)!);
      else if (/^(?:"[^"]+"\s*\|?\s*)+$/.test(rhs)) aliases.set(m[1]!, rhs);
    }
    let out = body;
    for (const [alias, lits] of aliases) out = out.replace(new RegExp(`\\b${alias}\\b`, "g"), lits);
    return `{ t: "${kind}"; ${out.trim()} }`;
  });
}

/** Parse the contract. Comments are stripped so documented examples do not count as kinds. */
export function parseSimContract(text: string): SimContract {
  const plain = strip(text);
  if (/&\s*import\(/.test(block(plain, /export type SimEvent\s*=/, /\}\s*;/))) throw new Error("sim.ts: a SimEvent member is an imported type; run inlineImported() on the text first");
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

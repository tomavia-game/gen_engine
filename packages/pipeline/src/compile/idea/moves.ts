import { ENDING_TALLY, shapeFlags, type Cond, type GameSpec } from "@gen/spec";
import { flagUses } from "@gen/verify";
import { forEachActionList } from "@gen/verify/view";

export type Counted = Pick<GameSpec, "shape" | "npcs" | "regions" | "quests"> & Pick<Partial<GameSpec>, "signature" | "scars">;

export interface Deciders {
  flags: ReadonlySet<string>;
  power: boolean;
  scars: ReadonlySet<string>;
  memory: ReadonlySet<string>;
  settled: boolean;
}

function chosenScars(spec: GameSpec): Set<string> {
  const known = new Set((spec.scars ?? []).map((s) => s.id));
  const always = new Set(spec.quests.flatMap((q, i) => (q.main && q.auto ? q.stages.map((_, k) => `quests[${i}].stages[${k}].then`) : [])));
  const out = new Set<string>();
  forEachActionList(spec, (list, path) => {
    if (!always.has(path)) for (const a of list as { do: string; ref: string }[]) if (a.do === "scar" && known.has(a.ref)) out.add(a.ref);
  });
  return out;
}

export function decidersOf(spec: GameSpec, settled = true): Deciders {
  return {
    flags: new Set([...flagUses(spec).sets.map((s) => s.flag), ...shapeFlags(spec)]), power: !!spec.signature, scars: settled ? chosenScars(spec) : new Set((spec.scars ?? []).map((s) => s.id)),
    memory: new Set(spec.npcs.filter((n) => n.memory).map((n) => n.id)), settled,
  };
}

export function tallyMoves(tally: string, w: Counted, d: Deciders): boolean {
  const kind = w.shape?.kind;
  const flagged = () => [...d.flags].some((f) => f.startsWith(`${tally}_`));
  switch (tally) {
    case "clues":
    case "right": return kind === "case";
    case "built": return kind === "hold";
    case "alarms": return kind === "heist";
    case "powers": return d.power;
    case "saved":
    case "lost": return kind === "clock" || flagged();
    case "helped": return d.memory.size > 0 || flagged() || w.quests.some((q) => !q.main);
    case "harmed": return d.memory.size > 0 || flagged();
    case "secrets": return w.regions.some((r) => r.beats.some((b) => b.beat === "secret"));
    default: return Object.hasOwn(ENDING_TALLY, tally);
  }
}

export function decides(c: Cond, w: Counted, d: Deciders): boolean {
  if (c.test === "scarred") return d.scars.has(c.ref);
  if (c.test === "regard") return d.memory.has(c.ref);
  if (c.test === "flag") return !d.settled || d.flags.has(c.ref);
  return c.test === "tally" ? tallyMoves(c.ref, w, d) : true;
}

export function nearFlags(conds: readonly Cond[], d: Deciders): void {
  if (!d.settled) return;
  for (const c of conds) {
    if (c.test !== "flag" || d.flags.has(c.ref)) continue;
    const near = [...d.flags].find((f) => f.includes(c.ref) || c.ref.includes(f));
    if (near) c.ref = near;
  }
}

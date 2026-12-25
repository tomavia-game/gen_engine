import { artFamilyOf, type GameFingerprint, type GameSpec } from "@gen/spec";

export type Fingerprint = GameFingerprint;

const SPOKEN = new Set(["toast", "banner", "shake", "sound", "dialogue", "checkpoint"]);

function actionsOf(spec: GameSpec): string[] {
  const out: string[] = [];
  const add = (xs: readonly { do: string }[] | undefined) => xs?.forEach((a) => out.push(a.do));
  spec.rules.forEach((r) => add(r.do));
  spec.quests.forEach((q) => (add(q.rewards), q.stages.forEach((s) => (add(s.then), add(s.begin)))));
  spec.dialogues.forEach((d) => d.nodes.forEach((n) => (add(n.do), n.choices.forEach((c) => add(c.do)))));
  return out;
}

function graphOf(spec: GameSpec): string {
  const near = new Map(spec.regions.map((r) => [r.id, new Set<string>()]));
  for (const r of spec.regions) for (const c of r.connections) if (near.has(c.to)) (near.get(r.id)!.add(c.to), near.get(c.to)!.add(r.id));
  const degrees = [...near.values()].map((s) => s.size).sort((a, b) => b - a);
  const edges = degrees.reduce((n, d) => n + d, 0) / 2;
  const n = degrees.length;
  if (n <= 1) return "single";
  if (edges >= n) return "loop";
  if (degrees[0]! <= 2) return "line";
  return degrees[0]! >= n - 1 ? "hub" : "branch";
}

function mainVerbs(spec: GameSpec): string[] {
  const missions = spec.open ? spec.quests.filter((q) => q.mission?.kind === "story" || q.main) : [];
  const main = missions.length ? missions : spec.quests.filter((q) => q.id === spec.win.ref || q.main).slice(0, 1);
  return main.flatMap((q) => q.stages.map((s) => s.objective.type as string));
}

export function fingerprint(spec: GameSpec): Fingerprint {
  const s = spec.signature;
  const verbs = mainVerbs(spec);
  const shape = spec.shape?.kind ?? "journey";
  const actions = actionsOf(spec);
  const d = spec.meta.hud?.design;
  const last = verbs[verbs.length - 1] ?? spec.win.kind;
  return {
    v: 1,
    view: spec.meta.view,
    open: !!spec.open,
    signature: s ? [s.power, s.substance, s.use].filter(Boolean).join(":") : "",
    terms: s ? [s.limit, s.price, ...(s.second ? [`second:${s.second.power}`] : []), ...s.twists.map((t) => t.twist)] : [],
    shape,
    verbs,
    opening: verbs[0] ?? "",
    ending: s ? `${s.finale}:${last}` : last,
    endings: spec.endings?.length ?? 1,
    bosses: spec.bosses.map((b) => [...new Set(b.phases.flatMap((p) => [`move:${p.movement}`, ...p.attacks.map((a) => a.pattern as string)]))].sort()),
    layouts: spec.regions.map((r) => r.layout as string).sort(),
    graph: graphOf(spec),
    lasting: [...new Set([...actions.filter((a) => !SPOKEN.has(a)), ...(spec.scars ?? []).map((x) => `scar:${x.kind}`), ...(spec.npcs.some((n) => n.memory) ? ["memory"] : [])])].sort(),
    spoken: actions.length ? Math.round((actions.filter((a) => SPOKEN.has(a)).length / actions.length) * 100) / 100 : 1,
    art: artFamilyOf(spec),
    hud: d ? [d.motif, d.gauge, d.place, d.face].join(":") : (spec.meta.hud?.kit ?? "auto"),
  };
}

export const SAMENESS_WEIGHTS = {
  signature: 4,
  terms: 1,
  shape: 3,
  verbs: 3,
  opening: 1,
  ending: 2,
  bosses: 2,
  layouts: 1,
  graph: 1,
  lasting: 1,
  art: 2,
  hud: 1,
} as const;
export type SamenessPart = keyof typeof SAMENESS_WEIGHTS;

const eq = (a: string, b: string) => (a === b ? 1 : 0);

function overlap(a: readonly string[], b: readonly string[]): number {
  const left = [...b];
  let hit = 0;
  for (const x of a) {
    const i = left.indexOf(x);
    if (i >= 0) (left.splice(i, 1), hit++);
  }
  const all = a.length + b.length - hit;
  return all ? hit / all : 1;
}

function inOrder(a: readonly string[], b: readonly string[]): number {
  if (!a.length && !b.length) return 1;
  let row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    const next = [0];
    for (let j = 1; j <= b.length; j++) next[j] = x === b[j - 1] ? row[j - 1]! + 1 : Math.max(row[j]!, next[j - 1]!);
    row = next;
  }
  return row[b.length]! / Math.max(a.length, b.length);
}

const family = (hud: string) => hud.split(":");

export function samenessParts(a: Fingerprint, b: Fingerprint): Partial<Record<SamenessPart, number>> {
  const [pa, pb] = [a.signature.split(":"), b.signature.split(":")];
  const pairs = a.bosses.flatMap((x) => b.bosses.map((y) => overlap(x, y)));
  const bosses = a.bosses.length || b.bosses.length ? (pairs.length ? Math.max(...pairs) : 0) : undefined;
  return {
    signature: a.signature === b.signature ? 1 : pa[0] && pa[0] === pb[0] ? (pa[0] === "pour" && pa[1] !== pb[1] ? 0.4 : 0.7) : 0,
    ...(a.signature && b.signature ? { terms: overlap(a.terms, b.terms) } : {}),
    shape: eq(a.shape, b.shape),
    verbs: inOrder(a.verbs, b.verbs),
    opening: eq(a.opening, b.opening),
    ending: eq(a.ending, b.ending),
    ...(bosses === undefined ? {} : { bosses }),
    layouts: overlap(a.layouts, b.layouts),
    graph: eq(a.graph, b.graph),
    lasting: overlap(a.lasting, b.lasting),
    art: eq(a.art, b.art),
    hud: overlap(family(a.hud), family(b.hud)),
  };
}

export function sameness(a: Fingerprint, b: Fingerprint): number {
  const parts = samenessParts(a, b);
  let sum = 0;
  let of = 0;
  for (const [k, v] of Object.entries(parts) as [SamenessPart, number][]) (sum += v * SAMENESS_WEIGHTS[k]), (of += SAMENESS_WEIGHTS[k]);
  return of ? Math.round((sum / of) * 1000) / 1000 : 0;
}

export interface SetSameness {
  games: number;
  mean: number;
  nearest: number;
  parts: Partial<Record<SamenessPart, number>>;
  closest: { a: number; b: number; sameness: number }[];
}

const mean = (xs: readonly number[]) => (xs.length ? Math.round((xs.reduce((n, x) => n + x, 0) / xs.length) * 1000) / 1000 : 0);

export function samenessOf(set: readonly Fingerprint[], keep = 5): SetSameness {
  const pairs: { a: number; b: number; sameness: number }[] = [];
  const parts: Partial<Record<SamenessPart, number[]>> = {};
  for (let a = 0; a < set.length; a++) for (let b = a + 1; b < set.length; b++) {
    pairs.push({ a, b, sameness: sameness(set[a]!, set[b]!) });
    for (const [k, v] of Object.entries(samenessParts(set[a]!, set[b]!)) as [SamenessPart, number][]) (parts[k] ??= []).push(v);
  }
  const nearest = set.map((_, i) => Math.max(0, ...pairs.filter((p) => p.a === i || p.b === i).map((p) => p.sameness)));
  return {
    games: set.length,
    mean: mean(pairs.map((p) => p.sameness)),
    nearest: mean(nearest),
    parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, mean(v)])),
    closest: pairs.sort((x, y) => y.sameness - x.sameness || x.a - y.a || x.b - y.b).slice(0, keep),
  };
}

const plain = (s: string) => s.replace(/_/g, " ").replace(/:/g, ", ");

export function fingerprintLine(f: Fingerprint): string {
  return [
    `power: ${f.signature ? plain(f.signature) : "none"}`,
    `shape: ${f.shape}`,
    `steps: ${f.verbs.slice(0, 8).join(" > ") || "none"}`,
    `ends on: ${plain(f.ending)}`,
    `boss: ${f.bosses.length ? "yes" : "no"}`,
    `look: ${f.art}`,
    ...(f.hud.includes(":") ? [`screen: ${plain(f.hud)}`] : []),
  ].join("; ");
}

export function isFingerprint(x: unknown): x is Fingerprint {
  const f = x as Fingerprint | null;
  const strings = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === "string");
  return !!f && typeof f === "object" && f.v === 1 && [f.view, f.signature, f.shape, f.opening, f.ending, f.graph, f.art, f.hud].every((s) => typeof s === "string")
    && [f.terms, f.verbs, f.layouts, f.lasting].every(strings) && Array.isArray(f.bosses) && f.bosses.every(strings);
}

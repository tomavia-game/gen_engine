/**
 * Leftovers after a cut (regional repair ladder). Side content written for every region stays
 * when the ladder keeps only some of them: a shop row written twice, a side quest counting
 * shells two of five chests still hold, an altar whose quest was cut, a quest item placed in
 * two chests. And a step can cut the one source of something the prompt asked for (the item
 * that grants the double jump sat in a cut region). `tidyAfterCut` runs on the spec a ladder
 * step made, before it is played, so the game the bot proves is the game that ships:
 *
 * - a shop sells each item once;
 * - a side quest asks for no more of an item than the spec can give (none left: the quest goes);
 * - an altar nothing uses (no quest, rule or gate reads it) goes;
 * - a quest item or ability item lies in no more chests than the game asks for it;
 * - an ability the brief's checklist asks for, which the step left with no source, is put in a
 *   chest in the start region (what the prompt named is cut last, never as a side effect).
 *
 * Deterministic. Returns a changed copy and a note per change.
 */
import type { GameSpec } from "@gen/spec";
import { obtainableAbilities, scatteredItems, staticSupply } from "@gen/verify";
import { pruneDangling } from "../compile/prune";
import { parseSpec } from "@gen/spec";
import { deadLocks } from "./locks";
import { tidyLeftovers } from "./leftovers";

type Spec = GameSpec;

/** Each shop sells each item once (the first row wins). Mutates; returns notes. */
export function dedupeShops(spec: Spec): string[] {
  const out: string[] = [];
  for (const n of spec.npcs) {
    const seen = new Set<string>();
    const rows = n.shop.filter((r) => (seen.has(r.item) ? false : (seen.add(r.item), true)));
    if (rows.length !== n.shop.length) {
      out.push(`shop of ${n.id}: ${n.shop.length - rows.length} rows selling an item twice removed`);
      n.shop = rows;
    }
  }
  return out;
}

/** Does anything but the object itself name `id` (a quest, a rule, a gate, a dialogue, a beat)? */
function referenced(spec: Spec, id: string, self: number): boolean {
  if (!id) return false;
  const rest = { ...spec, objects: spec.objects.filter((_, i) => i !== self) };
  return JSON.stringify(rest).includes(`"${id}"`);
}

function sideCounts(spec: Spec): string[] {
  const out: string[] = [];
  const scattered = scatteredItems(spec);
  const drop = new Set<string>();
  for (const q of spec.quests) {
    if (q.main || spec.win.ref === q.id) continue;
    for (const st of q.stages) {
      const o = st.objective;
      if (o.type !== "collect" && o.type !== "deliver") continue;
      const sup = staticSupply(spec, o.ref, scattered);
      if (sup.renewable || sup.scatter) continue;
      if (sup.sources === 0 || sup.finite < 1) drop.add(q.id);
      else if (sup.finite < o.n) {
        out.push(`side quest ${q.id}: asked for ${o.n} ${o.ref}, the game holds ${sup.finite}; lowered`);
        o.n = sup.finite;
      }
    }
  }
  if (drop.size) {
    spec.quests = spec.quests.filter((q) => !drop.has(q.id));
    out.push(`side quests cut, nothing left gives what they ask for: ${[...drop].join(", ")}`);
  }
  return out;
}

function inertAltars(spec: Spec): string[] {
  const out: string[] = [];
  for (let i = spec.objects.length - 1; i >= 0; i--) {
    const o = spec.objects[i]!;
    if (o.type !== "altar" || o.gate) continue;
    if (referenced(spec, o.id, i)) continue;
    if (spec.quests.some((q) => q.stages.some((s) => s.objective.type === "activate" && !!s.objective.ref && o.id.startsWith(s.objective.ref)))) continue;
    if (o.flag && referenced(spec, o.flag, i)) continue;
    spec.objects.splice(i, 1);
    out.push(`object ${o.id}: an altar nothing uses any more, removed`);
  }
  return out;
}

/** How many of an item the game ever asks for at once: objective counts, items gates, key gates. */
function need(spec: Spec, item: string): number {
  let n = 0;
  for (const q of spec.quests) for (const st of q.stages) if (st.objective.ref === item) n = Math.max(n, st.objective.n);
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)];
  n = Math.max(n, ...gates.map((g) => (g && g.ref === item ? (g.kind === "items" ? g.n : 1) : 0)));
  const keys = gates.filter((g) => g && g.kind === "key" && g.ref === item).length;
  return Math.max(1, n, keys);
}

function surplusChests(spec: Spec): string[] {
  const out: string[] = [];
  for (const it of spec.items) {
    if (it.kind !== "quest" && it.kind !== "ability") continue;
    const want = need(spec, it.id);
    const beats: [number, number][] = [];
    spec.regions.forEach((r, ri) => r.beats.forEach((b, bi) => { if (b.beat === "treasure" && b.ref === it.id) beats.push([ri, bi]); }));
    const sup = staticSupply(spec, it.id);
    if (sup.renewable || sup.finite <= want) continue;
    let extra = Math.min(sup.finite - want, beats.length);
    // The last chests go first: the first one is where the player meets it.
    for (const [ri, bi] of beats.reverse()) {
      if (extra <= 0) break;
      spec.regions[ri]!.beats.splice(bi, 1);
      extra--;
      out.push(`${it.id}: a second chest with it removed from ${spec.regions[ri]!.id}`);
    }
  }
  return out;
}

/** Abilities the checklist asks for that `before` gave and `spec` does not: their item goes in a chest in the start region. */
export function keepPromised(before: Spec, spec: Spec): string[] {
  const out: string[] = [];
  const had = obtainableAbilities(before);
  const has = obtainableAbilities(spec);
  const start = spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0];
  if (!start) return out;
  for (const c of spec.brief.checklist) {
    if (c.check !== "has_ability" || !c.ref || has.has(c.ref) || !had.has(c.ref)) continue;
    const it = spec.items.find((i) => i.kind === "ability" && i.ref === c.ref);
    if (!it) continue;
    const at = Math.max(0, start.beats.findIndex((b) => b.beat === "intro") + 1);
    start.beats.splice(at, 0, { beat: "treasure", ref: it.id });
    has.add(c.ref);
    out.push(`${it.id} (${c.ref}), which the prompt asked for, kept: now in a chest in ${start.id}`);
  }
  return out;
}

/** The leftovers of a ladder step, tidied (see the file comment). `before` is the spec the step started from. */
export function tidyAfterCut(before: Spec, spec: Spec): { spec: Spec; changes: string[] } {
  const s: Spec = structuredClone(spec);
  const changes = [...keepPromised(before, s), ...dedupeShops(s), ...sideCounts(s), ...inertAltars(s), ...surplusChests(s)];
  let out: Spec = spec;
  if (changes.length) {
    pruneDangling(s, () => {});
    out = parseSpec(s);
  }
  // A step that removed locks (spine drops every gate and door) leaves keys and plates to nothing (#67).
  const dead = deadLocks(out, before);
  // Enemies, items and dark places the cut left without a use or a source (#96).
  const left = tidyLeftovers(dead.spec, before);
  // No cut takes the last source of an item the game still asks for (round B's hotel: surplus chests).
  const kept = keepLastSources(before, left.spec);
  return { spec: kept.spec, changes: [...changes, ...dead.changes, ...left.changes, ...kept.changes] };
}

/** Items the game asks for: stage objectives, key and items gates, has_item conditions of rules and conversations. */
function askedFor(spec: Spec): Set<string> {
  const out = new Set<string>();
  for (const q of spec.quests) for (const st of q.stages) if (st.objective.type === "collect" || st.objective.type === "deliver") out.add(st.objective.ref);
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g && (g.kind === "key" || g.kind === "items")) out.add(g.ref);
  const conds = [...spec.rules.flatMap((r) => r.if), ...spec.dialogues.flatMap((d) => [...d.starts.flatMap((st) => st.if), ...d.nodes.flatMap((n) => n.choices.flatMap((c) => c.if))])];
  for (const c of conds) if (c.test === "has_item" && c.ref) out.add(c.ref);
  return out;
}

/**
 * Guard after every cut: an item the game still asks for that had a source before the step and has
 * none after it gets one back, a chest where it was (in a region that is still there) or in the start
 * region. Nothing a cut leaves may wait on an item no longer anywhere.
 */
export function keepLastSources(before: Spec, spec: Spec): { spec: Spec; changes: string[] } {
  if (spec.open) return { spec, changes: [] };
  const lost = [...askedFor(spec)].filter((id) => spec.items.some((i) => i.id === id) && staticSupply(before, id).sources > 0 && staticSupply(spec, id).sources === 0);
  if (!lost.length) return { spec, changes: [] };
  const s: Spec = structuredClone(spec);
  const changes: string[] = [];
  for (const id of lost) {
    const home = before.regions.find((r) => r.beats.some((b) => b.beat === "treasure" && b.ref === id) && s.regions.some((x) => x.id === r.id))?.id;
    const r = s.regions.find((x) => x.id === home) ?? s.regions.find((x) => x.id === s.start) ?? s.regions[0]!;
    // As many chests as the game asks for at once (a stage that wants three gears gets three back), never more
    // than the finite supply the game had before the step (a renewable source had no such bound).
    const had = staticSupply(before, id);
    const n = Math.max(1, had.renewable || had.scatter ? countAsked(s, id) : Math.min(countAsked(s, id), had.finite));
    const at = Math.max(0, r.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss"));
    r.beats.splice(at > 0 ? at : r.beats.length, 0, ...Array.from({ length: n }, () => ({ beat: "treasure" as const, ref: id })));
    changes.push(`${id}: the step took its last source while the game still asks for it; ${n === 1 ? "a chest with it is" : `${n} chests with it are`} back in ${r.id}`);
  }
  return { spec: parseSpec(s), changes };
}

/** The most of an item the game asks for at once: a collect or deliver stage's count, an items gate's count, a has_item test. */
function countAsked(spec: Spec, id: string): number {
  let n = 1;
  for (const q of spec.quests) for (const st of q.stages) if ((st.objective.type === "collect" || st.objective.type === "deliver") && st.objective.ref === id) n = Math.max(n, st.objective.n ?? 1);
  for (const g of [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]) if (g && g.kind === "items" && g.ref === id) n = Math.max(n, g.n ?? 1);
  const conds = [...spec.rules.flatMap((r) => r.if), ...spec.dialogues.flatMap((d) => [...d.starts.flatMap((st) => st.if), ...d.nodes.flatMap((x) => x.choices.flatMap((c) => c.if))])];
  for (const c of conds) if (c.test === "has_item" && c.ref === id && (c.op === "ge" || c.op === "gt" || c.op === "eq")) n = Math.max(n, (c.n ?? 1) + (c.op === "gt" ? 1 : 0));
  return n;
}

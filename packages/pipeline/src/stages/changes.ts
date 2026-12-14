/**
 * What the build changed from the game as written, in plain words for the creator
 * (`PipelineOutput.changes`, shown on the job as `Job.changes`). The repair ladders cut and
 * simplify to make a game playable; when what goes is something the prompt asked for (a
 * checklist entry of the brief) or a place, mission, step, lock or tool the plan showed, the
 * creator is told what was lost, named from the before and the after game, never only that
 * a mission was "made simpler":
 *
 * - `The chase in "Spire Gate Run" became a drive to the Spire Gate: the playtest could not catch the Interceptor.`
 * - `The stealth step in "Smoke at the Depot" was removed.`
 * - `"Night Run" lost its time limit.`
 * - `You now need 2 Relay Masts, not 4, in "Signal Jam".`
 * - `The lock on the way into the Governor's Spire was removed.`
 * - `Tools are no longer needed to mine Thin Ice and Loose Stone.`
 *
 * Most important first (what the prompt asked for, cut places and missions, changed and removed
 * steps, locks and tools, lost time limits and fail conditions, then counts), at most MAX lines.
 * Names come from the spec (titles, places, people, items, vehicles), never ids. Deterministic:
 * built from the two specs only. Stream F shows the lines as they are, so each is one sentence
 * or two, plain (skills/plain-game-language).
 */
import { bossInSentence, personInSentence, placeInSentence, plural, type GameSpec, type Objective, type QuestStage } from "@gen/spec";
import { evaluateChecklist } from "@gen/verify";

const MAX = 12;
type Quest = GameSpec["quests"][number];

const list = (xs: string[], and = "and") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const quoted = (q: Quest) => `"${q.title}"`;

/** A thing's name with "the" unless it has its own determiner or reads as a person's name ("the Interceptor", "Doc Ilsa", "Juno's Loft"). */
function the(name: string): string {
  const n = name.trim();
  if (/^the\s/i.test(n)) return `the${n.slice(3)}`;
  if (/^(a|an|your|my|our|his|her|their)\s/i.test(n) || /'s?\s|s'\s|'s$/.test(n)) return n;
  return `the ${n}`;
}

/** Spec-only names: what a stage or gate names, as a player reads it. */
class Names {
  constructor(private readonly s: GameSpec, private readonly t: GameSpec) {}
  private find<T extends { id: string; name: string }>(pick: (g: GameSpec) => readonly T[] | undefined, id: string): string {
    return (pick(this.t) ?? []).find((x) => x.id === id)?.name ?? (pick(this.s) ?? []).find((x) => x.id === id)?.name ?? "";
  }
  person(id: string): string {
    const n = this.find((g) => g.npcs, id);
    return n ? personInSentence(n) : "";
  }
  place(id: string): string {
    for (const g of [this.t, this.s]) {
      for (const r of g.regions) {
        if (r.id === id) return placeInSentence(r.name);
        const l = r.landmarks.find((x) => x.id === id);
        if (l) return placeInSentence(l.name);
      }
    }
    return "";
  }
  vehicle(id: string): string {
    const n = this.find((g) => g.vehicles, id);
    return n ? the(n) : "";
  }
  boss(id: string): string {
    const n = this.find((g) => g.bosses, id);
    return n ? bossInSentence(n) : "";
  }
  faction(id: string): string {
    const n = this.find((g) => g.factions, id);
    return n ? the(n) : "";
  }
  /** A thing counted or named by an objective: item, object, enemy, block, creature, vehicle, person, boss, place. */
  thing(id: string): string {
    // A destroy objective may name a family of objects by their shared prefix ("relay_box" for relay_box_a, relay_box_b).
    const family = (g: GameSpec) => g.objects.filter((o) => o.id.startsWith(`${id}_`));
    return this.find((g) => g.items, id) || this.find((g) => g.objects, id) || this.find(family, `${family(this.t)[0]?.id ?? family(this.s)[0]?.id ?? "-"}`) || this.find((g) => g.enemies, id) || this.find((g) => g.blocks, id)
      || this.find((g) => g.creatures, id) || this.find((g) => g.vehicles, id) || this.find((g) => g.npcs, id) || this.find((g) => g.bosses, id);
  }
  /** The thing with "the", or a place or person in sentence form. */
  named(id: string): string {
    if (!id) return "";
    const p = this.person(id) || this.boss(id);
    if (p) return p;
    const t = this.thing(id);
    return t ? the(t) : this.place(id);
  }
}

/* ------------------------------------------------------------ stage alignment */

/** The simpler objective the ladder leaves for a stage (open-ladder.ts `simplify`): same place, plainer verb. */
function becameOf(spec: GameSpec, b: Objective, a: Objective): boolean {
  switch (b.type) {
    case "chase":
    case "race":
    case "escort":
    case "steal":
      return a.type === "drive" && !!b.to && a.to === b.to;
    case "tail":
      return a.type === "reach" && !!b.to && a.ref === b.to;
    case "job":
      return a.type === "reach" && a.ref === (spec.jobs?.find((j) => j.id === b.ref)?.at ?? "-");
    case "buy":
      return a.type === "reach" && a.ref === (spec.properties?.find((p) => p.id === b.ref)?.at ?? "-");
    case "deliver":
      return a.type === "talk" && a.ref === b.to;
    default:
      return false;
  }
}

/** How well an after-stage stands for a before-stage: 3 the same objective, 2 a simpler form of it, 0 none. */
function match(spec: GameSpec, b: QuestStage, a: QuestStage): number {
  const x = b.objective;
  const y = a.objective;
  if (x.type === y.type && x.ref === y.ref) return x.to === y.to ? 3 : 2.5;
  return becameOf(spec, x, y) ? 2 : 0;
}

/** Pairs [before index, after index] of the best order-keeping alignment of two stage lists. */
function align(spec: GameSpec, before: QuestStage[], after: QuestStage[]): [number, number][] {
  const m = before.length;
  const n = after.length;
  const best: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const s = match(spec, before[i]!, after[j]!);
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, s > 0 ? s + best[i + 1]![j + 1]! : 0);
    }
  }
  const out: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    const s = match(spec, before[i]!, after[j]!);
    if (s > 0 && best[i]![j] === s + best[i + 1]![j + 1]!) out.push([i++, j++]);
    else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

/* ---------------------------------------------------------------- sentences */

/** What the playtest could not do, for a stage that became a simpler one. */
function couldNot(nm: Names, o: Objective): string {
  switch (o.type) {
    case "chase": {
      const t = nm.vehicle(o.ref) || nm.named(o.ref);
      return t ? `the playtest could not catch ${t}` : "the playtest could not catch the target";
    }
    case "race":
      return "the playtest could not win the race";
    case "escort": {
      const p = nm.person(o.ref);
      return p ? `the playtest could not get ${p} there safely` : "the playtest could not finish the escort";
    }
    case "steal": {
      const v = nm.vehicle(o.ref);
      return v ? `the playtest could not get away with ${v}` : "the playtest could not finish the theft";
    }
    case "tail":
      return "the playtest could not follow unseen";
    default:
      return "the playtest could not finish it";
  }
}

/** A stage kind as a noun phrase, for a changed or removed stage of mission `q`. */
function stepNoun(nm: Names, st: QuestStage): string {
  const o = st.objective;
  if ((st.fail ?? []).some((f) => f.kind === "spotted") || o.type === "tail") return "the stealth step";
  switch (o.type) {
    case "chase":
      return "the chase";
    case "race":
      return "the race";
    case "escort": {
      const p = nm.person(o.ref);
      return p ? `the escort of ${p}` : "the escort";
    }
    case "steal": {
      const v = nm.vehicle(o.ref);
      return v ? `the theft of ${v}` : "the theft";
    }
    case "escape":
      return "the escape step";
    case "job":
      return "the side job";
    case "buy":
      return "the purchase";
    default:
      return st.text ? `the step "${st.text.replace(/[.!]+$/, "")}"` : `the ${o.type} step`;
  }
}

/** The simpler stage as a phrase: "a drive to the Spire Gate", "a talk with Doc Ilsa". */
function becamePhrase(nm: Names, b: Objective, a: Objective): string {
  if (a.type === "drive") return `a drive to ${nm.place(a.to) || "its place"}`;
  if (a.type === "reach") return `a ${b.type === "tail" ? "walk" : "visit"} to ${nm.place(a.ref) || "its place"}`;
  if (a.type === "talk") return `a talk with ${nm.person(a.ref) || "them"}`;
  return `a ${a.type} step`;
}

/** A fail condition as the end of "no longer fails ...". */
function failPhrase(nm: Names, f: NonNullable<QuestStage["fail"]>[number], o: Objective): string {
  switch (f.kind) {
    case "npc_dies":
      return `if ${nm.person(f.ref) || "they"} ${nm.person(f.ref) ? "dies" : "die"}`;
    case "target_escapes": {
      const t = nm.vehicle(f.ref || o.ref) || nm.named(f.ref || o.ref);
      return `if ${t || "the target"} gets away`;
    }
    case "vehicle_wrecked":
      return `if ${nm.vehicle(f.ref) || "your vehicle"} is wrecked`;
    case "object_destroyed":
      return `if ${nm.named(f.ref) || "it"} is destroyed`;
    case "spotted":
      return "if you are seen";
    case "wanted":
      return `at ${Math.max(1, f.n)} wanted ${Math.max(1, f.n) === 1 ? "star" : "stars"}`;
    case "left_vehicle":
      return "if you leave the vehicle";
    case "left_area":
      return `if you leave ${nm.place(f.ref) || "the area"}`;
    default:
      return "";
  }
}

/** Counts that the player must reach and the ladder halves. */
const COUNTED = new Set(["collect", "deliver", "gather", "craft", "build", "destroy", "defeat", "tame", "discover"]);

/** A count as "2 Relay Masts", "1 Med Crate". */
function counted(nm: Names, ref: string, n: number): string {
  const name = nm.thing(ref) || nm.place(ref);
  if (!name) return `${n}`;
  return `${n} ${n === 1 ? name : plural(name)}`;
}

interface Lines {
  asked: string[];
  cut: string[];
  steps: string[];
  ways: string[];
  soft: string[];
  counts: string[];
}

/** What changed inside one quest present in both games. */
function questLines(authored: GameSpec, nm: Names, before: Quest, after: Quest, out: Lines): void {
  const pairs = align(authored, before.stages, after.stages);
  const kept = new Set(pairs.map(([i]) => i));
  const title = quoted(after);
  for (const [i, j] of pairs) {
    const b = before.stages[i]!;
    const a = after.stages[j]!;
    const x = b.objective;
    const y = a.objective;
    if (x.type !== y.type) {
      out.steps.push(`${cap(stepNoun(nm, b))} in ${title} became ${becamePhrase(nm, x, y)}: ${couldNot(nm, x)}.`);
      continue;
    }
    const fished = (a.begin ?? []).some((d) => d.do === "spawn_item" && d.ref === y.ref) && !(b.begin ?? []).some((d) => d.do === "spawn_item" && d.ref === x.ref);
    if (fished) {
      const t = nm.thing(y.ref);
      out.steps.push(`In ${title}, ${t ? the(t) : "what you need"} ${t && /s$/.test(t) ? "are" : "is"} now found on the spot instead of caught or grown.`);
    }
    // Lost: a time limit, fail conditions (the time-out goes with the time limit).
    const lostTimer = !!b.timer && !a.timer;
    const now = new Set((a.fail ?? []).map((f) => `${f.kind}:${f.ref}`));
    const lostFails = (b.fail ?? []).filter((f) => f.kind !== "time_out" && !now.has(`${f.kind}:${f.ref}`)).map((f) => failPhrase(nm, f, x)).filter(Boolean);
    const parts: string[] = [];
    if (lostTimer) parts.push("lost its time limit");
    if (lostFails.length) parts.push(`no longer fails ${list([...new Set(lostFails)], "or")}`);
    if (parts.length) out.soft.push(`${title} ${parts.join(" and ")}.`);
    if (COUNTED.has(x.type) && y.n < x.n && x.n > 1) out.counts.push(`You now need ${counted(nm, y.ref, Math.max(1, y.n))}, not ${x.n}, in ${title}.`);
  }
  for (let i = 0; i < before.stages.length; i++) {
    if (kept.has(i)) continue;
    out.steps.push(`${cap(stepNoun(nm, before.stages[i]!))} in ${title} was removed.`);
  }
}

/** Locks (district crossings and gated objects), tool tiers and recipe inputs that went. */
function wayLines(authored: GameSpec, spec: GameSpec, nm: Names, out: Lines): void {
  const seen = new Set<string>();
  for (const r of authored.regions) {
    const now = spec.regions.find((x) => x.id === r.id);
    if (!now) continue;
    for (const c of r.connections) {
      if (!c.gate) continue;
      const pair = [r.id, c.to].sort().join("|");
      if (seen.has(pair)) continue;
      const nc = now.connections.find((x) => x.to === c.to);
      if (!nc || nc.gate || !spec.regions.some((x) => x.id === c.to)) continue;
      seen.add(pair);
      out.ways.push(`The lock on the way into ${nm.place(c.to) || "the next place"} was removed.`);
    }
  }
  for (const o of authored.objects) {
    if (!o.gate) continue;
    const now = spec.objects.find((x) => x.id === o.id);
    if (!now || now.gate) continue;
    const key = o.gate.kind === "key" || o.gate.kind === "items" ? nm.thing(o.gate.ref) : "";
    out.ways.push(key ? `${cap(the(o.name))} no longer needs ${the(key)}.` : `${cap(the(o.name))} is no longer locked.`);
  }
  const free: string[] = [];
  const weaker: string[] = [];
  for (const b of authored.blocks ?? []) {
    const now = spec.blocks?.find((x) => x.id === b.id);
    if (!now || (now.tier ?? 0) >= (b.tier ?? 0)) continue;
    (now.tier === 0 ? free : weaker).push(b.name);
  }
  if (free.length) out.ways.push(`Tools are no longer needed to mine ${list(free.slice(0, 4))}${free.length > 4 ? " and more" : ""}.`);
  if (weaker.length) out.ways.push(`${list(weaker.slice(0, 4))} ${weaker.length === 1 ? "now needs" : "now need"} a weaker tool to mine.`);
  for (const r of authored.recipes ?? []) {
    const now = spec.recipes?.find((x) => x.id === r.id);
    if (!now) continue;
    const gone = r.inputs.filter((i) => !now.inputs.some((x) => x.item === i.item)).map((i) => nm.thing(i.item)).filter(Boolean);
    const item = nm.thing(r.item);
    if (gone.length && item) out.ways.push(`Making ${the(item)} no longer needs ${list(gone.map(the))}.`);
  }
}

export function creatorChanges(authored: GameSpec, spec: GameSpec): string[] {
  const nm = new Names(authored, spec);
  const out: Lines = { asked: [], cut: [], steps: [], ways: [], soft: [], counts: [] };
  // What the prompt asked for: brief checklist entries the written game met and the shipped one does not.
  const was = new Map(evaluateChecklist(authored).map((r) => [r.id, r.pass]));
  for (const r of evaluateChecklist(spec)) {
    if (r.pass || !was.get(r.id)) continue;
    const c = spec.brief.checklist.find((x) => x.id === r.id);
    if (c) out.asked.push(`Cut to make the game playable: ${c.text.replace(/[.!]+$/, "")}.`);
  }
  const quests = authored.quests.filter((q) => !spec.quests.some((x) => x.id === q.id));
  if (quests.length) out.cut.push(`${spec.open ? (quests.length === 1 ? "A mission was" : "Missions were") : quests.length === 1 ? "A quest was" : "Quests were"} cut to make the game playable: ${list(quests.map(quoted))}.`);
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.cut.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  // The finale first: it is what the creator remembers.
  const order = [...spec.quests].sort((a, b) => Number(b.mission?.kind === "finale") - Number(a.mission?.kind === "finale"));
  for (const q of order) {
    const before = authored.quests.find((x) => x.id === q.id);
    if (before) questLines(authored, nm, before, q, out);
  }
  wayLines(authored, spec, nm, out);
  for (const b of authored.bosses) {
    const now = spec.bosses.find((x) => x.id === b.id);
    if (!now) continue;
    const power = (x: typeof b) => x.phases.reduce((s, p) => s + p.attacks.reduce((t, a) => t + a.power, 0), 0);
    if (now.toughness < b.toughness || power(now) < power(b)) out.counts.push(`${cap(bossInSentence(now.name))} was made easier to beat.`);
  }
  return [...out.asked, ...out.cut, ...out.steps, ...out.ways, ...out.soft, ...out.counts].slice(0, MAX);
}

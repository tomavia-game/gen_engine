/**
 * The gold set's labellers and how far they agree.
 *
 * The first labeller (a Claude agent) labelled `gold/<game>.json` from the slot list and candidates
 * that `scripts/gold-candidates.ts` prints. The second labeller is an OpenAI model that sees the same
 * slots and the same shortlists, but not the first labeller's answers (`scripts/gold-second.ts`,
 * written to `gold/<game>.second.json`). `gold/agreement.json` holds how far the two agree; the
 * suite scores picks against each labeller and against both.
 *
 * Agreement maths are pure and tested here: per slot, the overlap of the two acceptable sets and
 * their Jaccard index; over all slots, Cohen's kappa on every per-candidate accept or reject.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Asset, AssetManifest } from "@gen/spec";
import { askedSlots, libraryManifest, matchGames, type MatchGame } from "./games";
import { goldCoverage, type Gold } from "./score";

const here = path.dirname(fileURLToPath(import.meta.url));
export const GOLD_DIR = path.join(here, "gold");

export function loadGold(game: string): Gold {
  return JSON.parse(readFileSync(path.join(GOLD_DIR, `${game}.json`), "utf8")) as Gold;
}

/** One slot as both labellers see it: the entity and the shortlist of library assets the asset job offers. */
export interface LabelSlot {
  key: string;
  kind: string;
  /** The entity's look, as the asset job searches for it. */
  text: string;
  /** Roles that suit the slot (hero, flying, an archetype). */
  prefer: string[];
  /** The slot's shortlist, best first; acceptable ids are chosen from these only. */
  candidates: Asset[];
}

export function labelSlots(game: MatchGame, m: AssetManifest): LabelSlot[] {
  return askedSlots(game.spec, m).map(({ need, candidates }) => ({ key: need.key, kind: need.kind, text: need.text, prefer: need.prefer, candidates: candidates.map((c) => c.asset) }));
}

/** The second labeller's file: the same slots as the first, with acceptable ids and a reason each. */
export interface SecondGold {
  game: string;
  labelledBy: string;
  /** ISO date of the labelling run. */
  date: string;
  /** sha256 of the system prompt, the schema and the request text: the same hash means the same question. */
  promptHash: string;
  slots: Record<string, { ok: string[]; why: string }>;
  /**
   * Later calls that relabelled only some slots after a library change (`gold-second.ts --slots`):
   * when, the hash of that request and the slots it answered. `date` and `promptHash` above are the
   * first call's.
   */
  updates?: { date: string; promptHash: string; slots: string[] }[];
}

export function loadSecond(game: string): SecondGold | undefined {
  const f = path.join(GOLD_DIR, `${game}.second.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as SecondGold) : undefined;
}

// ------------------------------------------------------------------ the second labeller's question

export const SECOND_SYSTEM = [
  "You label a gold set for an evaluation of art matching in a 2D game engine.",
  "The engine has a library of hand-painted sprites. For each entity of a game (the hero, people, enemies, bosses, projectiles, items, weapons, vehicles), it offers a shortlist of library assets. You decide which assets on that shortlist are ACCEPTABLE as that entity: a player would recognise the asset as the thing the entity is (the right kind of creature, person or object, a fitting silhouette and setting).",
  "Colour does not rule an asset out: the engine can recolour an asset by shifting its hue. Size does not either. Wrong species, wrong kind of object, the wrong era or place (a modern police officer in a fairy-tale village) or the wrong role (a boss for a small pickup) does.",
  "For every slot, list 0 to 5 acceptable asset ids, best first, chosen only from that slot's own shortlist. List none when nothing on the shortlist is acceptable. Do not list an asset only because it is the closest; it must be acceptable. Two characters may both accept the same asset.",
  "Give a short reason per slot (one sentence). Answer every slot exactly once, using the slot key as given.",
].join("\n");

const line = (a: Asset) => `${a.id} | ${a.name} | tags: ${a.tags.join(", ") || "-"} | ${a.desc}`;

/**
 * The request for one game: the game's title, tone and places, a catalogue of every asset on any
 * shortlist (each described once, to keep the request small), then each slot with its shortlist ids.
 */
export function secondRequest(game: MatchGame, slots: LabelSlot[]): string {
  const biomes = [...new Set(game.spec.regions.map((r) => r.biome))].join(", ");
  const assets = new Map<string, Asset>();
  for (const s of slots) for (const a of s.candidates) assets.set(a.id, a);
  return [
    `Game: ${game.spec.meta.title} (tone: ${game.spec.meta.tone}). Places: ${biomes}.`,
    "",
    "Library assets on the shortlists (id | name | tags | description):",
    ...[...assets.values()].map(line),
    "",
    `Slots (${slots.length}). Each: key [kind]: the entity's look (roles that suit it), then its shortlist.`,
    ...slots.map((s) => `- ${s.key} [${s.kind}]: ${s.text}${s.prefer.length ? ` (suits: ${s.prefer.join(", ")})` : ""}\n  shortlist: ${s.candidates.map((a) => a.id).join(", ")}`),
  ].join("\n");
}

export const promptHash = (system: string, schema: unknown, user: string) => createHash("sha256").update(`${system}\n${JSON.stringify(schema)}\n${user}`).digest("hex");

/** The reply cleaned to the rules the question states: known slots only, ids from the slot's shortlist, at most five, no repeats. */
export function cleanReply(reply: { slots?: { slot?: string; ok?: string[]; why?: string }[] }, slots: LabelSlot[]): { slots: SecondGold["slots"]; dropped: string[] } {
  const out: SecondGold["slots"] = {};
  const dropped: string[] = [];
  const bySlot = new Map(slots.map((s) => [s.key, new Set(s.candidates.map((a) => a.id))]));
  for (const r of reply.slots ?? []) {
    const allowed = r.slot ? bySlot.get(r.slot) : undefined;
    if (!allowed || out[r.slot!]) {
      dropped.push(`slot ${r.slot ?? "(none)"}: ${allowed ? "answered twice" : "not a slot of this game"}`);
      continue;
    }
    const ok: string[] = [];
    for (const id of r.ok ?? []) {
      if (!allowed.has(id)) dropped.push(`${r.slot}: ${id} is not on its shortlist`);
      else if (!ok.includes(id) && ok.length < 5) ok.push(id);
    }
    out[r.slot!] = { ok, why: String(r.why ?? "").slice(0, 300) };
  }
  for (const s of slots) if (!out[s.key]) dropped.push(`${s.key}: not answered`);
  return { slots: out, dropped };
}

// ------------------------------------------------------------------ library changes

/** What a library change did to one game's gold slots (`scripts/gold-diff.ts`). */
export interface GoldDiff {
  removed: string[];
  added: string[];
  changed: string[];
  unchanged: string[];
}

/**
 * The diff of one game's gold file against the slots the job asks now. A slot that records its
 * shortlist changed when the set of ids differs; one that does not changed when its shortlist now
 * holds an id `previousIds` (the library it was labelled on) lacks, or lost one of its acceptable ids.
 */
export function diffGold(gold: Pick<Gold, "slots">, now: LabelSlot[], previousIds: Set<string> | undefined): GoldDiff & { why: Record<string, string> } {
  const out = { removed: [] as string[], added: [] as string[], changed: [] as string[], unchanged: [] as string[], why: {} as Record<string, string> };
  const asked = new Set(now.map((s) => s.key));
  for (const k of Object.keys(gold.slots)) if (!asked.has(k)) out.removed.push(k);
  for (const s of now) {
    const g = gold.slots[s.key];
    if (!g) {
      out.added.push(s.key);
      continue;
    }
    const ids = s.candidates.map((a) => a.id);
    const reasons: string[] = [];
    if (g.shortlist) {
      const was = new Set(g.shortlist);
      const plus = ids.filter((id) => !was.has(id));
      const minus = g.shortlist.filter((id) => !ids.includes(id));
      if (plus.length) reasons.push(`new on the shortlist: ${plus.join(", ")}`);
      if (minus.length) reasons.push(`left the shortlist: ${minus.join(", ")}`);
    } else {
      if (!previousIds) throw new Error(`${s.key} records no shortlist; pass --since <rev> to compare against that library`);
      const fresh = ids.filter((id) => !previousIds.has(id));
      if (fresh.length) reasons.push(`new library assets on the shortlist: ${fresh.join(", ")}`);
    }
    const gone = g.ok.filter((id) => !ids.includes(id));
    if (gone.length && !g.shortlist) reasons.push(`acceptable ids no longer on the shortlist: ${gone.join(", ")}`);
    if (reasons.length) {
      out.changed.push(s.key);
      out.why[s.key] = reasons.join("; ");
    } else out.unchanged.push(s.key);
  }
  return out;
}

/** How much of one game's gold set still answers the question the job asks with this library. */
export interface GoldFreshness {
  game: string;
  /** Slots the job asks now. */
  asked: number;
  /** Asked slots with no valid label (see `goldCoverage`). */
  stale: string[];
  coverage: number;
}

/** Per game, the gold set's coverage of the slots the job asks with the given library (default: the current one). */
export function goldFreshness(m: AssetManifest = libraryManifest()): GoldFreshness[] {
  return matchGames().map((g) => {
    const asked = askedSlots(g.spec, m).map(({ need, candidates }) => ({ key: need.key, candidates: candidates.map((c) => c.asset.id) }));
    const c = goldCoverage(loadGold(g.id), asked);
    return { game: g.id, asked: asked.length, stale: c.stale, coverage: c.coverage };
  });
}

/**
 * One plain sentence for a run's notes when the library changed since labelling, or undefined when
 * every asked slot still has a valid label.
 */
export function staleSentence(fresh: GoldFreshness[]): string | undefined {
  const stale = fresh.filter((f) => f.stale.length);
  if (!stale.length) return undefined;
  const n = stale.reduce((s, f) => s + f.stale.length, 0);
  const of = fresh.reduce((s, f) => s + f.asked, 0);
  return `The art library changed since the gold set was labelled: ${n} of the ${of} slots the job asks across the suite's games (${stale.map((f) => `${f.game} ${f.stale.length} of ${f.asked}`).join(", ")}) are new or now offer a different shortlist, so they were left out of every gold agreement column. Validity, shared sprites, wrong era, time and cost still cover every slot. Relabel them (scripts/gold-diff.ts) before a ranked run.`;
}

// ------------------------------------------------------------------ agreement

export interface Agreement {
  /** Slots compared. */
  slots: number;
  /** Share of slots where the two acceptable sets share an id, or are both empty. */
  overlap: number;
  /** Mean over slots of |A ∩ B| / |A ∪ B| (1 when both are empty). */
  jaccard: number;
  /** Cohen's kappa on the accept or reject decision for every candidate of every slot. */
  kappa: number;
  /** Candidate decisions behind kappa. */
  decisions: number;
}

export interface SlotPair {
  first: string[];
  second: string[];
  candidates: string[];
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function agreementOf(pairs: SlotPair[]): Agreement {
  let overlap = 0;
  let jac = 0;
  // Decision table over candidates: both accept, only first, only second, both reject.
  let both = 0, onlyA = 0, onlyB = 0, neither = 0;
  for (const p of pairs) {
    const a = new Set(p.first), b = new Set(p.second);
    const inter = [...a].filter((x) => b.has(x)).length;
    const union = new Set([...a, ...b]).size;
    if (inter > 0 || union === 0) overlap++;
    jac += union === 0 ? 1 : inter / union;
    for (const c of new Set([...p.candidates, ...a, ...b])) {
      const x = a.has(c), y = b.has(c);
      if (x && y) both++;
      else if (x) onlyA++;
      else if (y) onlyB++;
      else neither++;
    }
  }
  const n = both + onlyA + onlyB + neither;
  const po = n ? (both + neither) / n : 1;
  const pa = n ? (both + onlyA) / n : 0, pb = n ? (both + onlyB) / n : 0;
  const pe = pa * pb + (1 - pa) * (1 - pb);
  const kappa = pe >= 1 ? (po >= 1 ? 1 : 0) : (po - pe) / (1 - pe);
  return { slots: pairs.length, overlap: r3(pairs.length ? overlap / pairs.length : 0), jaccard: r3(pairs.length ? jac / pairs.length : 0), kappa: r3(kappa), decisions: n };
}

/** Pairs of acceptable sets for the slots both labellers answered. */
export function pairsOf(first: Gold, second: SecondGold, slots: LabelSlot[]): SlotPair[] {
  return slots.filter((s) => first.slots[s.key] && second.slots[s.key]).map((s) => ({ first: first.slots[s.key]!.ok, second: second.slots[s.key]!.ok, candidates: s.candidates.map((a) => a.id) }));
}

/**
 * Pairs of acceptable sets from the two files alone, over the slots both hold, with each slot's
 * candidates taken from the shortlist the first labeller recorded: independent of the current
 * library, so `agreement.json` stays what the two labellers actually said.
 */
export function pairsFromFiles(first: Pick<Gold, "slots">, second: Pick<SecondGold, "slots">): SlotPair[] {
  return Object.keys(first.slots).filter((k) => second.slots[k]).map((k) => ({ first: first.slots[k]!.ok, second: second.slots[k]!.ok, candidates: first.slots[k]!.shortlist ?? [] }));
}

/** The ids both labellers accept, per slot the second labeller answered (empty where they share none). */
export function bothGold(first: Pick<Gold, "slots">, second: Pick<SecondGold, "slots">): Pick<Gold, "slots"> {
  const slots: Gold["slots"] = {};
  for (const [k, s] of Object.entries(second.slots)) {
    const a = first.slots[k]?.ok ?? [];
    slots[k] = { ok: a.filter((id) => s.ok.includes(id)), why: "accepted by both labellers" };
  }
  return { slots };
}

export interface AgreementFile {
  first: string;
  second: string;
  /** How agreement is computed, in one sentence each, for the reader of the file. */
  about: Record<"overlap" | "jaccard" | "kappa", string>;
  games: Record<string, Agreement>;
  overall: Agreement;
}

export const AGREEMENT_ABOUT: AgreementFile["about"] = {
  overlap: "Share of slots where the two labellers' acceptable sets share at least one id, or are both empty.",
  jaccard: "Mean over slots of shared ids over all ids either labeller accepted (1 when both accepted none).",
  kappa: "Cohen's kappa on every accept or reject decision, one per candidate on each slot's shortlist: 1 is full agreement, 0 is what chance would give.",
};

export function loadAgreement(): AgreementFile | undefined {
  const f = path.join(GOLD_DIR, "agreement.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as AgreementFile) : undefined;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** One plain sentence on how far the labellers agree, for the suite's limits and the runs' notes. */
export function agreementSentence(a: AgreementFile | undefined): string {
  if (!a) return "The gold set has one labeller; a second labeller's agreement has not been measured yet.";
  const o = a.overall;
  return `A second labeller that is not a Claude model (${a.second.split(",")[0]}) labelled the same ${o.slots} slots from the same shortlists without seeing the first labeller's answers. They share at least one acceptable asset (or both accept none) on ${pct(o.overlap)} of slots, the mean Jaccard overlap of their acceptable sets is ${o.jaccard.toFixed(2)}, and Cohen's kappa over ${o.decisions} accept-or-reject decisions is ${o.kappa.toFixed(2)}. "Gold agreement" scores against the first labeller, "second labeller" against the second, and "both labellers" only counts picks both accept, on slots where they share an acceptable asset.`;
}

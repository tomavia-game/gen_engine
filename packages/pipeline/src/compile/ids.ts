import { similarity, slug, words } from "../util/text";

/**
 * One id namespace (regions, items, ...). Assigns final, unique,
 * lower_snake_case ids, remembers every alias a model might use for an entry
 * (its raw id, the slug of its id, the slug of its name), and resolves
 * references: exact, then alias, then the nearest id by word overlap.
 */
export class IdTable {
  readonly ids: string[] = [];
  private readonly alias = new Map<string, string>();
  private readonly nameOf = new Map<string, string>();

  constructor(readonly kind: string) {}

  /** Register an entry; returns its final id. */
  add(rawId: unknown, name?: unknown, fallback?: string): string {
    const base = slug(rawId || name || fallback || this.kind, this.kind);
    let id = base;
    for (let i = 2; this.nameOf.has(id); i++) id = `${base.slice(0, 44)}_${i}`;
    this.ids.push(id);
    this.nameOf.set(id, String(name ?? ""));
    for (const a of [String(rawId ?? ""), slug(rawId, ""), String(name ?? "").toLowerCase(), name ? slug(name) : ""]) {
      if (a && !this.alias.has(a)) this.alias.set(a, id);
    }
    return id;
  }

  has(id: string): boolean {
    return this.nameOf.has(id);
  }

  name(id: string): string {
    return this.nameOf.get(id) ?? "";
  }

  get size(): number {
    return this.ids.length;
  }

  exact(ref: unknown, within?: readonly string[]): string {
    const r = String(ref ?? "").trim();
    if (!r) return "";
    const ok = (id: string) => !within || within.includes(id);
    if (this.nameOf.has(r) && ok(r)) return r;
    for (const key of [r, r.toLowerCase(), slug(r, "")]) {
      const hit = this.alias.get(key);
      if (hit && ok(hit)) return hit;
    }
    return "";
  }

  /**
   * Resolve a reference. Returns "" when nothing is close enough. `within`
   * restricts candidates (for example landmarks of one region).
   */
  resolve(ref: unknown, within?: readonly string[], minScore = 0.5, prefer: readonly string[] = []): string {
    const r = String(ref ?? "").trim();
    if (!r) return "";
    const ok = (id: string) => !within || within.includes(id);
    const known = this.exact(r, within);
    if (known) return known;
    const s = slug(r, "");
    let best = "";
    let bestScore = minScore;
    for (const id of this.ids) {
      if (!ok(id)) continue;
      const sc = Math.max(nearScore(s, id), nearScore(r, this.nameOf.get(id)!));
      if (sc > bestScore || (sc === bestScore && (!best || (prefer.includes(id) && !prefer.includes(best))))) {
        best = id;
        bestScore = sc;
      }
    }
    return best;
  }
}

/**
 * Words that say what a thing is made of, by stem ("wooden" is wood). Two names made of
 * different stuff are different things: "Wooden Pick" is never the Stone Pick, however
 * many words they share.
 */
const MATERIAL: Record<string, string> = {
  wood: "wood", wooden: "wood", stone: "stone", iron: "iron", steel: "steel", crystal: "crystal", gold: "gold", golden: "gold",
  silver: "silver", copper: "copper", bronze: "bronze", bone: "bone", flint: "flint", diamond: "diamond", obsidian: "obsidian",
  brass: "brass", tin: "tin", glass: "glass", leather: "leather",
};

const stems = (x: string) => words(x.replace(/_/g, " ")).map((w) => MATERIAL[w] ?? w);

/**
 * How near a reference is to an entry's id or name for a loose match (an exact id or alias
 * never gets here), 0..1:
 *
 * - word overlap (`similarity`) on stems, so "Wooden Pick" meets "Wood Pick" in full;
 * - 0 when both name a material and the materials differ ("Wooden Pick" and "Stone Pick");
 * - 0.3 less when the reference's last word is a describing word of the entry and not what
 *   the entry is: "stone" is the Grey Stone, not the Stone Pick (a pick made of stone), and
 *   a "boar" is the Tusk Boar before the Boar Rider. It still matches when nothing else does.
 *
 * Without the last two, "stone" and "Wooden Pick" both tied with the Stone Pick, and a tie
 * goes to the first entry: a mission said "Gather 4 Stone Picks" and its "Wooden Pick"
 * became the Stone Pick (issue #25).
 */
export function nearScore(ref: string, entry: string): number {
  const a = stems(ref);
  const b = stems(entry);
  if (!a.length || !b.length) return 0;
  const ma = a.filter((w) => w in MATERIAL_STEMS);
  const mb = b.filter((w) => w in MATERIAL_STEMS);
  if (ma.length && mb.length && !ma.some((w) => mb.includes(w))) return 0;
  let sc = similarity(a.join(" "), b.join(" "));
  const head = a[a.length - 1]!;
  if (head !== b[b.length - 1] && b.slice(0, -1).includes(head)) sc -= 0.3;
  return Math.max(0, sc);
}

const MATERIAL_STEMS: Record<string, true> = Object.fromEntries(Object.values(MATERIAL).map((m) => [m, true]));

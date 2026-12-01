import { similarity, slug } from "../util/text";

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

  /**
   * Resolve a reference. Returns "" when nothing is close enough. `within`
   * restricts candidates (for example landmarks of one region).
   */
  resolve(ref: unknown, within?: readonly string[], minScore = 0.5): string {
    const r = String(ref ?? "").trim();
    if (!r) return "";
    const ok = (id: string) => !within || within.includes(id);
    if (this.nameOf.has(r) && ok(r)) return r;
    const s = slug(r, "");
    for (const key of [r, r.toLowerCase(), s]) {
      const hit = this.alias.get(key);
      if (hit && ok(hit)) return hit;
    }
    let best = "";
    let bestScore = minScore;
    for (const id of this.ids) {
      if (!ok(id)) continue;
      const sc = Math.max(similarity(s, id), similarity(r.toLowerCase(), this.nameOf.get(id)!.toLowerCase()));
      if (sc > bestScore || (sc === bestScore && !best)) {
        best = id;
        bestScore = sc;
      }
    }
    return best;
  }
}

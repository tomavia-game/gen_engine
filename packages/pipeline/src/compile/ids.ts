import { similarity, slug, words } from "../util/text";

export class IdTable {
  readonly ids: string[] = [];
  private readonly alias = new Map<string, string>();
  private readonly nameOf = new Map<string, string>();

  constructor(readonly kind: string) {}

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

const MATERIAL: Record<string, string> = {
  wood: "wood", wooden: "wood", stone: "stone", iron: "iron", steel: "steel", crystal: "crystal", gold: "gold", golden: "gold",
  silver: "silver", copper: "copper", bronze: "bronze", bone: "bone", flint: "flint", diamond: "diamond", obsidian: "obsidian",
  brass: "brass", tin: "tin", glass: "glass", leather: "leather",
};

const stems = (x: string) => words(x.replace(/_/g, " ")).map((w) => MATERIAL[w] ?? w);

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

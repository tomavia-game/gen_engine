/**
 * Art for a revised game: every slot the game already resolved keeps its art; only new
 * slots, and slots of things whose look the revision changed, are resolved anew.
 *
 * A slot is kept, exactly as the published bundle has it (asset, alternates, hue, tint, scale,
 * the url of a sprite generated for this game, and its embedded manifest entries), when the
 * revised game still needs it and asks the same of it: the same search text (look tags, and
 * for items and weapons the name), kind, roles and biome. A region whose palette changed
 * gives its biome's world slots a fresh pick. The title card is always kept.
 *
 * What is new is resolved library first, as a new game's slots are (assets/resolve.ts): offline
 * search, then the small model's pick among each entity slot's shortlist when there is time. No
 * image is generated: a revision costs text calls only. If the library cannot be loaded, the
 * kept slots stand and new slots are left to the runtime's placeholders.
 */
import type { Asset, GameBundle, GameSpec, ResolvedAssets } from "@gen/spec";
import { AssetJob } from "../assets/resolve";
import { allNeeds } from "../assets/offline";
import type { SlotNeed } from "../assets/slots";
import type { Run } from "../stages/context";

export interface RevisedArt {
  spec: GameSpec;
  resolved: ResolvedAssets;
  /** Slots whose art was chosen anew. */
  newSlots: number;
}

/** What a slot asks of its art: two needs with the same signature resolve alike. */
const signature = (n: SlotNeed) => JSON.stringify([n.kind, n.text, n.biome ?? "", n.role ?? "", n.prefer, n.artBiome ?? "", n.place ?? "", n.sameAs ?? ""]);

/** Biomes of regions whose palette or biome changed: their world art is picked again. */
function repainted(before: GameSpec, after: GameSpec): Set<string> {
  const out = new Set<string>();
  for (const r of after.regions) {
    const old = before.regions.find((x) => x.id === r.id);
    if (old && (old.palette !== r.palette || old.biome !== r.biome)) out.add(r.biome);
  }
  return out;
}

/** The slots of `before` the revised game keeps, by key. */
export function keptSlots(before: GameBundle, spec: GameSpec): { kept: ResolvedAssets["slots"]; fresh: SlotNeed[] } {
  const old = before.assets?.slots ?? {};
  const was = new Map(allNeeds(before.spec).needs.map((n) => [n.key, n]));
  const { needs } = allNeeds(spec);
  const repaint = repainted(before.spec, spec);
  const kept: ResolvedAssets["slots"] = {};
  const fresh: SlotNeed[] = [];
  for (const n of needs) {
    const slot = old[n.key];
    const prev = was.get(n.key);
    // A slot the old game resolved, asked of the same way (or one today's code cannot list for the old game: its key alone names it).
    const same = !!slot?.asset && (!prev || signature(prev) === signature(n)) && !(n.world && n.biome && repaint.has(n.biome));
    if (same) kept[n.key] = slot!;
    else fresh.push(n);
  }
  // A portrait follows its character: a character picked anew takes its portrait along.
  for (const n of needs) {
    if (n.sameAs && kept[n.key] && fresh.some((f) => f.key === n.sameAs)) {
      delete kept[n.key];
      fresh.push(n);
    }
  }
  if (old.titlecard?.asset) kept.titlecard = old.titlecard;
  // State slots (stream B, "<base>#<state>": a wreck, a lit torch) follow their base sprite: kept while it is.
  for (const [k, v] of Object.entries(old)) {
    const i = k.indexOf("#");
    if (i > 0 && kept[k.slice(0, i)] && !(k in kept)) kept[k] = v;
  }
  return { kept, fresh };
}

/**
 * The seam for stream B's state slots: once `resolveStateSlots(spec, manifest, slots)` exists in
 * assets/states.ts (pure, idempotent), call it here on the final slots. This base has no state
 * resolution, so the slots are returned as they are (kept state slots included).
 */
function stateSlots(_spec: GameSpec, slots: ResolvedAssets["slots"]): ResolvedAssets["slots"] {
  return slots;
}

export async function reviseAssets(run: Run, before: GameBundle, spec: GameSpec): Promise<RevisedArt> {
  const { kept, fresh } = keptSlots(before, spec);
  const job = new AssetJob(run);
  job.keep(kept);
  if (fresh.length) {
    void job.loadLibrary();
    // Matching only: no custom sprites and no title card in a revision.
    job.startEarly(spec, { sprites: false });
  }
  const fin = await job.finish(spec);
  const slots: ResolvedAssets["slots"] = stateSlots(spec, { ...fin.resolved.slots, ...kept });
  // Manifest entries of kept slots exactly as the bundle embedded them (they may be gone from today's library,
  // or be this game's own sprites); new slots bring theirs from the library.
  const embedded: Record<string, Asset> = {};
  for (const s of Object.values(kept)) {
    for (const id of [s.asset, ...(s.alts ?? [])]) {
      const a = before.assets.assets?.[id];
      if (a) embedded[id] = a;
    }
  }
  const resolved: ResolvedAssets = { base: fin.resolved.base || before.assets?.base, slots, assets: { ...fin.resolved.assets, ...embedded } };
  const newSlots = Object.keys(slots).filter((k) => !(k in kept)).length;
  // finish() wrote the slots it knew into the spec's look refs; the title card is a kept slot it did not see.
  const out: GameSpec = { ...fin.spec, look: { ...fin.spec.look, ...(kept.titlecard?.asset ? { titleCard: kept.titlecard.asset } : before.spec.look.titleCard ? { titleCard: before.spec.look.titleCard } : {}) } };
  return { spec: out, resolved, newSlots };
}

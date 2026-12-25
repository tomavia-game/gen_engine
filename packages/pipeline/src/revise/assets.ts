import type { Asset, GameBundle, GameSpec, ResolvedAssets } from "@gen/spec";
import { AssetJob } from "../assets/resolve";
import { allNeeds } from "../assets/offline";
import { drawingSubjects } from "../drawings/subjects";
import type { SlotNeed } from "../assets/slots";
import type { Run } from "../stages/context";

export interface RevisedArt {
  spec: GameSpec;
  resolved: ResolvedAssets;
  newSlots: number;
}

const signature = (n: SlotNeed) => JSON.stringify([n.kind, n.text, n.biome ?? "", n.role ?? "", n.prefer, n.artBiome ?? "", n.place ?? "", n.sameAs ?? ""]);

function repainted(before: GameSpec, after: GameSpec): Set<string> {
  const out = new Set<string>();
  for (const r of after.regions) {
    const old = before.regions.find((x) => x.id === r.id);
    if (old && (old.palette !== r.palette || old.biome !== r.biome)) out.add(r.biome);
  }
  return out;
}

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
    const same = !!slot?.asset && (!prev || signature(prev) === signature(n)) && !(n.world && n.biome && repaint.has(n.biome));
    if (same) kept[n.key] = slot!;
    else fresh.push(n);
  }
  for (const n of needs) {
    if (n.sameAs && kept[n.key] && fresh.some((f) => f.key === n.sameAs)) {
      delete kept[n.key];
      fresh.push(n);
    }
  }
  if (old.titlecard?.asset) kept.titlecard = old.titlecard;
  for (const [k, v] of Object.entries(old)) {
    const i = k.indexOf("#");
    if (i > 0 && kept[k.slice(0, i)] && !(k in kept)) kept[k] = v;
  }
  return { kept, fresh };
}

function stateSlots(_spec: GameSpec, slots: ResolvedAssets["slots"]): ResolvedAssets["slots"] {
  return slots;
}

export function keptDrawings(before: GameBundle, spec: GameSpec): ResolvedAssets["drawings"] {
  const had = before.assets?.drawings;
  if (!had) return undefined;
  const was = new Map(drawingSubjects(before.spec, Infinity).map((s) => [s.ref, s.what]));
  const now = new Map(drawingSubjects(spec, Infinity).map((s) => [s.ref, s.what]));
  return Object.fromEntries(Object.entries(had).filter(([ref]) => now.has(ref) && now.get(ref) === was.get(ref)));
}

export async function reviseAssets(run: Run, before: GameBundle, spec: GameSpec): Promise<RevisedArt> {
  const { kept, fresh } = keptSlots(before, spec);
  const job = new AssetJob(run);
  job.keep(kept);
  if (fresh.length) {
    void job.loadLibrary();
    job.startEarly(spec, { sprites: false });
  }
  const fin = await job.finish(spec);
  const slots: ResolvedAssets["slots"] = stateSlots(spec, { ...fin.resolved.slots, ...kept });
  const embedded: Record<string, Asset> = {};
  for (const s of Object.values(kept)) {
    for (const id of [s.asset, ...(s.alts ?? [])]) {
      const a = before.assets.assets?.[id];
      if (a) embedded[id] = a;
    }
  }
  const drawings = keptDrawings(before, spec);
  const resolved: ResolvedAssets = { base: fin.resolved.base || before.assets?.base, slots, assets: { ...fin.resolved.assets, ...embedded }, ...(drawings ? { drawings } : {}) };
  const newSlots = Object.keys(slots).filter((k) => !(k in kept)).length;
  const out: GameSpec = { ...fin.spec, look: { ...fin.spec.look, ...(kept.titlecard?.asset ? { titleCard: kept.titlecard.asset } : before.spec.look.titleCard ? { titleCard: before.spec.look.titleCard } : {}) } };
  return { spec: out, resolved, newSlots };
}

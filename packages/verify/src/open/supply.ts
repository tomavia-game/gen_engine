import { BLOCKS, OPEN, openTables, type GameSpec, type Recipe } from "@gen/spec";

export const DISTRICT_WEIGHT = { S: 1, M: 1.6, L: 2.4 } as const;
export const BORDER = 4;
export const FREE_SHARE: Record<string, number> = {
  downtown: 0.1, residential: 0.25, industrial: 0.2, harbor: 0.2, oldtown: 0.15, park: 0.5, village: 0.5,
  farmland: 0.6, wilds: 0.7, highlands: 0.55, wasteland: 0.7, shore: 0.5,
};
export const WATER_SHARE: Record<string, number> = { none: 0, river: 0.08, lake: 0.12, coast: 0.15 };
export const SUPPLY_FACTOR = 3;

export interface SupplyRow {
  item: string;
  supply: number;
  demand: number;
  blocks: string[];
  short: boolean;
}

export function districtFreeTiles(spec: GameSpec): Map<string, number> {
  const out = new Map<string, number>();
  const districts = spec.regions.filter((r) => r.layout === "top_open");
  if (!spec.open || !districts.length) return out;
  const side = OPEN.size[spec.open.size] - 2 * BORDER;
  const total = districts.reduce((a, r) => a + DISTRICT_WEIGHT[r.size], 0);
  for (const r of districts) {
    const area = (side * side * DISTRICT_WEIGHT[r.size]) / total;
    const style = r.district?.style ?? "wilds";
    const free = Math.max(0, (FREE_SHARE[style] ?? 0.5) - (WATER_SHARE[r.district?.water ?? "none"] ?? 0));
    out.set(r.id, Math.floor(area * free));
  }
  return out;
}

export function naturalSupply(spec: GameSpec): Map<string, { n: number; blocks: { id: string; n: number }[] }> {
  const free = districtFreeTiles(spec);
  const out = new Map<string, { n: number; blocks: { id: string; n: number }[] }>();
  for (const b of openTables(spec).blocks) {
    if (b.abundance <= 0) continue;
    const regions = b.regions.length ? b.regions : [...free.keys()];
    const count = regions.reduce((a, r) => a + (free.get(r) ?? 0), 0) * BLOCKS.density[Math.min(5, b.abundance)]!;
    for (const d of b.drops) {
      const row = out.get(d.item) ?? { n: 0, blocks: [] };
      row.n += count * d.n;
      row.blocks.push({ id: b.id, n: count * d.n });
      out.set(d.item, row);
    }
  }
  for (const row of out.values()) { row.n = Math.floor(row.n); row.blocks.sort((a, b) => b.n - a.n); }
  return out;
}

export function supplyDemand(spec: GameSpec): Map<string, number> {
  const t = openTables(spec);
  const byOutput = new Map<string, Recipe>();
  for (const r of t.recipes) if (!byOutput.has(r.item)) byOutput.set(r.item, r);
  const demand = new Map<string, number>();
  const add = (item: string, n: number, depth = 0): void => {
    const r = byOutput.get(item);
    if (!r || depth > 8) { demand.set(item, (demand.get(item) ?? 0) + n); return; }
    const crafts = Math.ceil(n / r.n);
    for (const x of r.inputs) add(x.item, crafts * x.n, depth + 1);
  };
  const blockItem = (id: string) => t.blocks.find((b) => b.id === id)?.item ?? "";
  for (const q of spec.quests) for (const st of q.stages) {
    const o = st.objective;
    if (o.type === "gather" || o.type === "collect") demand.set(o.ref, (demand.get(o.ref) ?? 0) + o.n);
    else if (o.type === "craft") add(o.ref, o.n);
    else if (o.type === "build" && blockItem(o.ref)) add(blockItem(o.ref), o.n);
  }
  for (const it of spec.items) if (it.kind === "tool") add(it.id, 1);
  for (const b of t.blocks) if (b.kind === "station" && b.item) add(b.item, 1);
  for (const r of spec.regions) for (const c of r.connections) if (c.gate && (c.gate.kind === "key" || c.gate.kind === "items")) add(c.gate.ref, Math.max(1, c.gate.n));
  return demand;
}

export function supplyEstimate(spec: GameSpec): SupplyRow[] {
  const supply = naturalSupply(spec);
  const demand = supplyDemand(spec);
  const rows: SupplyRow[] = [];
  for (const [item, need] of demand) {
    const s = supply.get(item);
    if (!s || need <= 0) continue;
    rows.push({ item, supply: s.n, demand: need, blocks: s.blocks.map((b) => b.id), short: s.n < SUPPLY_FACTOR * need });
  }
  return rows.sort((a, b) => a.item.localeCompare(b.item));
}

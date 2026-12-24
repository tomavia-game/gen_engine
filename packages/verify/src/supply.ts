import type { GameSpec, Item } from "@gen/spec";
import { forEachActionList } from "./view";
import { openEnemies, openRenewable } from "./open/presence";

export const GIVING_OBJECTS = new Set(["chest", "pickup", "breakable"]);

const SECRET_PREFS: Item["kind"][] = ["collectible", "currency", "heal", "upgrade", "consumable"];
const TREASURE_PREFS: Item["kind"][] = ["upgrade", "heal", "consumable", "collectible", "currency"];

const firstKind = (spec: GameSpec, prefs: Item["kind"][]) => prefs.find((k) => spec.items.some((i) => i.kind === k));

export function scatterRegions(spec: GameSpec): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const addItem = (id: string, region: string) => {
    const set = out.get(id) ?? new Set<string>();
    set.add(region);
    out.set(id, set);
  };
  const addKind = (k: Item["kind"] | undefined, region: string) => { if (k) for (const i of spec.items) if (i.kind === k) addItem(i.id, region); };
  const ids = new Set(spec.items.map((i) => i.id));
  const secretKind = firstKind(spec, SECRET_PREFS);
  const treasureKind = firstKind(spec, TREASURE_PREFS);
  const trail = spec.meta.view === "side" ? (spec.items.find((i) => i.kind === "currency") ?? spec.items.find((i) => i.kind === "collectible")) : undefined;
  for (const r of spec.regions) {
    if (r.beats.some((b) => b.beat === "secret" || b.beat === "maze") || r.layout === "top_dungeon" || r.layout === "side_hub") addKind(secretKind, r.id);
    if (r.beats.some((b) => (b.beat === "treasure" && !ids.has(b.ref)) || b.beat === "choice")) addKind(treasureKind, r.id);
    if (trail) addItem(trail.id, r.id);
  }
  for (const [id, regions] of exploreScatter(spec)) for (const r of regions) addItem(id, r);
  return out;
}

export function exploreScatter(spec: GameSpec): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const ex = spec.open?.explore;
  if (!ex) return out;
  const districts = spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id);
  const ids = new Set(spec.items.map((i) => i.id));
  const hides = ex.secrets > 0 || ex.interiors > 0;
  if (ex.secrets > 0 && ids.has(ex.collectible)) out.set(ex.collectible, districts);
  if (hides) {
    for (const it of spec.items) if (it.kind === "note" && it.id !== ex.collectible) out.set(it.id, districts);
    for (const id of ex.loot) if (ids.has(id)) out.set(id, districts);
  }
  return out;
}

export function scatteredItems(spec: GameSpec): Set<string> {
  return new Set(scatterRegions(spec).keys());
}

export interface Supply {
  sources: number;
  finite: number;
  renewable: boolean;
  scatter: boolean;
}

function presentEnemies(spec: GameSpec): Set<string> {
  const used = new Set<string>();
  for (const r of spec.regions) for (const e of r.enemies) used.add(e.enemy);
  for (let i = 0; i < 3; i++) for (const e of spec.enemies) if (e.minion && used.has(e.id)) used.add(e.minion);
  for (const b of spec.bosses) for (const p of b.phases) for (const a of p.attacks) if (a.minion) used.add(a.minion);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "spawn_enemy") used.add(a.ref); }));
  for (const e of openEnemies(spec)) used.add(e);
  return used;
}

export function staticSupply(spec: GameSpec, item: string, scattered = scatteredItems(spec)): Supply {
  let sources = 0;
  let finite = 0;
  let renewable = false;
  const bump = (n: number) => { sources++; finite += n; };
  for (const it of spec.player.items) if (it.item === item) bump(it.n);
  for (const r of spec.regions) for (const b of r.beats) if (b.beat === "treasure" && b.ref === item) bump(1);
  for (const o of spec.objects) if (o.item === item && GIVING_OBJECTS.has(o.type)) bump(1);
  for (const b of spec.bosses) for (const d of b.drops) if (d.item === item && d.chance >= 1) bump(1);
  const used = presentEnemies(spec);
  for (const e of spec.enemies) for (const d of e.drops) if (d.item === item && d.chance > 0 && used.has(e.id)) { sources++; renewable = true; }
  for (const n of spec.npcs) for (const s of n.shop) if (s.item === item) { sources++; renewable = true; }
  forEachActionList(spec, (arr, path) => (arr as { do: string; ref: string; n?: number }[]).forEach((a) => {
    if ((a.do === "give_item" || a.do === "spawn_item") && a.ref === item) {
      bump(Math.max(1, a.n ?? 1));
      const m = /^rules\[(\d+)\]/.exec(path);
      if (m && spec.rules[Number(m[1])]!.once === false) renewable = true;
    }
  }));
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if (st.do === "give_item" && st.ref === item) { sources++; renewable = true; }
  const open = openRenewable(spec, item);
  if (open) { sources += open; renewable = true; }
  const scatter = scattered.has(item);
  if (scatter) sources++;
  return { sources, finite, renewable, scatter };
}

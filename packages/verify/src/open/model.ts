/**
 * The open-world part of the progression model (docs/OPENWORLD.md, "Progression solver").
 *
 * Built once per spec with `open`; `buildModel` hangs it on `Model.open`. It turns the
 * open tables into what the search needs: tool items and their tiers, natural mining
 * sources, recipes by output, mission metadata with where each mission is offered, the
 * vehicles the player can come by, and the factions whose reputation matters.
 *
 * Modelling assumptions (the search and the explainer rely on them):
 * - Districts are regions as before; their beats never block (an open area has no order),
 *   so everything in a reached district is reachable.
 * - A natural block is a source of its drops in every reached district it grows in (no
 *   regions means every district) once the player holds a tool of its kind at its tier
 *   (tier 0 needs no tool). Natural resources are renewable: abundance is checked
 *   separately by the supply estimate, so the search never counts them.
 * - A crafted item is renewable when all its inputs are; otherwise crafting consumes the
 *   inputs and is a choice. A station is usable when its block's placing item is held
 *   (the player can place it at home) or the block grows in a reached district.
 * - Missions are offered while their requirements hold, at a giver or place the player
 *   has reached. Play keeps one mission active at a time, but abandoning is always
 *   possible, so every order of missions is playable; the search lets accepted missions
 *   run side by side instead of modelling abandon (the same orders, far fewer states).
 * - Finishing a gather stage leaves the item in hand (renewable), finishing a craft stage
 *   the crafted item.
 * - Money from missions is the reward tier in ECONOMY; a repeatable activity with a
 *   reward makes money renewable once done.
 * - Reputation is tracked only for factions some gate, condition or trigger reads.
 */
import {
  ECONOMY, FACTION, type Block, type GameSpec, type Gate, type Mission, type Recipe, type Vehicle,
} from "@gen/spec";
import { wildMines } from "./wild";

export interface MineSource {
  block: string;
  index: number;
  /** Districts it grows in. */
  regions: string[];
  tool: string;
  tier: number;
  drops: { item: string; n: number }[];
}

export interface MissionInfo {
  quest: string;
  index: number;
  mission: Mission;
  /** Region where the mission is offered ("" when the giver or place is unknown). */
  region: string;
}

export interface OpenModel {
  districts: Set<string>;
  currency: string;
  /** Value of one currency item, to turn money into item counts. */
  currencyValue: number;
  /** Tool item id to its kind and tier. */
  tools: Map<string, { kind: string; tier: number }>;
  /** Vehicle-ownership item id to vehicle id. */
  vehicleItems: Map<string, string>;
  /** Blueprint item id to recipe id. */
  blueprints: Map<string, string>;
  blocks: Map<string, Block>;
  mines: MineSource[];
  recipes: Map<string, Recipe>;
  /** Item id to the recipes that make it. */
  recipesFor: Map<string, Recipe[]>;
  missions: Map<string, MissionInfo>;
  vehicles: Map<string, Vehicle>;
  /** Vehicles that stand parked or drive in traffic, by district. */
  ambientVehicles: Map<string, string[]>;
  startVehicle: string;
  /** A law faction answers crimes (escape objectives and wanted triggers make sense). */
  wanted: boolean;
  /** Starting reputation of tracked factions. */
  repStart: Map<string, number>;
  /** Enemies met in a district besides its mix: faction members on their turf. */
  districtFoes: Map<string, string[]>;
  /** Enemies the law sends when wanted. */
  lawFoes: string[];
}

const ATTITUDE = { hostile: -50, neutral: 0, friendly: 50 } as const;

/** Reputation points of a tier -3..3. */
export const repPoints = (tier: number): number =>
  tier === 0 ? 0 : Math.sign(tier) * FACTION.repTier[Math.min(3, Math.abs(tier)) - 1]!;

/** Money of a reward tier 0..5. */
export const rewardMoney = (tier: number): number => ECONOMY.reward[Math.max(0, Math.min(5, Math.abs(tier)))]! * Math.sign(tier || 1);

export const isDistrict = (r: { layout: string }) => r.layout === "top_open";

export function buildOpenModel(spec: GameSpec): OpenModel | undefined {
  if (!spec.open) return undefined;
  const districts = new Set(spec.regions.filter(isDistrict).map((r) => r.id));
  const currency = spec.progression.currency;
  const cur = spec.items.find((i) => i.id === currency);
  const tools = new Map<string, { kind: string; tier: number }>();
  const vehicleItems = new Map<string, string>();
  const blueprints = new Map<string, string>();
  for (const it of spec.items) {
    if (it.kind === "tool" && it.ref) tools.set(it.id, { kind: it.ref, tier: Math.max(0, Math.round(it.n)) });
    if (it.kind === "vehicle" && it.ref) vehicleItems.set(it.id, it.ref);
    if (it.kind === "blueprint" && it.ref) blueprints.set(it.id, it.ref);
  }
  const blocks = new Map((spec.blocks ?? []).map((b) => [b.id, b] as const));
  const mines: MineSource[] = [];
  (spec.blocks ?? []).forEach((b, index) => {
    if (b.abundance <= 0 || !b.drops.length) return;
    const regions = b.regions.length ? b.regions.filter((r) => districts.has(r)) : [...districts];
    mines.push({ block: b.id, index, regions, tool: b.tool, tier: b.tier, drops: b.drops });
  });
  mines.push(...wildMines(spec, districts));
  const recipes = new Map((spec.recipes ?? []).map((r) => [r.id, r] as const));
  const recipesFor = new Map<string, Recipe[]>();
  for (const r of recipes.values()) recipesFor.set(r.item, [...(recipesFor.get(r.item) ?? []), r]);

  const npcRegion = new Map(spec.npcs.map((n) => [n.id, n.region] as const));
  const landmarkRegion = new Map<string, string>();
  for (const r of spec.regions) for (const l of r.landmarks) if (!landmarkRegion.has(l.id)) landmarkRegion.set(l.id, r.id);
  const missions = new Map<string, MissionInfo>();
  spec.quests.forEach((q, index) => {
    if (!q.mission) return;
    const m = q.mission;
    const region = (m.giver && npcRegion.get(m.giver)) || (m.at && landmarkRegion.get(m.at)) || "";
    missions.set(q.id, { quest: q.id, index, mission: m, region });
  });

  const vehicles = new Map((spec.vehicles ?? []).map((v) => [v.id, v] as const));
  const ambientVehicles = new Map<string, string[]>();
  for (const r of spec.regions) {
    if (!isDistrict(r) || !(r.district?.traffic ?? 0)) continue;
    const here = [...vehicles.values()].filter((v) => v.traffic > 0 && (!v.regions.length || v.regions.includes(r.id))).map((v) => v.id);
    if (here.length) ambientVehicles.set(r.id, here);
  }

  const factions = spec.factions ?? [];
  const law = factions.find((f) => f.id === spec.open!.wanted.faction && f.kind === "law");
  const tracked = new Set<string>();
  const trackGate = (g: Gate) => { if (g.kind === "rep") tracked.add(g.ref); };
  for (const r of spec.regions) for (const c of r.connections) if (c.gate) trackGate(c.gate);
  for (const o of spec.objects) if (o.gate) trackGate(o.gate);
  for (const q of spec.quests) for (const g of q.mission?.requires ?? []) trackGate(g);
  for (const r of spec.rules) {
    if (r.on === "rep_reached") tracked.add(r.ref);
    for (const c of r.if) if (c.test === "rep") tracked.add(c.ref);
  }
  for (const d of spec.dialogues) {
    for (const st of d.starts) for (const c of st.if) if (c.test === "rep") tracked.add(c.ref);
    for (const n of d.nodes) for (const ch of n.choices) for (const c of ch.if) if (c.test === "rep") tracked.add(c.ref);
  }
  const repStart = new Map<string, number>();
  for (const f of factions) if (tracked.has(f.id)) repStart.set(f.id, ATTITUDE[f.attitude]);

  const districtFoes = new Map<string, string[]>();
  for (const f of factions) {
    if (f.kind === "law") continue;
    for (const t of f.turf) if (districts.has(t)) districtFoes.set(t, [...(districtFoes.get(t) ?? []), ...f.members]);
  }
  const lawFoes = law ? [...new Set([...law.ranks.map((r) => r.enemy), ...law.members])] : [];

  return {
    districts, currency, currencyValue: cur && cur.n > 0 ? cur.n : 1, tools, vehicleItems, blueprints, blocks, mines,
    recipes, recipesFor, missions, vehicles, ambientVehicles, startVehicle: spec.open.startVehicle, wanted: !!law,
    repStart, districtFoes, lawFoes,
  };
}

import { isOpenWorld, type Area, type BuiltWorld, type GameSpec } from "@gen/spec";
import { areaInfo, type LayoutFn } from "./layout";
import { paymentFaults } from "./check/paid";
import { paymentId } from "./paid";
import { planWorld, type WorldPlan } from "./plan";
import { Rng, hashSeed } from "./rng";
import { buildSideLinear } from "./side/linear";
import { buildSideVertical } from "./side/vertical";
import { buildSideHub } from "./side/hub";
import { buildSideArena } from "./side/arena";
import { buildTopDungeon } from "./top/dungeon";
import { buildTopOverworld } from "./top/overworld";
import { buildTopArena } from "./top/arena";
import { buildTopChambers } from "./top/chambers";
import { buildTopTown } from "./top/town";
import { buildOpenWorld } from "./open";
import { settlePushBlocks } from "./top/push";
import { peopleSeen, showPeople } from "./top/people";
import { buildTopInterior, roomPeopleSeen } from "./open/interior";
import { keepOneCopy } from "./single";
import { worldMechanicsOf } from "./mechanics/systems";
import "./mechanics/register";

export const GENERATORS: Record<string, LayoutFn> = {
  side_linear: buildSideLinear,
  side_vertical: buildSideVertical,
  side_hub: buildSideHub,
  side_arena: buildSideArena,
  top_dungeon: buildTopDungeon,
  top_overworld: buildTopOverworld,
  top_arena: buildTopArena,
  top_chambers: buildTopChambers,
  top_town: buildTopTown,
  top_interior: buildTopInterior,
};

const FALLBACK = { side: "side_linear", top: "top_overworld" } as const;

export function buildWorld(spec: GameSpec, seed: number = spec.meta.seed): BuiltWorld {
  if (isOpenWorld(spec) && spec.regions.some((r) => r.layout === "top_open")) return buildOpen(spec, seed);
  const dropped = new Set<string>();
  for (;;) {
    const plan = planWorld(spec, dropped);
    const built = buildRegions(spec, seed, plan);
    const faults = paymentFaults(spec, built, plan.payments);
    if (!faults.length) return built;
    for (const f of faults) dropped.add(paymentId(f.payment));
  }
}

function buildRegions(spec: GameSpec, seed: number, world: WorldPlan): BuiltWorld {
  const areas: Record<string, Area> = {};
  const view = spec.meta.view;
  const mechanics = worldMechanicsOf(spec);
  for (const plan of world.ordered) {
    const region = plan.region;
    const layout = region.layout.startsWith(view + "_") && GENERATORS[region.layout] ? region.layout : FALLBACK[view];
    const info = { ...areaInfo(spec, plan), layout };
    const rng = new Rng(hashSeed(seed >>> 0, "region", region.id));
    let area = GENERATORS[layout]!({ spec, world, plan, rng, info });
    if (peopleSeen(spec)) showPeople(area, spec);
    settlePushBlocks(area, spec);
    for (const m of mechanics) area = m.area?.(area, { spec, world, plan, rng: new Rng(hashSeed(seed >>> 0, m.id, region.id)) }) ?? area;
    ensureAnchors(area, plan.incoming, plan.from, region.id === world.ordered[0]!.region.id);
    areas[region.id] = area;
  }
  const built: BuiltWorld = { seed, areas, startArea: world.ordered[0]!.region.id, startAnchor: "start" };
  keepOneCopy(spec, built);
  for (const m of mechanics) m.world?.(built, spec, seed);
  return built;
}

function buildOpen(spec: GameSpec, seed: number): BuiltWorld {
  const world = planWorld(spec);
  const res = buildOpenWorld(spec, seed, world);
  const areas: Record<string, Area> = { open: res.open };
  const mechanics = worldMechanicsOf(spec);
  for (const a of res.interiors) areas[a.id] = a;
  const districts = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  for (const plan of world.ordered) {
    const region = plan.region;
    if (districts.has(region.id)) continue;
    const layout = region.layout.startsWith("top_") && GENERATORS[region.layout] ? region.layout : FALLBACK.top;
    const info = { ...areaInfo(spec, plan), layout };
    const rng = new Rng(hashSeed(seed >>> 0, "region", region.id));
    let area = GENERATORS[layout]!({ spec, world, plan, rng, info });
    if (roomPeopleSeen(spec)) showPeople(area, spec);
    settlePushBlocks(area, spec);
    for (const m of mechanics) area = m.area?.(area, { spec, world, plan, rng: new Rng(hashSeed(seed >>> 0, m.id, region.id)) }) ?? area;
    ensureAnchors(area, plan.incoming, plan.from, false);
    let joined = false;
    for (const e of area.exits) {
      if (!districts.has(e.toArea)) continue;
      const to = area.anchors[`to:${e.toArea}`];
      if (to && !area.anchors["to:open"]) area.anchors["to:open"] = { ...to };
      if (!area.anchors["from:open"]) area.anchors["from:open"] = { ...(area.anchors[`from:${e.toArea}`] ?? to ?? area.route[0] ?? { x: 2, y: 2 }) };
      e.toArea = "open";
      e.id = "to_open";
      joined = true;
    }
    if (joined || [plan.from, ...plan.incoming].some((r) => districts.has(r))) area.parent = "open";
    areas[region.id] = area;
  }
  const built: BuiltWorld = { seed, areas, startArea: "open", startAnchor: "start", blocks: res.blocks };
  for (const m of mechanics) m.world?.(built, spec, seed);
  return built;
}

function ensureAnchors(area: Area, incoming: string[], from: string, isStart: boolean) {
  const fallback = area.anchors.start ?? Object.entries(area.anchors).find(([k]) => k.startsWith("from:"))?.[1] ?? area.route[0] ?? { x: 2, y: 2 };
  if (isStart && !area.anchors.start) area.anchors.start = { ...fallback };
  for (const r of [...incoming, ...(from ? [from] : [])]) if (!area.anchors[`from:${r}`]) area.anchors[`from:${r}`] = { ...fallback };
}

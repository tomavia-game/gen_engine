/**
 * The open world's map: which regions are districts, their district settings,
 * points of interest on landmarks, the home landmark, and the `open` block
 * (docs/OPENWORLD.md, "What compile fills in").
 */
import { DISTRICT_STYLES, POI_KINDS, ids, type District, type GameSpec, type Landmark, type OpenWorld, type Region } from "@gen/spec";
import type { Ctx } from "../logic";
import { bool, clamp, int, num, slug, str } from "../../util/text";
import { list, type OpenCtx, type Rec } from "./context";

/** Layouts that stay separate small areas in an open world; every other top layout is a district. */
const SPECIAL = new Set(["top_dungeon", "top_arena", "top_interior", "top_chambers"]);

/** The layout a region gets in an open world. The start region is always a district. */
export function openLayout(layout: string, isStart: boolean): string {
  if (isStart) return "top_open";
  return SPECIAL.has(layout) ? layout : "top_open";
}

const STYLE_BY_BIOME: Record<string, District["style"]> = {
  city: "oldtown", downtown: "downtown", suburbs: "residential", harbor: "harbor", factory: "industrial", village: "village",
  farm: "farmland", meadow: "wilds", forest: "wilds", autumn_woods: "wilds", jungle: "wilds", swamp: "wilds", snow: "wilds",
  mountain: "highlands", cave: "highlands", crystal_cave: "highlands", volcano: "wasteland", desert: "wasteland", ruins: "wasteland",
  beach: "shore", underwater: "shore", haunted: "wilds", castle: "oldtown", temple: "oldtown",
};
const URBAN = new Set(["downtown", "residential", "industrial", "harbor", "oldtown", "park", "village"]);

/** District settings for a region: the brief-open record for it, else defaults by biome and family. */
export function districtFor(oc: OpenCtx, ctx: Ctx, region: { id: string; name: string; biome: string; difficulty: number }, isStart: boolean): District {
  const rec = list(oc.briefOpen.districts).find((d) => ctx.t.region.resolve(d.region) === region.id) ?? ({} as Rec);
  const styles: string[] = ids(DISTRICT_STYLES);
  const s = slug(rec.style, "");
  const style = (styles.includes(s) ? s : STYLE_BY_BIOME[region.biome] ?? (oc.family === "city" ? "downtown" : "wilds")) as District["style"];
  const urban = URBAN.has(style) && oc.family !== "survival";
  const water = str(rec.water);
  const out: District = {
    style,
    density: int(rec.density, style === "downtown" ? 5 : urban ? 3 : 3, 1, 5),
    traffic: int(rec.traffic, urban ? (style === "downtown" ? 4 : 2) : 0, 0, 5),
    peds: int(rec.peds, urban ? (style === "downtown" ? 4 : 2) : 0, 0, 5),
    water: (["none", "river", "lake", "coast"].includes(water) ? water : style === "harbor" || style === "shore" ? "coast" : "none") as District["water"],
    safe: rec.safe === undefined ? isStart && oc.family === "survival" : bool(rec.safe),
    turf: ctx.t.faction.resolve(rec.turf),
  };
  if (oc.family === "survival") (out.traffic = 0), (out.peds = 0);
  return out;
}

const POI_WORDS: [RegExp, string][] = [
  [/safe ?house|hideout|loft|apartment|flat\b/i, "safehouse"], [/garage|body shop|chop shop/i, "garage"], [/arm(o|ou)ry|gun|weapon/i, "armory"],
  [/clinic|hospital|infirmary|healer/i, "clinic"], [/police|station|precinct|barracks|watch house/i, "station"], [/race|start line|track/i, "race_start"],
  [/bar\b|diner|club|cafe|café|tavern|inn\b|pub\b|hall\b|depot|hangout/i, "hangout"], [/shop|store|market|stall|trader/i, "shop"],
  [/camp\b|outpost/i, "camp"], [/cave|mine|delve|tunnel|grotto/i, "cave"], [/ruin|shrine|temple|tomb/i, "ruin"],
  [/tower|lighthouse|spire|lookout|cairn|peak/i, "tower"], [/dock|pier|harbou?r|wharf|jetty/i, "dock"], [/workshop|forge|smithy/i, "workshop"],
  [/lair|throne|gate\b/i, "lair"], [/clearing|home|homestead|cabin|hut/i, "home"],
];

/** Point-of-interest kind and interior flag for a landmark of a district. */
export function placeFor(oc: OpenCtx, ctx: Ctx, l: { id: string; name: string; tags: string }): { poi: Landmark["poi"]; interior: boolean } {
  const rec = list(oc.briefOpen.places).find((p) => ctx.t.landmark.resolve(p.landmark) === l.id);
  const kinds: string[] = ids(POI_KINDS);
  const p = str(rec?.poi).trim() ? slug(rec?.poi, "") : "";
  // A place written with no kind is a set piece without a map icon.
  if (rec && !p) return { poi: undefined, interior: bool(rec.interior) };
  let poi = kinds.includes(p) ? p : "";
  if (!poi) poi = POI_WORDS.find(([re]) => re.test(`${l.name} ${l.tags}`))?.[1] ?? "landmark";
  if (poi === "home" && oc.family !== "survival") poi = "safehouse";
  if (poi === "safehouse" && oc.family === "survival") poi = "home";
  return { poi: poi as Landmark["poi"], interior: rec ? bool(rec.interior) : false };
}

/**
 * The home landmark: the one brief-open names, else a safehouse or home point
 * of interest in the start district, else one created there.
 */
export function ensureHome(oc: OpenCtx, ctx: Ctx, regions: Region[], start: string, fix: (m: string) => void): string {
  const want = oc.family === "survival" ? "home" : "safehouse";
  const startRegion = regions.find((r) => r.id === start)!;
  const named = ctx.t.landmark.resolve(oc.briefOpen.home, startRegion.landmarks.map((l) => l.id));
  const found = named || startRegion.landmarks.find((l) => l.poi === want)?.id || startRegion.landmarks.find((l) => l.poi === "safehouse" || l.poi === "home")?.id || "";
  if (found) {
    const l = startRegion.landmarks.find((x) => x.id === found)!;
    if (l.poi !== want) l.poi = want;
    return found;
  }
  const name = oc.family === "survival" ? "Home Clearing" : "Safehouse";
  const id = ctx.t.landmark.add(slug(name), name);
  startRegion.landmarks.unshift({ id, name, tags: oc.family === "survival" ? "sunny clearing with a ring of stones" : "narrow building with a green door", poi: want, ...(oc.family === "survival" ? {} : { interior: true }) });
  fix(`open world: no home landmark in ${start}; added ${id}`);
  return id;
}

/** Kinds a modest starting ride may be, most fitting first (a scooter in a city, a horse in a kingdom). */
const START_KINDS: string[] = ["bike", "mount", "car", "boat", "hover"];

/** The `open` block. */
export function openBlock(oc: OpenCtx, ctx: Ctx, spec: Pick<GameSpec, "vehicles" | "factions">, home: string): OpenWorld {
  const bo = oc.briefOpen;
  const city = oc.family === "city" || oc.family === "both";
  const survival = oc.family === "survival";
  const size = ["S", "M", "L"].includes(str(bo.size)) ? (str(bo.size) as OpenWorld["size"]) : "M";
  const factions = spec.factions ?? [];
  const law = ctx.t.faction.resolve(bo.law, factions.filter((f) => f.kind === "law").map((f) => f.id)) || factions.find((f) => f.kind === "law")?.id || "";
  const vehicles = spec.vehicles ?? [];
  // An explicit "" means no starting vehicle; a missing or unresolvable name gets the most modest ride.
  const modest = () =>
    city || oc.family === "core"
      ? [...vehicles].filter((v) => !v.siren && START_KINDS.includes(v.kind)).sort((a, b) => START_KINDS.indexOf(a.kind) - START_KINDS.indexOf(b.kind) || a.speed - b.speed || a.price - b.price)[0]?.id ?? ""
      : "";
  const startVehicle = bo.startVehicle === "" ? "" : ctx.t.vehicle.resolve(bo.startVehicle) || modest();
  return {
    family: oc.family,
    size,
    home,
    clock: {
      dayLength: int(bo.dayLength, survival ? 2 : 3, 1, 5),
      startHour: clamp(Math.round(num(bo.startHour, survival ? 7 : city ? 17 : 9)), 0, 23),
      nights: int(bo.nights, survival ? 3 : 0, 0, 5),
      sleep: true,
    },
    wanted: { faction: law, max: int(bo.maxStars, 5, 1, 5), heat: int(bo.heat, 3, 1, 5) },
    arsenal: bo.arsenal === undefined ? city : bool(bo.arsenal),
    startVehicle,
    deathCost: int(bo.deathCost, survival ? 0 : 1, 0, 5),
    map: str(bo.map) === "full" ? "full" : "explore",
    // Set only for islands: a land world keeps the field absent, as every game made before it.
    ...(str(bo.layout) === "islands" ? { layout: "islands" as const } : {}),
  };
}

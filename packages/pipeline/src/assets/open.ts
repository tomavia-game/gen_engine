/**
 * Open-world slots (docs/OPENWORLD-ASSETS.md, "How the new art maps to slots").
 *
 * The spec's open tables name art the generated world does not list: vehicles,
 * pedestrians, blocks and the set pieces of points of interest. Street terrain
 * (road, marking, sidewalk, facade, roof) is listed here too, with fallbacks, so
 * a district whose biome has no street art of its own still gets some: the old
 * town's for the modern city biomes, then the biome's path, floor or wall.
 *
 * Each open need resolves from a strict pool: the first step whose assets carry
 * every listed role (and the biome, when the step names one) is ranked by text.
 * Entity slots of open-world games are also refined: guns prefer guns, the modern
 * cast is preferred in city games, tools prefer their kind and tier.
 */
import type { Asset, AssetManifest, GameSpec, Vehicle } from "@gen/spec";
import { fleshTables, isOpenWorld, openTables, slot } from "@gen/spec";
import { SETTINGS, onStation, otherAges, settingOf } from "./setting";
import { ARID_FROM, STATION_STREETS, aridWorld, type SlotNeed } from "./slots";
import { headNouns, isThrown, singular } from "./shots";
import { cultureOf, inTheWild } from "./culture";
import { isBuildingName, isStrayWreck } from "./sights";

/** One place to look: assets with all these roles, in this biome when given. */
export interface PoolStep {
  roles: string[];
  biome?: string;
  /** Look among assets of this kind instead of the need's own (a gun pickup shows the gun's weapon art). */
  kind?: Asset["kind"];
}

export interface OpenNeed extends SlotNeed {
  /** Where to look, in order; the first non-empty step is the pool. */
  steps?: PoolStep[];
  /** A pool of its own, tried before the steps (the art of a named place: its kind's set pieces and the biome's buildings together). */
  pool?: (a: Asset) => boolean;
  namesake?: (a: Asset) => boolean;
  building?: boolean;
  /** Roles that rule an asset out of every step, while any other asset answers it (another setting's set pieces). */
  avoid?: string[];
  /** Target hue in degrees for the asset's dominant colour (vehicle paint). */
  paint?: number;
}

/** Biomes that share the old town's street art when they have none of their own. */
export const STREET_BIOMES = new Set(["downtown", "suburbs", "harbor", "city"]);
/** District styles with streets and pavements; the rest get roads only, and buildings when they are settlements. */
const PAVED = new Set(["downtown", "residential", "industrial", "harbor", "oldtown", "park"]);
const SETTLED = new Set([...PAVED, "village", "farmland"]);
const BUILT_LIKE: Record<string, { biome: string; stuff: string }> = {
  temple: { biome: "jungle", stuff: "stone" }, swamp: { biome: "jungle", stuff: "hut" },
  ruins: { biome: "castle", stuff: "stone" }, crypt: { biome: "castle", stuff: "stone" }, dungeon: { biome: "castle", stuff: "stone" }, library: { biome: "castle", stuff: "townhouse" },
  volcano: { biome: "mountain", stuff: "stone" }, cave: { biome: "mountain", stuff: "stone" }, crystal_cave: { biome: "mountain", stuff: "stone" },
  sewer: { biome: "city", stuff: "brick" }, alien: { biome: "lab", stuff: "scifi" },
};

/** Car kinds whose law vehicles may wear any car kind's police art. */
const LAW_CARS = new Set<Vehicle["kind"]>(["car", "fast_car"]);

/** Size classes of wrecks: every wrecked vehicle of a kind is drawn with its class's wreck. */
export const WRECK_CLASS: Partial<Record<Vehicle["kind"], "car" | "heavy" | "bike">> = { car: "car", fast_car: "car", hover: "car", heavy: "heavy", cart: "heavy", bike: "bike" };
/** Slot key of the generic wreck for a size class. Spec ids cannot start with "_", so these never collide. */
export const wreckSlot = (cls: "car" | "heavy" | "bike") => slot.vehicle(`_wreck_${cls}`);

const PAINT: [RegExp, number][] = [
  [/\bcrimson\b/, 350], [/\bred\b/, 2], [/\borange\b/, 25], [/\bgold(en)?\b/, 45], [/\byellow\b/, 52], [/\bmint\b/, 150], [/\bgreen\b/, 120],
  [/\bteal\b/, 175], [/\bcyan\b/, 188], [/\bnavy\b/, 225], [/\bblue\b/, 215], [/\bpurple\b|\bviolet\b/, 280], [/\bpink\b/, 330],
];
const ACHROMATIC = /\b(white|black|grey|gray|silver|chrome|cream|beige)\b/;

/** Target paint hue from look tags: the first colour word, unless an achromatic one comes first. */
export function paintHue(tags: string): number | undefined {
  const t = tags.toLowerCase();
  let best: { at: number; hue: number } | undefined;
  for (const [re, hue] of PAINT) {
    const m = re.exec(t);
    if (m && (!best || m.index < best.at)) best = { at: m.index, hue };
  }
  const grey = ACHROMATIC.exec(t);
  if (!best || (grey && grey.index < best.at)) return undefined;
  return best.hue;
}

/** Vehicle kinds on wheels on land: the kinds a game and the library may file one thing under differently. */
export const WHEELED = new Set(["car", "fast_car", "heavy", "cart"]);

/** The head word of a vehicle's name ("Stagecoach", "Supply Wagon": wagon), singular, or undefined when it says nothing. */
export function vehicleHead(name: string | undefined): string | undefined {
  const w = (name ?? "").toLowerCase().match(/[a-z]+/g)?.pop()?.replace(/(?<=[a-z]{3})s$/, "");
  return w && w.length > 3 ? w : undefined;
}
const nameHas = (a: Asset, word: string): boolean => (a.name.toLowerCase().match(/[a-z]+/g) ?? []).some((t) => t === word || t === `${word}s` || t === `${word}es`);

const tail = (name: string): [string, string] => {
  const w = name.toLowerCase().replace(/[’']s\b/g, "").split(/[^a-z]+/).filter(Boolean).map(singular);
  return [w.at(-2) ?? "", w.at(-1) ?? ""];
};
const ANYWHERE = new Set(["meadow", "village", "city", "downtown", "suburbs", "harbor", "factory", "farm"]);

function namesakeOf(name: string, kind: string, look: string): ((a: Asset) => boolean) | undefined {
  const [before, last] = tail(name);
  if (!isBuildingName(last)) return undefined;
  return (a) => {
    const [b, l] = tail(a.name);
    if (l !== last || !a.roles.includes("structure") || a.roles.includes("block") || !(!a.biomes.length || a.biomes.some((x) => ANYWHERE.has(x)))) return false;
    return (before === b && !!b) || (kind === "landmark" && (a.name.toLowerCase() === last || (b.length > 3 && look.toLowerCase().includes(b))));
  };
}

/** The first non-empty pool among a need's steps. Wrecks only answer steps that ask for them. */
export function strictPool(manifest: AssetManifest, need: OpenNeed): Asset[] {
  const pool = anyPool(manifest, need);
  if (!need.key.startsWith("vehicle:") || need.prefer[0] !== "heavy") return pool;
  const said = `${need.name ?? ""} ${need.text}`.toLowerCase();
  const plain = pool.filter((a) => (a.name.toLowerCase().match(ONE_JOB) ?? []).every((w) => said.includes(w)));
  return plain.length ? plain : pool;
}
const ONE_JOB = /\b(tanker|tow|garbage|tractor|crawler|hauler|bus|police)\b/g;

function anyPool(manifest: AssetManifest, need: OpenNeed): Asset[] {
  // A vehicle the library has by name in another kind than the game wrote (#238: a Stagecoach written as `heavy`
  // got the box truck, the only red heavy thing, while the library's Stagecoach is a `cart`): when nothing of the
  // vehicle's own kind carries the name's head word and a vehicle of another kind does, the named one is the pool.
  // Law vehicles keep their steps: police art comes first for them.
  // Only among wheeled land vehicles, whose kinds shade into one another (a coach, a wagon, a truck, a car): a horse
  // called "Desert Racer" is not the Street Racer, and a hover "Breeze Skiff" is not a boat.
  const head = need.key.startsWith("vehicle:") && !need.key.startsWith("vehicle:_") && !need.prefer.includes("siren") && WHEELED.has(need.prefer[0] ?? "") ? vehicleHead(need.name) : undefined;
  if (head) {
    const named = manifest.assets.filter((a) => a.kind === "vehicle" && !a.roles.includes("wreck") && !a.roles.includes("police") && a.roles.some((r) => WHEELED.has(r)) && nameHas(a, head));
    const ownKind = named.filter((a) => a.roles.includes(need.prefer[0] ?? ""));
    const fit = named.filter((a) => !a.roles.some((r) => need.avoid?.includes(r)));
    if (!ownKind.length && fit.length) return fit;
  }
  if (need.pool) {
    const own = manifest.assets.filter((a) => a.kind === need.kind && need.pool!(a) && !isStrayWreck(a, need.text));
    const same = need.namesake ? manifest.assets.filter((a) => a.kind === need.kind && need.namesake!(a)) : [];
    if (same.length && !own.some((a) => need.namesake!(a))) return same;
    const houses = need.building ? own.filter((a) => isBuildingName(tail(a.name)[1])) : [];
    if (houses.length) return houses;
    if (own.length) return own;
  }
  for (const s of need.steps ?? []) {
    const wreck = s.roles.includes("wreck");
    let pool = manifest.assets.filter((a) => a.kind === (s.kind ?? need.kind) && s.roles.every((r) => a.roles.includes(r)) && (!s.biome || a.biomes.includes(s.biome)) && (wreck || !a.roles.includes("wreck")));
    // A frontier depot tagged for farmland is not a medieval kingdom's landmark: leave out what belongs to
    // another setting unless the step has nothing else.
    const whole = pool.filter((a) => !isStrayWreck(a, need.text));
    if (whole.length || (need.world && !wreck)) pool = whole;
    const fit = need.avoid?.length ? pool.filter((a) => !a.roles.some((r) => need.avoid!.includes(r))) : pool;
    if (fit.length) return fit;
    if (pool.length) return pool;
  }
  return [];
}

/** Animals that carry loads: role words of the mounts that are not a horse to ride. */
const PACK_ANIMALS = ["mule", "camel", "goat", "dogs", "deer"];

const need = (n: Omit<OpenNeed, "genPriority" | "prefer"> & { prefer?: string[] }): OpenNeed => ({ genPriority: 0, prefer: [], ...n });

/** Every open-world slot of a spec; empty for other games. */
export function openNeeds(spec: GameSpec): OpenNeed[] {
  if (!isOpenWorld(spec)) return [];
  const { vehicles, peds, blocks } = openTables(spec);
  const out: OpenNeed[] = [];
  const city = spec.open!.family === "city" || spec.open!.family === "both";
  const regionBiome = new Map(spec.regions.map((r) => [r.id, r.biome]));
  const startBiome = regionBiome.get(spec.start);
  // The themed sets (feedback round) carry their setting as a role. Preferring it changes nothing
  // for art without such a role, so a game whose setting has no art of its own resolves as before.
  const setting = settingOf(spec);
  const themed = setting && setting !== "modern" ? setting : undefined;
  const otherSettings = setting ? SETTINGS.filter((s) => s !== setting) : [];
  const station = onStation(spec);
  const arid = !station && aridWorld(spec);
  const wild = inTheWild({ culture: cultureOf(spec) });

  for (const v of vehicles) {
    const roles = [v.kind];
    // A law vehicle looks like the law (issue #87): police art of its own kind, then, for cars, police art of
    // any car kind (the library's cruiser is a `car`, so a `fast_car` interceptor could never reach it), then as before.
    const law: PoolStep[] = v.siren ? [{ roles: [v.kind, "police"] }, ...(LAW_CARS.has(v.kind) ? [...LAW_CARS].filter((k) => k !== v.kind).map((k) => ({ roles: [k, "police"] })) : [])] : [];
    out.push(need({
      key: slot.vehicle(v.id), kind: "vehicle", text: `${v.name} ${v.look.tags}`, name: v.name, world: false, group: "vehicle",
      prefer: [v.kind, ...(v.siren ? ["siren", "police"] : []), ...(setting ? [setting] : [])], paint: paintHue(v.look.tags),
      steps: [...law, { roles }, { roles: [v.kind === "fast_car" || v.kind === "hover" ? "car" : "vehicle"] }, { roles: ["vehicle"] }],
      // A dog sled is a cart only in the snow, an outrigger a boat only in the tropics. A horse to ride is not a
      // pack animal (#238: the player's mare was the pack mule, which the species check counts among horses): a
      // mule, a camel or a goat carries a rider only when the look says so.
      avoid: [...["snow", "tropical", "scifi"].filter((x) => x !== setting), ...(v.kind === "mount" ? PACK_ANIMALS.filter((x) => !new RegExp(`\\b${x}s?\\b`).test(`${v.name} ${v.look.tags}`.toLowerCase())) : [])],
    }));
  }
  const classes = new Set(vehicles.map((v) => WRECK_CLASS[v.kind]).filter((c): c is "car" | "heavy" | "bike" => !!c));
  // Where nothing has an engine (a frontier or a medieval world) a wrecked coach or wagon is a broken cart, not a burnt truck.
  const horseDrawn = setting === "frontier" || setting === "medieval";
  for (const c of classes) out.push(need({ key: wreckSlot(c), kind: "vehicle", text: `burnt ${c} wreck`, world: false, steps: [...(horseDrawn ? [{ roles: ["wreck", "cart"] }] : []), { roles: ["wreck", c] }, { roles: ["wreck"] }] }));
  // The kinds with a wreck of their own shape (#173: a burning hover-bike was a burnt four-wheeled car). The
  // renderers look these keys up before the size class's (runtime wreckPlan.ts, wreck2d.ts); nothing is asked when
  // the library has no such wreck.
  for (const k of ["hover", "boat", "cart"] as const) {
    if (vehicles.some((v) => v.kind === k)) out.push(need({ key: slot.vehicle(`_wreck_${k}`), kind: "vehicle", text: `burnt ${k} wreck`, world: false, steps: [{ roles: ["wreck", k] }] }));
  }

  for (const p of peds) {
    const biome = regionBiome.get(p.regions[0] ?? "") ?? startBiome;
    out.push(need({
      key: slot.ped(p.id), kind: "character", text: `${p.name} ${p.look.tags}`, name: p.name, biome, world: false, group: "ped",
      // A frontier or medieval world played as a city game (law, a wanted level) walks its own townsfolk, not commuters.
      prefer: city ? ["civilian", themed ?? "modern"] : ["npc", ...(themed ? ["civilian", themed] : [])],
      // The setting's townsfolk are preferred, not required: "Village Child" is still the child. Another setting's folk stay out.
      steps: [{ roles: ["npc", ...(city ? ["civilian"] : [])] }, { roles: ["npc"] }], avoid: otherSettings,
    }));
  }

  for (const b of blocks) {
    const biome = regionBiome.get(b.regions[0] ?? "") ?? startBiome;
    const text = `${b.name} ${b.look.tags}`;
    const key = slot.block(b.id);
    const prop = (steps: PoolStep[], prefer: string[] = []) => out.push(need({ key, kind: "prop", text, biome, world: false, group: "block", prefer, steps }));
    const tex = () => out.push(need({ key, kind: "texture", text: `${text} ${b.kind}`, world: false, group: "block", prefer: [b.kind], steps: [{ roles: ["block"] }] }));
    switch (b.kind) {
      case "tree":
        prop([{ roles: ["tree"], biome }, { roles: ["tall"], biome }, { roles: ["tree"] }], ["tree"]);
        break;
      case "plant":
        prop([{ roles: ["block", "plant"] }, { roles: ["bush"], biome }], ["plant"]);
        break;
      case "light":
        prop([{ roles: ["light"] }]);
        break;
      case "station":
        prop([{ roles: ["block", "station"] }, { roles: ["station"] }], ["station"]);
        break;
      case "crop":
        // Grown crops (A2): crop plants first, then any harvestable plant block.
        prop([{ roles: ["block", "crop"] }, { roles: ["block", "plant"] }, { roles: ["bush"], biome }], ["crop"]);
        break;
      case "built":
        if (b.object) prop([{ roles: ["block", b.object] }, { roles: [b.object] }, { roles: ["block"] }], ["block"]);
        else tex();
        break;
      default:
        tex();
    }
  }

  // Animals (A2): any animal art, ranked by look with the creature kind as the first preference,
  // so a deer named as a pet still gets the deer and a tame pony a riding animal over a wild one.
  for (const c of fleshTables(spec).creatures) {
    const biome = regionBiome.get(c.regions[0] ?? "") ?? startBiome;
    out.push(need({ key: slot.creature(c.id), kind: "creature", text: `${c.name} ${c.look.tags}`, name: c.name, biome, world: false, group: "creature", prefer: [c.kind, "animal", "animated"],
      // What swims is drawn by a fish: a carp never shows as a rooster because both are "golden".
      ...(c.kind === "fish" ? { steps: [{ roles: ["fish"] }, { roles: ["animal"] }] } : {}) }));
  }

  for (const r of spec.regions) {
    if (r.layout !== "top_open") continue;
    for (const l of r.landmarks) {
      if (!l.poi) continue;
      // A named sight is looked up by its name among everything that stands in the biome (the farm's windmill,
      // the forest's great oak), with sights made as such (statues, fountains) and the game's setting preferred.
      const steps: PoolStep[] = l.poi === "landmark"
        ? [{ roles: ["structure"], biome: r.biome }, { roles: ["poi", "landmark"] }]
        : [
          ...(wild ? [{ roles: [l.poi, "african_savanna"] }] : []),
          // The setting's own piece for this biome, then the setting's piece anywhere (a medieval capital is
          // biome `city`, whose own pieces are modern; a pirate port is biome `harbor`); then as before.
          ...(setting ? [{ roles: ["poi", l.poi, setting], biome: r.biome }] : []),
          ...(setting ? [{ roles: ["poi", l.poi, setting] }] : []),
          { roles: ["poi", l.poi], biome: r.biome }, { roles: ["poi", l.poi] }, { roles: ["structure"], biome: r.biome }, { roles: ["poi"] },
        ];
      out.push(need({ key: slot.poi(l.poi, r.biome), kind: "prop", text: `${l.name} ${l.tags}`, biome: r.biome, world: true, prefer: [l.poi, "structure", ...(setting ? [setting] : [])], steps, avoid: otherSettings }));
      // The place's own picture (`landmark:<id>`, which the 3D renderer puts on the wall with the door) is looked
      // up by its name among the set pieces of its kind and the biome's own buildings together: "Hilde's Barn"
      // finds the farm's barn, "The Rusty Anchor" a hangout. Never another setting's piece, never block art.
      const kind = l.poi;
      const namesake = namesakeOf(l.name, kind, l.tags);
      out.push(need({
        key: slot.landmark(l.id), kind: "prop", text: `${l.name} ${l.tags}`, biome: r.biome, world: true, steps, avoid: otherSettings,
        // A kind of place leans on its kind's set pieces; a sight is found by its name.
        prefer: [kind, ...(kind === "landmark" ? [] : ["poi"]), ...(setting ? [setting] : []), "structure"],
        ...(namesake ? { namesake: (a: Asset) => namesake(a) && !a.roles.some((x) => otherSettings.includes(x as never)) } : {}),
        ...(kind === "landmark" && isBuildingName(headNouns(l.name)[0] ?? "") ? { building: true } : {}),
        pool: (a) => {
          if (a.roles.includes("block") || a.roles.some((x) => otherSettings.includes(x as never))) return false;
          const here = a.biomes.includes(r.biome);
          // A sight belongs to its biome; a kind of place also comes from the game's setting wherever the district lies, or from the pieces made for no biome.
          if (a.roles.includes("poi")) return a.roles.includes(kind) && (here || (kind !== "landmark" && (a.biomes.length === 0 || (!!setting && a.roles.includes(setting)))));
          return here && a.roles.includes("structure");
        },
      }));
    }
    const style = r.district?.style ?? "wilds";
    // A wild district still has buildings wherever it has named places (a sled shop, a cabin, a radio mast's hut):
    // without a facade and a roof of its own biome the renderer falls back to its procedural city block, and an ice
    // shelf got suburban houses and a concrete tower (round B, Last Light Ice).
    const built = SETTLED.has(style) || r.landmarks.some((l) => !!l.poi);
    const parts = ["road", ...(PAVED.has(style) ? ["marking", "sidewalk"] : []), ...(built ? ["facade", "roof"] : [])];
    for (const part of parts) {
      const like = BUILT_LIKE[r.biome];
      const steps: PoolStep[] = [
        ...(wild ? [{ roles: [part, "african_savanna"] }] : []),
        // Aboard a station the streets are decks (#146): the station kit before the district's own bricks and cobbles.
        ...(station && STATION_STREETS.includes(r.biome) ? [{ roles: [part], biome: "space_station" }] : []),
        // A desert town's streets are sand and adobe, not cobbles and red brick (round C, Canyon Heat). The downtown strip keeps its own.
        ...(arid && ARID_FROM.includes(r.biome) ? [{ roles: [part], biome: "desert" }] : []),
        { roles: [part], biome: r.biome },
        ...(STREET_BIOMES.has(r.biome) ? [{ roles: [part], biome: "city" }] : []),
        ...(like ? [{ roles: [part], biome: like.biome }] : []),
        // A meadow, a farm or a sky island with houses borrows the village's roofs and paths, not the city's
        // (#59: Woolwind's fields had city roofs and pavement).
        ...(STREET_BIOMES.has(r.biome) ? [] : [{ roles: [part], biome: "village" }]),
        { roles: [part] },
      ];
      out.push(need({ key: slot.terrain(r.biome, part as "road"), kind: "texture", text: `${r.biome} ${part}`, biome: r.biome, role: part, world: true, steps,
        // Facades drawn as one clean storey (role `storey`) before the older ones, whose seam repair left a faint second row of windows.
        ...(part === "facade" ? { prefer: ["storey", ...(like ? [like.stuff] : [])] } : {}) }));
    }
  }
  return dedupe(out);
}

const GUN_WORDS = /\b(pistol|gun|rifle|shotgun|carbine|revolver|launcher|flamethrower|taser|smg|machine pistol)\b/;
/** The gun role a weapon's words name (the held gun art carries these roles), most specific first. */
export function gunRole(text: string): string | undefined {
  const t = text.toLowerCase();
  if (/machine pistol|\bsmg\b|submachine/.test(t)) return "smg";
  if (/shotgun/.test(t)) return "shotgun";
  if (/sniper|scope/.test(t)) return "sniper";
  if (/rifle|carbine/.test(t)) return "rifle";
  if (/revolver/.test(t)) return "revolver";
  if (/pistol|handgun/.test(t)) return "pistol";
  return undefined;
}

/** Item kinds whose icons come only from art made for that kind (docs/FLESHOUT.md, A2). */
const OWN_ART_KINDS = new Set(["food", "seed", "armor", "note", "collectible"]);

const GUN_KINDS = new Set(["ranged_shot", "ranged_auto", "ranged_spray", "auto_shot", "ranged_charge"]);

/**
 * Held art of thrown weapons, in every kind of game (#88). The held-weapon art is swords, staffs and guns, and
 * whichever ranked first stood in: a cog toss was held as a cannon arm, a grenade as a ray gun. A thrown bomb
 * shows its item icon (a bomb, a pot, a keg; role `thrown_bomb`); any other thrown thing shows the thrown-weapon
 * art its words find (a cog is the throwing gear), else the held art its words find, never a gun.
 */
export function refineThrown(spec: GameSpec, needs: SlotNeed[]): SlotNeed[] {
  const thrown = new Map(spec.weapons.filter(isThrown).map((w) => [slot.weapon(w.id), w]));
  if (!thrown.size) return needs;
  return needs.map((n) => {
    const w = thrown.get(n.key);
    if (!w) return n;
    if (w.kind === "thrown_bomb") return { ...n, prefer: ["thrown_bomb"], steps: [{ kind: "item", roles: ["thrown_bomb"] }, { roles: [] }] } as OpenNeed;
    // Any held art but a gun, ranked by the weapon's words with the thrown-weapon art (gears, coins, stones,
    // discs, a harpoon) preferred: a cog toss is the throwing gear, a spark toss the spark orb.
    return { ...n, prefer: [...n.prefer, "thrown"], pool: (a) => !a.roles.includes("gun"), steps: [{ roles: [] }] } as OpenNeed;
  });
}

/** Entity needs of open-world games, with preferences for the open-world art. Other games pass through unchanged. */
export function refineForOpenWorld(spec: GameSpec, needs: SlotNeed[]): SlotNeed[] {
  if (!isOpenWorld(spec)) {
    const avoid = otherAges(spec);
    return avoid.length ? needs.map((n) => (/^(player|npc:|enemy:|boss:)/.test(n.key) ? ({ ...n, avoid } as OpenNeed) : n)) : needs;
  }
  const city = spec.open!.family === "city" || spec.open!.family === "both";
  const setting = settingOf(spec);
  // People of the game's setting; in a city game with no themed setting, the modern cast as before.
  const cast = setting && setting !== "modern" ? setting : city ? "modern" : undefined;
  const weapons = new Map(spec.weapons.map((w) => [w.id, w]));
  const items = new Map(spec.items.map((i) => [i.id, i]));
  return needs.map((n): SlotNeed => {
    const [head, id = ""] = n.key.split(":");
    // Projectiles follow the weapon in every kind of game (shots.ts, #88): guns and the enemies that carry them fire bullets.
    if (head === "proj") return n;
    if (head === "weapon") {
      const w = weapons.get(id);
      if (!w) return n;
      const gun = GUN_KINDS.has(w.kind) && GUN_WORDS.test(`${w.name} ${w.look?.tags ?? ""}`.toLowerCase());
      // The weapon art has nothing thrown: a firebomb or grenade in the wheel shows its item icon, not whichever weapon ranks first.
      if (head === "weapon" && w.kind === "thrown_bomb") return n; // refineThrown has given it its bomb icon
      if (!gun) return n;
      const sub = gunRole(`${w.name} ${w.look?.tags ?? ""}`);
      return { ...n, prefer: [...(sub ? [sub] : []), "gun", w.kind, ...n.prefer] };
    }
    if (head === "item") {
      const i = items.get(id);
      if (!i) return n;
      const kind = i.kind as string;
      if (kind === "tool") return { ...n, prefer: ["tool", i.ref, `tier${Math.max(1, Math.min(5, i.n))}`] };
      if (kind === "ammo") return { ...n, prefer: ["ammo", ...(weapons.get(i.ref) ? [weapons.get(i.ref)!.kind] : [])] };
      if (kind === "block") return { ...n, prefer: ["block", "material"] };
      // The fleshing-out kinds (A2) draw only from art of their own kind: a note never shows as
      // a coin because its look words happen to match one. Armour also prefers its tier.
      if (OWN_ART_KINDS.has(kind)) {
        const prefer = kind === "armor" ? ["armor", `tier${Math.max(1, Math.min(5, i.n))}`] : [kind];
        return { ...n, prefer, steps: [{ roles: ["item", kind] }, { roles: ["item"] }] } as OpenNeed;
      }
      // A vehicle to buy or find shows a token of its kind: a horse is not a set of car keys (round C, the Swift Mustang).
      if (kind === "vehicle") {
        const v = (spec.vehicles ?? []).find((x) => x.id === i.ref);
        if (v && ["mount", "cart", "boat", "hover"].includes(v.kind)) return { ...n, prefer: ["key", v.kind], steps: [{ roles: ["item", "vehicle", v.kind] }, { roles: ["item", "vehicle"] }, { roles: ["item"] }] } as OpenNeed;
      }
      if (kind === "weapon") {
        const w = weapons.get(i.ref);
        // A gun to pick up or buy shows the gun: the item icons hold ammunition for guns, not the guns themselves.
        // Only for weapons whose words name a gun: a bow, a sling or a harpoon keeps its own icon.
        if (w && GUN_KINDS.has(w.kind) && GUN_WORDS.test(`${w.name} ${w.look?.tags ?? ""} ${i.name}`.toLowerCase())) {
          const sub = gunRole(`${w.name} ${w.look?.tags ?? ""} ${i.name}`);
          return { ...n, prefer: [...(sub ? [sub] : []), "gun", w.kind], steps: [...(sub ? [{ kind: "weapon" as const, roles: ["gun", sub] }] : []), { kind: "weapon", roles: ["gun"] }, { roles: [] }] } as OpenNeed;
        }
      }
      return n;
    }
    // People of the game's setting, and not of another one: a modern race town's rival drivers are not a trapper and
    // a ranch hand because the town stands in a desert (round C, Canyon Heat). `avoid` only ranks such art down.
    // The present day stands in for the future where the library has no future art (a station's doctor is the modern
    // doctor before a fantasy scribe), so a science-fiction game does not rank modern people down.
    const others = setting ? SETTINGS.filter((x) => x !== setting && x !== cast && !(setting === "scifi" && x === "modern")) : [];
    if (cast && (head === "npc" || head === "enemy" || (head === "player" && city))) return { ...n, prefer: [...n.prefer, cast], ...(others.length ? { avoid: others } : {}) } as OpenNeed;
    return n;
  });
}

/** Street parts of `terrain:<biome>:<part>` keys. */
const STREET_PARTS = new Set(["road", "marking", "sidewalk", "facade", "roof"]);

/** Object families that suit the city biomes, whose generic objects predate them. */
const CITY_FAMILY: Record<string, string> = { downtown: "tech", harbor: "tech", suburbs: "wood" };

/**
 * World needs: generic objects in the city biomes take the family that suits the biome
 * (the object library was made before these biomes existed, so none lists them).
 */
/**
 * Objects of a biome whose own family does not suit the game take the family that does (a hotel's cellar has
 * wooden chests, not bone ones: themeObjectFamily, #59): generic `objtype:<type>:<biome>` looks and the
 * `object:<id>` slots of objects drawn with their role art.
 */
export function refineObjectFamily(needs: SlotNeed[], familyOf: (biome: string) => string | undefined): SlotNeed[] {
  return needs.map((n): SlotNeed => {
    const head = n.key.split(":")[0];
    if ((head !== "objtype" && head !== "object") || !n.role || !n.biome || n.thing?.length || (n as OpenNeed).steps) return n;
    const own = familyOf(n.biome);
    return own ? ({ ...n, steps: [{ roles: [n.role, own] }, { roles: [n.role], biome: n.biome }, { roles: [n.role] }] } as OpenNeed) : n;
  });
}

export function refineWorldNeeds(needs: SlotNeed[]): SlotNeed[] {
  return needs.map((n): SlotNeed => {
    const [head, type = "", biome = ""] = n.key.split(":");
    // Street art a wild district's houses ask for (a forest hut's roof) comes from the village when the biome has
    // none of its own, not from the city (#59: Woolwind's woods and sky islands had city roofs).
    if (head === "terrain" && STREET_PARTS.has(biome) && !STREET_BIOMES.has(type)) {
      return { ...n, steps: [{ roles: [biome], biome: type }, ...(BUILT_LIKE[type] ? [{ roles: [biome], biome: BUILT_LIKE[type].biome }] : []), { roles: [biome], biome: "village" }, { roles: [biome] }] } as OpenNeed;
    }
    if (head !== "objtype") return n;
    if (!CITY_FAMILY[biome]) return n;
    const steps: PoolStep[] = [{ roles: [type], biome }, { roles: [type, CITY_FAMILY[biome]!] }, { roles: [type] }];
    return { ...n, steps } as OpenNeed;
  });
}

function dedupe(xs: OpenNeed[]): OpenNeed[] {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
}

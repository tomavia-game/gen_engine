import { artFamilyOf, slot, type ArtFamily, type DecorCategory, type Drawing, type GameSpec } from "@gen/spec";
import { beastForm, buildBeast } from "./build/beast";
import { blobForm, buildBlob } from "./build/blob";
import { buildFigure } from "./build/figure";
import { buildFlyer, flyerForm } from "./build/flyer";
import { buildMachine, buildVehicle, buildVehicleTop, machineForm, type VehicleForm } from "./build/machine";
import { buildProp } from "./build/prop";
import { buildItem, buildObject, buildShot, showcase, type ThingContext } from "./build/thing";
import { buildWeapon } from "./build/weapon";
import { hashText, seeded, type Rand } from "./rand";
import { mapPath, thinPath, parsePath, toD } from "./path";
import { wield } from "./rig";
import { figureTraits } from "./words";
import { buildScar, isScarKind } from "./build/scar";
import { buildFitting, fittingOf } from "./build/fitting";
import { buildPlace } from "./build/place";

type Look = { tags?: string } | undefined;

const MODERN_BIOMES = new Set(["city", "downtown", "suburbs", "harbor", "factory", "lab", "space_station", "sewer"]);
const OLD_WORDS = /medieval|fantasy|knight|castle|kingdom|wizard|sword|dungeon|ancient|viking|samurai|pirate|western|roman|temple|magic|dragon/i;
const NEW_WORDS = /modern|city|cyber|space|lab|factory|police|gun|car\b|robot|neon|industrial|apocaly|office|detective|noir|train|station|soviet|war/i;

export function isModern(spec: GameSpec): boolean {
  const text = `${spec.meta.tagline} ${spec.meta.synopsis} ${spec.meta.tone} ${spec.player.look.tags} ${spec.weapons.map((w) => w.name).join(" ")}`;
  let score = 0;
  for (const r of spec.regions) score += MODERN_BIOMES.has(r.biome) ? 1 : 0;
  if (NEW_WORDS.test(text)) score += spec.regions.length;
  if (OLD_WORDS.test(text)) score -= spec.regions.length;
  return score * 2 >= spec.regions.length;
}

const words = (...xs: (string | undefined)[]): string => xs.filter(Boolean).join(" ").toLowerCase();
const lookWords = (l: Look): string => words(l?.tags);

interface Ctx extends ThingContext {
  spec: GameSpec;
}

const memo = new WeakMap<object, Map<string, Drawing | null>>();

export function drawFallback(ref: string, spec: GameSpec): Drawing | null {
  let m = memo.get(spec);
  if (!m) memo.set(spec, (m = new Map()));
  let d = m.get(ref);
  if (d === undefined) m.set(ref, (d = withinLimits(streetSize(make(ref, spec), ref, spec))));
  return d;
}

const LIMIT = { side: 200, tiles: 0.3, path: 600 } as const;

function withinLimits(d: Drawing | null): Drawing | null {
  if (!d) return d;
  const long = d.parts.some((p) => p.shapes.some((s) => s.d.length > LIMIT.path));
  const k = Math.min(1, LIMIT.side / d.w, LIMIT.side / d.h), low = Math.max(0, d.h * k * (LIMIT.tiles / d.tiles - 1));
  if (k === 1 && !low && !long) return d;
  const move = (x: number, y: number): readonly [number, number] => [x * k, y * k + low];
  const text = (path: string): string => {
    let at = mapPath(parsePath(path), move), out = toD(at);
    if (out.length > LIMIT.path) out = toD((at = at.map(Math.round)));
    while (out.length > LIMIT.path) out = toD((at = thinPath(at, 8)));
    return out;
  };
  const one = (n: number) => Math.round(n * 10) / 10;
  return {
    ...d, w: one(d.w * k), h: one(d.h * k + low), tiles: Math.max(LIMIT.tiles, d.tiles),
    parts: d.parts.map((p) => ({ ...p, px: one(p.px * k), py: one(p.py * k + low), shapes: p.shapes.map((s) => ({ ...s, d: text(s.d) })) })),
  };
}

const FITTED = 0.62;
const STREET = 0.84, ON_FOOT = /^(player|npc|ped|enemy|boss):?/;

function streetSize(d: Drawing | null, ref: string, spec: GameSpec): Drawing | null {
  return d && spec.open && d.kind === "figure" && ON_FOOT.test(ref) ? { ...d, tiles: Math.round(d.tiles * STREET * 100) / 100 } : d;
}

export function drawingFor(ref: string, spec: GameSpec, own?: Record<string, Drawing>): Drawing | null {
  return own?.[ref] ?? drawFallback(ref, spec);
}

function make(ref: string, spec: GameSpec): Drawing | null {
  const family = artFamilyOf(spec);
  const [key, state] = ref.split("#") as [string, string | undefined];
  const [kind, id = "", more = "", place = ""] = key.split(":");
  const r = seeded(`${spec.meta.seed ?? 0}:${hashText(spec.meta.title)}:${key}`);
  const c: Ctx = { spec, family, modern: isModern(spec) };
  switch (kind) {
    case "player":
      return hero(c, r);
    case "npc": {
      const n = spec.npcs.find((x) => x.id === id);
      return person(words(n?.name, n?.role, lookWords(n?.look)), r, family, false);
    }
    case "ped": {
      const p = spec.peds?.find((x) => x.id === id);
      return person(words(p?.name, lookWords(p?.look)), r, family, false);
    }
    case "enemy": {
      const e = spec.enemies.find((x) => x.id === id);
      return e ? foe(words(e.name, lookWords(e.look)), e.flying ? "flyer" : e.archetype, r, c) : person("raider", r, family, true);
    }
    case "boss": {
      const b = spec.bosses.find((x) => x.id === id);
      return b ? boss(words(b.name, lookWords(b.look)), b.movement, r, c) : boss("huge armoured brute", "stalk", r, c);
    }
    case "creature": {
      const e = spec.creatures?.find((x) => x.id === id);
      const t = words(e?.name, lookWords(e?.look), e?.kind);
      return creature(t, r, family) ?? buildBeast(t, e?.kind === "steed" ? "horse" : e?.kind === "prey" ? "rat" : e?.kind === "herd" ? "deer" : "wolf", r, family);
    }
    case "vehicle": {
      const wreck = state === "wreck" || id.startsWith("_wreck_");
      const v = spec.vehicles?.find((x) => x.id === id);
      const t = words(v?.name, lookWords(v?.look));
      const form = (id.startsWith("_wreck_") ? id.slice(7) : v?.kind ?? "car") as VehicleForm;
      if (form === "mount") return creature(t, r, family) ?? buildBeast(t, "horse", r, family);
      return state === "top" || state === "wrecktop" ? buildVehicleTop(t, form, r, state === "wrecktop") : buildVehicle(t, form, r, wreck);
    }
    case "weapon": {
      const w = spec.weapons.find((x) => x.id === id);
      return buildWeapon(words(w?.name, lookWords(w?.look), w?.element && w.element !== "none" ? w.element : ""), w?.kind, r);
    }
    case "item": {
      const i = spec.items.find((x) => x.id === id);
      if (i?.kind === "weapon" && i.ref) {
        const w = drawFallback(slot.weapon(i.ref), spec);
        if (w) return showcase(w);
      }
      const fitting = i?.kind === "block" ? /campfire|torch|bed\b|chest|altar|storage/.exec(words(i.name, lookWords(i.look)).toLowerCase())?.[0] : undefined;
      if (fitting) return buildObject(fitting === "chest" ? "storage" : fitting, "", r, c);
      return buildItem(i?.kind ?? "collectible", words(i?.name, lookWords(i?.look)), r, c);
    }
    case "proj": {
      const w = spec.weapons.find((x) => x.id === id);
      if (w) return buildShot(words(w.name, w.kind, w.element !== "none" ? w.element : "", lookWords(w.look)), false, c);
      const e = spec.enemies.find((x) => x.id === id) ?? spec.bosses.find((x) => x.id === id);
      return buildShot(words(e?.name, e && "archetype" in e ? e.archetype : "", lookWords(e?.look)), true, c);
    }
    case "object": {
      const o = spec.objects.find((x) => x.id === id);
      return buildObject(o?.type ?? "pickup", words(o?.name, lookWords(o?.look)), r, c);
    }
    case "objtype":
      return buildObject(id, "", r, { ...c, modern: MODERN_BIOMES.has(more) || c.modern });
    case "prop":
      return buildProp(id, more as DecorCategory, seeded(`${key}:${place}:${state ?? ""}`), family, place === "room");
    case "landmark": {
      const l = spec.regions.flatMap((g) => g.landmarks.map((k) => ({ ...k, biome: g.biome }))).find((x) => x.id === id);
      const fitting = l && !l.poi ? fittingOf(l.name, l.tags, more === "room") : null;
      if (fitting) {
        const d = buildFitting(fitting, r, c.modern);
        return { ...d, tiles: Math.round(d.tiles * FITTED * 100) / 100 };
      }
      return buildPlace(words(l?.name, l?.tags), l?.poi, l?.biome ?? "forest", r, c);
    }
    case "scar":
      return isScarKind(id) ? buildScar(id, more, r, c.modern && place !== "old") : null;
    case "poi":
      return buildPlace(id, id, more, r, c);
    case "block": {
      const b = spec.blocks?.find((x) => x.id === id);
      return blockThing(words(b?.name, lookWords(b?.look)), b?.kind ?? "rock", r, c);
    }
    default:
      return null;
  }
}

function hero(c: Ctx, r: Rand): Drawing {
  const p = c.spec.player;
  const d = person(words(p.name, lookWords(p.look)), r, c.family, false, false);
  const w = drawFallback(slot.weapon(p.primary), c.spec);
  return w ? wield(d, w) : d;
}

function person(text: string, r: Rand, family: ArtFamily, armed: boolean, hold = true, tiles?: number, arm = ""): Drawing {
  const kit = figureTraits(text, r);
  const d = buildFigure(kit, r, { family, ...(tiles ? { tiles } : {}) });
  const w = hold ? kit.hold || (armed ? arm : "") : "";
  return w ? wield(d, buildWeapon(`${w} ${/fire|ice|cyber|neon|arcane/.exec(text)?.[0] ?? ""}`, undefined, r)) : d;
}

const PEOPLE = /\bman\b|woman|guard|soldier|officer|cop\b|police|thug|gang|bandit|raider|knight|cultist|monk|priest|wizard|witch|mage|pirate|worker|hunter|gunner|shooter|sniper|assassin|ninja|brawler|bruiser|zombie|ghoul|skeleton|undead|robot|android|dockhand|enforcer|goon|agent|mercenar|warrior|archer|scout|chemist|doctor|nurse|clown|butcher|miner|farmer|sailor|captain|king|queen|vampire|demon|goblin|orc|troll|ogre|giant|imp\b|scarecrow|sentinel|armou?r|coat|jacket|hood|mask|drowned|patient|inmate|convict|scaveng|survivor/;

function creature(t: string, r: Rand, family: ArtFamily): Drawing | null {
  const f = flyerForm(t);
  if (f) return buildFlyer(t, f, r, family);
  const m = machineForm(t);
  if (m) return buildMachine(t, m, r, family);
  const b = beastForm(t);
  if (b) return buildBeast(t, b, r, family);
  const g = blobForm(t);
  return g ? buildBlob(t, g, r, family) : null;
}

const ARMS: Record<string, readonly string[]> = {
  shooter: ["pistol", "rifle", "crossbow"], sniper: ["sniper rifle"], lobber: ["grenade"], guard: ["baton", "sword"], shielded: ["shield"], brute: ["hammer", ""], chaser: ["knife", "machete", "pipe"], charger: ["axe", "bat"], walker: ["", "pipe", "knife"], ambusher: ["knife"], teleporter: ["sword"], healer: ["staff"], orbiter: ["pistol"], exploder: ["grenade"], spawner: ["staff"],
};

function foe(t: string, archetype: string, r: Rand, c: Ctx): Drawing {
  if (/golem|elemental|treant/.test(t)) return buildMachine(t, "golem", r, c.family);
  const human = PEOPLE.exec(t), animal = creature(t, r, c.family);
  const first = human ? human.index : Infinity;
  if (animal && !human) return animal;
  if (animal && human && !/robot|skeleton|zombie/.test(human[0])) {
    const lead = t.split(/\b(?:with|and|holding|wearing|in|of)\b/)[0]!;
    if (!PEOPLE.test(lead)) return animal;
  }
  if (first < Infinity || !["flyer", "turret", "swarm", "spawner", "hopper"].includes(archetype)) {
    const pool = ARMS[archetype] ?? [""];
    const old = !c.modern;
    const arm = r.pick(pool.map((a) => (old && a === "pistol" ? "crossbow" : old && a === "rifle" ? "bow" : !old && a === "sword" ? "baton" : a)));
    const heavy = archetype === "brute" ? " burly" : "";
    return person(t + heavy, r, c.family, true, true, archetype === "brute" ? 2.7 : undefined, arm);
  }
  if (archetype === "flyer") return c.modern ? buildMachine(t, "drone", r, c.family) : buildFlyer(t, "bat", r, c.family);
  if (archetype === "turret") return buildMachine(t, "turret", r, c.family);
  if (archetype === "spawner") return buildMachine(t, "nest", r, c.family);
  if (archetype === "swarm") return buildBlob(t, "swarm", r, c.family);
  return buildBlob(t, "slime", r, c.family);
}

function boss(t: string, movement: string, r: Rand, c: Ctx): Drawing {
  const lead = t.split(/\b(?:with|and|holding|wearing|in)\b/)[0]!;
  const animal = PEOPLE.test(lead) && !/golem|mech\b/.test(lead) ? null : creature(t, r, c.family);
  if (animal) return { ...animal, tiles: Math.min(6, Math.max(3.2, animal.tiles * 2.3)) };
  if (movement === "stationary" && !PEOPLE.test(t)) {
    const m = buildMachine(t, "nest", r, c.family);
    return { ...m, tiles: 4 };
  }
  const soft = /queen|woman|gown|lady|slim|slender|thin|skeleton|lich|ghost|wraith/.test(t);
  const dressed = /gown|suit|coat|robe|cloak|armou?r|jacket|uniform|dress/.test(t);
  const d = person(`${t}${soft ? "" : " burly"}${dressed ? "" : " armour"}`, r, c.family, true, true, 3.6, c.modern ? "machine gun" : "greatsword");
  return d;
}

function blockThing(t: string, kind: string, r: Rand, c: Ctx): Drawing {
  if (kind === "tree") return buildProp(/pine|fir|spruce|snow/.test(t) ? "snow" : /cactus/.test(t) ? "desert" : /palm/.test(t) ? "beach" : /dead|bare/.test(t) ? "haunted" : "meadow", "tall", r, c.family);
  if (kind === "plant" || kind === "crop") return buildProp("forest", r.chance(0.5) ? "bush" : "small", r, c.family);
  if (kind === "rock" || kind === "ore") return buildProp(kind === "ore" && /crystal|gem/.test(t) ? "crystal_cave" : "cave", "rock", r, c.family);
  if (kind === "light") return buildObject("torch", t, r, c);
  if (kind === "station") return buildProp(c.modern ? "factory" : "village", "furniture", r, c.family);
  return buildObject("push_block", t, r, c);
}

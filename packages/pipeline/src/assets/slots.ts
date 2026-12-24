import { cultureOf, everyday, type Culture } from "./culture";
import { onStation } from "./setting";
import { slot, type AssetKind, type BossAttack, type GameSpec } from "@gen/spec";
import { figureOf, pronounSex, titleWords } from "./figure";
import { buildWorld, listSlots } from "@gen/worldgen";
import { creatureShot, headNouns, weaponShot } from "./shots";
import { onScreen } from "./onscreen";

export interface SlotNeed {
  key: string;
  kind: AssetKind;
  text: string;
  biome?: string;
  role?: string;
  prefer: string[];
  world: boolean;
  genPriority: number;
  group?: string;
  sameAs?: string;
  artBiome?: string;
  place?: string;
  thing?: string[];
  theme?: string[];
  named?: string;
  fit?: boolean;
  era?: "period";
  culture?: Culture;
  daily?: boolean;
  peace?: boolean;
  harbour?: boolean;
  animal?: string;
  name?: string;
  about?: string;
  look?: string;
}

const MODERN = /\b(neon|cyber\w*|sci-?fi|science fiction|futur\w*|hologram\w*|holo|synthwave|megacity|mega-city|corporate|corporation|android|androids|modern|skyscraper\w*|high-tech|hi-tech)\b/;
const SPOOKY = /\b(haunted|spooky|cursed|ghostly|eerie)\b/;
const MACHINE = /\b(clocks?|clockwork|clocktower|cogs?|cogwheels?|gears?|gearworks|machine room|engine room|boiler room|machinery|automatons?|music box)\b/;
const MANOR = /\b(hotels?|motels?|inns?|manors?|manor house|mansions?|guest ?house|boarding house|town ?house|country house|chateau|villa|museums?)\b/;

const KITCHEN = /\b(kitchens?|bakery|bakeries|bakehouse|pantry|pantries|larder|ovens?|galley|cookhouse|scullery|canteen|patisserie|restaurants?|diners?)\b/;
const PLAYFUL = /\b(playful|silly|cute|cosy|cozy|whimsical|cheerful|sweet|storybook|funny|goofy|warm|bright|wobbl\w*)\b/;

const ARID = /\b(deserts?|dunes?|canyons?|mesas?|oasis|oases|badlands|sandstorms?|saltpans?|sun-?baked|sands)\b/;
const ROOFS = /\b(rooftops?|roofs)\b/;
export const ARID_FROM = ["ruins", "temple", "city", "suburbs", "village", "meadow", "farm"];

const WOODS = ["forest", "autumn_woods"];
const HALLS = ["castle", "dungeon", "temple", "ruins", "crypt", "library"];

interface ThemeRule { from: string[]; words: RegExp; to: string; all?: boolean; regional?: boolean }
export const STATION_STREETS = ["city", "downtown", "harbor", "suburbs", "factory"];
export const THEME_RULES: ThemeRule[] = [
  { from: WOODS, words: SPOOKY, to: "haunted" },
  { from: HALLS, words: MACHINE, to: "factory", regional: true },
  { from: ["castle", "temple", "ruins"], words: MANOR, to: "library", regional: true },
  { from: ["city"], words: MODERN, to: "downtown", all: true, regional: true },
  { from: ARID_FROM, words: ARID, to: "desert" },
  { from: ["village", "farm", "meadow", "suburbs"], words: ROOFS, to: "city", regional: true },
];

const CULTURE_ART: Record<Culture, { from: string[]; to: string }> = {
  egyptian: { from: ["temple", "ruins", "castle", "library", "city", "downtown", "suburbs", "village", "farm", "meadow"], to: "desert" },
  east_asian: { from: ["village", "castle", "library", "city", "downtown", "suburbs", "ruins"], to: "temple" },
  african_savanna: { from: ["autumn_woods", "village", "ruins"], to: "desert" },
};

export function aridWorld(spec: GameSpec): boolean {
  return ARID.test(`${spec.meta.title} ${spec.meta.tagline}`.toLowerCase());
}

export function themeArtBiome(spec: GameSpec, biome: string): string | undefined {
  if (!spec.open && HALLS.includes(biome) && kitchenGame(spec, biome)) return PLAYFUL.test(`${spec.meta.tone} ${spec.meta.tagline}`.toLowerCase()) ? "candyland" : "village";
  if (STATION_STREETS.includes(biome) && onStation(spec)) return "space_station";
  const culture = cultureOf(spec);
  if (culture && !everyday(spec) && CULTURE_ART[culture].from.includes(biome)) return CULTURE_ART[culture].to;
  for (const r of THEME_RULES) {
    if (!r.from.includes(biome) || (r.regional && spec.open)) continue;
    const words = (r.all
      ? [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone, spec.player.look.tags, ...spec.regions.map((x) => x.name)]
      : [spec.meta.title, spec.meta.tagline, ...spec.regions.filter((x) => x.biome === biome).map((x) => x.name)]).join(" ").toLowerCase();
    if (r.words.test(words)) return r.to;
  }
  return undefined;
}

function themeWords(spec: GameSpec): string[] {
  return [...new Set(`${spec.meta.title} ${spec.meta.tagline}`.toLowerCase().match(/[a-z]{6,}/g) ?? [])];
}

function kitchenGame(spec: GameSpec, biome: string): boolean {
  return KITCHEN.test([spec.meta.title, spec.meta.tagline, ...spec.regions.filter((x) => x.biome === biome).map((x) => x.name)].join(" ").toLowerCase());
}

export function themeObjectFamily(spec: GameSpec, biome: string): string | undefined {
  if (!spec.open && HALLS.includes(biome) && kitchenGame(spec, biome)) return "wood";
  if (spec.open || !["dungeon", "crypt"].includes(biome)) return undefined;
  return MANOR.test([spec.meta.title, spec.meta.tagline, ...spec.regions.map((x) => x.name)].join(" ").toLowerCase()) ? "wood" : undefined;
}

const SHOOTERS = new Set(["shooter", "turret", "lobber", "sniper", "orbiter"]);
const PROJECTILE_WEAPONS = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot", "orbit", "ranged_auto"]);

const NAMEABLE = new Set(["pylon", "breakable", "push_block"]);
const ALTAR_BOXES = new Set(["mailbox", "letterbox", "postbox", "blind", "hide"]);
const PROJECTILE_PATTERNS = new Set<BossAttack["pattern"]>(["fan", "ring", "spiral", "aimed_burst", "rain", "wall", "bomb_lob"]);

const ARCHETYPE_ROLES: Record<string, string[]> = {
  flyer: ["flyer", "flying"], swarm: ["swarm", "flying"], brute: ["brute", "giant"], shielded: ["shielded", "guard"],
  guard: ["guard", "humanoid"], spawner: ["spawner"], splitter: ["splitter", "slime"], turret: ["turret", "construct"],
  healer: ["healer"], sniper: ["sniper"], teleporter: ["teleporter"], orbiter: ["orbiter", "flying"],
};

const WEAPON_ROLE = (kind: string, element: string): string[] =>
  kind.startsWith("melee") ? ["melee"] : kind === "orbit" || kind === "aura" || element === "arcane" ? ["magic", "ranged"] : ["ranged"];

export function entitySlots(spec: GameSpec): SlotNeed[] {
  const out: SlotNeed[] = [];
  const firstBiome = (pred: (r: GameSpec["regions"][number]) => boolean) => spec.regions.find(pred)?.biome;
  const startBiome = spec.regions.find((r) => r.id === spec.start)?.biome;
  const firearms = spec.open?.family === "city" || spec.open?.family === "both";

  const sexOf = castSex(spec);
  out.push({ key: slot.player(), kind: "character", text: spec.player.look.tags, biome: startBiome, role: "hero", prefer: ["hero"], world: false, genPriority: onScreen(spec, slot.player()), theme: themeWords(spec), ...cast(spec.player.name, sexOf(spec.player.name, [])) });
  out.push({ key: slot.portrait("player"), kind: "character", text: spec.player.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.player() });

  const appearances = new Map<string, number>();
  for (const r of spec.regions) for (const m of r.enemies) appearances.set(m.enemy, (appearances.get(m.enemy) ?? 0) + m.weight);
  const ranked = [...spec.enemies].sort((a, b) => (appearances.get(b.id) ?? 0) + b.toughness - ((appearances.get(a.id) ?? 0) + a.toughness));
  for (const e of spec.enemies) {
    const rank = ranked.indexOf(e);
    out.push({
      key: slot.enemy(e.id), kind: "enemy", text: e.look.tags, group: "enemy", name: e.name,
      biome: firstBiome((r) => r.enemies.some((m) => m.enemy === e.id)),
      prefer: [...(ARCHETYPE_ROLES[e.archetype] ?? [e.archetype]), ...(e.flying ? ["flying"] : [])],
      world: false, genPriority: rank < 3 ? onScreen(spec, slot.enemy(e.id)) : 0,
    });
    if (SHOOTERS.has(e.archetype)) out.push({ key: slot.projectile(e.id), kind: "projectile", ...creatureShot(e.look.tags, e.element, firearms, firstBiome((r) => r.enemies.some((m) => m.enemy === e.id))), world: false, genPriority: 0 });
  }
  for (const b of spec.bosses) {
    const patterns = [...new Set(b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)))];
    out.push({
      key: slot.boss(b.id), kind: "boss", text: b.look.tags, group: "boss", biome: firstBiome((r) => r.boss === b.id), ...cast(b.name, sexOf(b.name, [])),
      prefer: [...(b.flying ? ["flying"] : []), ...((b.look.scale ?? 1) >= 1.4 ? ["giant"] : []), ...patterns],
      world: false, genPriority: onScreen(spec, slot.boss(b.id)),
    });
    if (b.phases.some((p) => p.attacks.some((a) => PROJECTILE_PATTERNS.has(a.pattern)))) {
      const el = b.phases.flatMap((p) => p.attacks).find((a) => a.element !== "none")?.element ?? "none";
      out.push({ key: slot.projectile(b.id), kind: "projectile", ...creatureShot(b.look.tags, el, firearms, firstBiome((r) => r.boss === b.id)), world: false, genPriority: 0 });
    }
  }
  for (const n of spec.npcs) {
    out.push({ key: slot.npc(n.id), kind: "character", text: `${n.look.tags} ${n.role}`, look: n.look.tags, ...(!n.shop.length && plainAnimal(n.look.tags) ? { animal: plainAnimal(n.look.tags) } : {}), group: "npc", biome: firstBiome((r) => r.id === n.region), prefer: n.shop.length ? ["merchant", "npc"] : ["npc"], world: false, genPriority: 0, ...cast(n.name, sexOf(n.name, strings(n.bible))) });
    out.push({ key: slot.portrait(n.id), kind: "character", text: n.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.npc(n.id) });
  }
  for (const i of spec.items) out.push({ key: slot.item(i.id), kind: "item", text: `${i.name} ${i.look.tags}`, prefer: [i.kind], world: false, genPriority: 0, group: "item", name: i.name, look: i.look.tags });
  for (const w of spec.weapons) {
    if (w.kind === "none" || w.kind === "aura" || w.kind === "heal_pulse") continue;
    out.push({ key: slot.weapon(w.id), kind: "weapon", text: `${w.name} ${w.look?.tags ?? ""}`, prefer: WEAPON_ROLE(w.kind, w.element), world: false, genPriority: 0, name: w.name });
    if (PROJECTILE_WEAPONS.has(w.kind)) out.push({ key: slot.projectile(w.id), kind: "projectile", ...weaponShot(w), world: false, genPriority: 0 });
  }
  for (const o of spec.objects) {
    const biome = firstBiome((r) => r.id === o.region);
    const named = NAMEABLE.has(o.type) && o.name ? headNouns(o.name) : [];
    const box = o.type === "altar" && o.name ? headNouns(o.name).filter((w) => ALTAR_BOXES.has(w)) : [];
    const paper = o.type === "torch" && /\bpaper lanterns?\b/.test(`${o.name ?? ""} ${o.look?.tags ?? ""}`.toLowerCase());
    if (o.look) out.push({
      key: slot.object(o.id), kind: "prop", text: named.length ? `${o.name} ${o.look.tags}` : o.look.tags, biome, role: o.type, prefer: [o.type], world: true, genPriority: 0,
      ...(named.length ? { thing: named, named: o.name, ...(o.type === "push_block" ? { fit: true } : {}) } : {}),
      ...(box.length ? { thing: box, named: o.name } : {}),
      ...(paper ? { thing: ["lantern"], named: "Paper Lantern" } : {}),
    });
    if (biome) out.push({ key: slot.objectType(o.type, biome), kind: "prop", text: o.type.replace(/_/g, " "), biome, role: o.type, prefer: [o.type], world: true, genPriority: 0 });
  }
  followBoss(spec, out);
  return dedupe(out);
}

const DRESSED = /\b(wear\w*|dressed|apron|robes?|coat|jacket|tunic|hat|cap|helmet|armou?r|vest|waistcoat|dress|gown|boots?|gloves?|glasses|spectacles|monocle|satchel|sword|staff|walking stick|cane|pole|cloak|shawl|veil|hood\w*|backpack|blanket|trader|holding|winged|brass|metal|clockwork|robot|mechanical|upright|anthropomorphic)\b/;

function plainAnimal(look: string): string | undefined {
  const species = figureOf(look).species;
  return species && species !== "human" && !DRESSED.test(look.toLowerCase()) ? species : undefined;
}

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) for (const x of v) strings(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) strings(x, out);
  return out;
}

function castSex(spec: GameSpec): (name: string, own: string[]) => "f" | "m" | undefined {
  const text = strings({ quests: spec.quests, dialogues: spec.dialogues, npcs: spec.npcs.map((n) => n.dialogue), items: spec.items, text: spec.text, brief: spec.brief });
  const names = [spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name)].filter((x): x is string => !!x);
  return (name, own) => (name ? pronounSex(name, own, text, names) : undefined);
}

function cast(name: string | undefined, sex: "f" | "m" | undefined): Pick<SlotNeed, "name" | "about"> {
  const titles = name ? titleWords(name) : "";
  return { ...(titles ? { name: titles } : {}), ...(sex ? { about: sex === "f" ? "she" : "he" } : {}) };
}

function followBoss(spec: GameSpec, out: SlotNeed[]): void {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, " ").trim();
  for (const n of spec.npcs) {
    const b = spec.bosses.find((x) => x.id === n.id || norm(x.name) === norm(n.name));
    const need = b && out.find((x) => x.key === slot.npc(n.id));
    if (need) need.sameAs = slot.boss(b.id);
  }
}

export const personScale = (tiles: number): number => (tiles > PERSON_TILES ? Math.round((PERSON_TILES / tiles) * 100) / 100 : 1);
const PERSON_TILES = 1.5;

export const PLACE_TEXT: Record<string, string> = {
  shop: "shop counter market stall",
  clinic: "hospital bed clinic cot",
  station: "station lockers office desk",
  home: "home sofa television fridge kitchen bed chair",
  hangout: "cafe tavern bar table stool cushions",
  workshop: "workshop workbench tools anvil forge",
};

export function landmarkNeeds(spec: GameSpec): SlotNeed[] {
  return spec.regions.flatMap((r) => r.landmarks.map((l): SlotNeed => {
    const thing = headNouns(l.name);
    return { key: slot.landmark(l.id), kind: "prop", text: `${l.name} ${l.tags}`, biome: r.biome, prefer: ["structure", "building"], world: true, genPriority: 0, ...(thing.length ? { thing, named: l.name } : {}) };
  }));
}

export function worldSlotNeeds(spec: GameSpec): { needs: SlotNeed[]; error?: string } {
  let keys: string[];
  try {
    keys = listSlots(buildWorld(spec, spec.meta.seed));
  } catch (err) {
    return { needs: [], error: String((err as Error).message).slice(0, 200) };
  }
  const landmarks = new Map(landmarkNeeds(spec).map((n) => [n.key, n]));
  const needs: SlotNeed[] = [];
  for (const key of keys) {
    const [head, a = "", b = ""] = key.split(":");
    const w = (n: Omit<SlotNeed, "key" | "world" | "genPriority" | "prefer"> & { prefer?: string[] }) =>
      needs.push({ key, world: true, genPriority: 0, prefer: n.prefer ?? (n.role ? [n.role] : []), ...n });
    switch (head) {
      case "terrain":
        w({ kind: "texture", text: `${a} ${b}`, biome: a, role: b });
        break;
      case "cap":
        w({ kind: "cap", text: `${a} cap`, biome: a, role: "cap" });
        break;
      case "backdrop":
        w({ kind: "backdrop", text: `${a} ${b} backdrop`, biome: a, role: b });
        break;
      case "prop": {
        const place = key.split(":")[3];
        if (place) w({ kind: "prop", text: `${PLACE_TEXT[place] ?? place} ${a} ${b}`, biome: a, role: b, place });
        else w({ kind: "prop", text: `${a} ${b}`, biome: a, role: b });
        break;
      }
      case "objtype":
        w({ kind: "prop", text: a.replace(/_/g, " "), biome: b, role: a });
        break;
      case "landmark": {
        const hit = landmarks.get(key);
        if (hit) needs.push(hit);
        else w({ kind: "prop", text: a.replace(/_/g, " "), prefer: ["structure", "building"] });
        break;
      }
      default:
        w({ kind: "prop", text: key.replace(/[:_]/g, " ") });
    }
  }
  return { needs };
}

function dedupe(xs: SlotNeed[]): SlotNeed[] {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
}

/**
 * Slot enumeration: every piece of art a game needs, as slot keys plus what
 * a good asset for each looks like. Entity slots come from the spec; world
 * slots (terrain, caps, platforms, backdrops, decor, landmarks, generic object
 * looks) from `listSlots(buildWorld(spec))` in @gen/worldgen.
 */
import { slot, type AssetKind, type BossAttack, type GameSpec } from "@gen/spec";
import { buildWorld, listSlots } from "@gen/worldgen";

export interface SlotNeed {
  key: string;
  kind: AssetKind;
  /** Search text: the look tags. */
  text: string;
  biome?: string;
  /** World slots: the asset must carry this role (decor category, texture part, object type, backdrop depth). */
  role?: string;
  /** Roles that make an asset suit this slot (archetype, flying, hero, attack patterns...), most important first. */
  prefer: string[];
  /** World slots resolve by biome and role, with no model call. */
  world: boolean;
  /** Custom-sprite priority when the library match is poor: higher first. 0 = never generate. */
  genPriority: number;
  /** Slots whose asset should differ from others in the same group (enemies). */
  group?: string;
  /** Portraits reuse the resolved asset of this slot (the library has character atlases, not portraits). */
  sameAs?: string;
  /** World slots: the biome whose art suits the game's theme better than `biome`'s own (themeArtBiome). */
  artBiome?: string;
  /** Room pieces (`prop:<biome>:furniture:<place>`, #27): the kind of room the piece belongs to. */
  place?: string;
}

/** Words of a modern, neon or science-fiction game: its streets are the modern city's, not the old town's. */
const MODERN = /\b(neon|cyber\w*|sci-?fi|science fiction|futur\w*|hologram\w*|holo|synthwave|megacity|mega-city|corporate|corporation|android|androids|modern|skyscraper\w*|high-tech|hi-tech)\b/;

const WOODS = new Set(["forest", "autumn_woods"]);
const SPOOKY = /\b(haunted|spooky|cursed|ghostly|eerie)\b/;

/**
 * The art set a biome should draw from for this game's theme. The old-town `city` art (cobbles, gas lamps)
 * is the only street a regional game can name (the modern biomes are open-world vocabulary), so a neon hub was drawn as a Victorian lane (issue #27);
 * a modern or neon game's city draws the modern downtown set, which covers every world slot of it.
 */
export function themeArtBiome(spec: GameSpec, biome: string): string | undefined {
  // A wood the game itself calls haunted (in its title, its tagline or the region's name) draws the dark
  // forest set, not the sunny one: "a haunted forest" used to come out as a meadow by day.
  if (WOODS.has(biome)) {
    const named = [spec.meta.title, spec.meta.tagline, ...spec.regions.filter((r) => r.biome === biome).map((r) => r.name)].join(" ").toLowerCase();
    return SPOOKY.test(named) ? "haunted" : undefined;
  }
  // Open worlds name the modern biomes themselves; their `city` districts are old towns on purpose.
  if (biome !== "city" || spec.open) return undefined;
  const words = [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.meta.tone, spec.player.look.tags, ...spec.regions.map((r) => r.name)].join(" ").toLowerCase();
  return MODERN.test(words) ? "downtown" : undefined;
}

const SHOOTERS = new Set(["shooter", "turret", "lobber", "sniper", "orbiter"]);
const PROJECTILE_WEAPONS = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot", "orbit"]);
const PROJECTILE_PATTERNS = new Set<BossAttack["pattern"]>(["fan", "ring", "spiral", "aimed_burst", "rain", "wall", "bomb_lob"]);

/** Archetypes to the creature roles the library uses for them. */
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
  const finalBoss = spec.win.kind === "boss" ? spec.win.ref : spec.regions.map((r) => r.boss).filter(Boolean).pop();
  const startBiome = spec.regions.find((r) => r.id === spec.start)?.biome;

  out.push({ key: slot.player(), kind: "character", text: spec.player.look.tags, biome: startBiome, role: "hero", prefer: ["hero"], world: false, genPriority: 100 });
  out.push({ key: slot.portrait("player"), kind: "character", text: spec.player.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.player() });

  // Signature enemies: the ones that appear most across regions, then the toughest.
  const appearances = new Map<string, number>();
  for (const r of spec.regions) for (const m of r.enemies) appearances.set(m.enemy, (appearances.get(m.enemy) ?? 0) + m.weight);
  const ranked = [...spec.enemies].sort((a, b) => (appearances.get(b.id) ?? 0) + b.toughness - ((appearances.get(a.id) ?? 0) + a.toughness));
  for (const e of spec.enemies) {
    const rank = ranked.indexOf(e);
    out.push({
      key: slot.enemy(e.id), kind: "enemy", text: e.look.tags, group: "enemy",
      biome: firstBiome((r) => r.enemies.some((m) => m.enemy === e.id)),
      prefer: [...(ARCHETYPE_ROLES[e.archetype] ?? [e.archetype]), ...(e.flying ? ["flying"] : [])],
      world: false, genPriority: rank < 3 ? 60 - rank * 5 : 0,
    });
    if (SHOOTERS.has(e.archetype)) out.push({ key: slot.projectile(e.id), kind: "projectile", text: `${e.element} projectile ${e.look.tags}`, prefer: [e.element], world: false, genPriority: 0 });
  }
  for (const b of spec.bosses) {
    const patterns = [...new Set(b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)))];
    out.push({
      key: slot.boss(b.id), kind: "boss", text: b.look.tags, group: "boss", biome: firstBiome((r) => r.boss === b.id),
      prefer: [...(b.flying ? ["flying"] : []), ...((b.look.scale ?? 1) >= 1.4 ? ["giant"] : []), ...patterns],
      world: false, genPriority: b.id === finalBoss ? 90 : 70,
    });
    if (b.phases.some((p) => p.attacks.some((a) => PROJECTILE_PATTERNS.has(a.pattern)))) {
      const el = b.phases.flatMap((p) => p.attacks).find((a) => a.element !== "none")?.element ?? "none";
      out.push({ key: slot.projectile(b.id), kind: "projectile", text: `${el} projectile ${b.look.tags}`, prefer: [el], world: false, genPriority: 0 });
    }
  }
  for (const n of spec.npcs) {
    out.push({ key: slot.npc(n.id), kind: "character", text: `${n.look.tags} ${n.role}`, group: "npc", biome: firstBiome((r) => r.id === n.region), prefer: n.shop.length ? ["merchant", "npc"] : ["npc"], world: false, genPriority: 0 });
    out.push({ key: slot.portrait(n.id), kind: "character", text: n.look.tags, prefer: [], world: false, genPriority: 0, sameAs: slot.npc(n.id) });
  }
  for (const i of spec.items) out.push({ key: slot.item(i.id), kind: "item", text: `${i.name} ${i.look.tags}`, prefer: [i.kind], world: false, genPriority: 0, group: "item" });
  for (const w of spec.weapons) {
    if (w.kind === "none" || w.kind === "aura" || w.kind === "heal_pulse") continue;
    out.push({ key: slot.weapon(w.id), kind: "weapon", text: `${w.name} ${w.look?.tags ?? ""}`, prefer: WEAPON_ROLE(w.kind, w.element), world: false, genPriority: 0 });
    if (PROJECTILE_WEAPONS.has(w.kind)) out.push({ key: slot.projectile(w.id), kind: "projectile", text: `${w.element} ${w.look?.tags ?? w.name}`, prefer: [w.element], world: false, genPriority: 0 });
  }
  for (const o of spec.objects) {
    const biome = firstBiome((r) => r.id === o.region);
    if (o.look) out.push({ key: slot.object(o.id), kind: "prop", text: o.look.tags, biome, role: o.type, prefer: [o.type], world: true, genPriority: 0 });
    // Spec objects are drawn with their type's generic look when they have none of their own.
    if (biome) out.push({ key: slot.objectType(o.type, biome), kind: "prop", text: o.type.replace(/_/g, " "), biome, role: o.type, prefer: [o.type], world: true, genPriority: 0 });
  }
  followBoss(spec, out);
  return dedupe(out);
}

/**
 * One character, one look (issue #62): a named character who is also a boss (the same id, or the same name) is
 * drawn with the boss's asset, the more prominent slot and the one that may be generated. The NPC slot follows
 * it like a portrait follows its character; finish() draws it at person scale (`personScale`).
 */
function followBoss(spec: GameSpec, out: SlotNeed[]): void {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, " ").trim();
  for (const n of spec.npcs) {
    const b = spec.bosses.find((x) => x.id === n.id || norm(x.name) === norm(n.name));
    const need = b && out.find((x) => x.key === slot.npc(n.id));
    if (need) need.sameAs = slot.boss(b.id);
  }
}

/** The slot scale that draws a boss's asset (`tiles` tall) at a named character's height. */
export const personScale = (tiles: number): number => (tiles > PERSON_TILES ? Math.round((PERSON_TILES / tiles) * 100) / 100 : 1);
const PERSON_TILES = 1.5;

/** World slots from the generated world, with the query each resolves by. */
/** Search words for a room piece by its place (the interior's point-of-interest kind). */
export const PLACE_TEXT: Record<string, string> = {
  shop: "shop counter market stall",
  clinic: "hospital bed clinic cot",
  station: "station lockers office desk",
  home: "home sofa television fridge kitchen bed chair",
  hangout: "cafe tavern bar table stool cushions",
  workshop: "workshop workbench tools anvil forge",
};

export function worldSlotNeeds(spec: GameSpec): { needs: SlotNeed[]; error?: string } {
  let keys: string[];
  try {
    keys = listSlots(buildWorld(spec, spec.meta.seed));
  } catch (err) {
    return { needs: [], error: String((err as Error).message).slice(0, 200) };
  }
  const landmarks = new Map(spec.regions.flatMap((r) => r.landmarks.map((l) => [l.id, { l, biome: r.biome }] as const)));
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
        // A room piece names its place (#27): a clinic's bed, a shop's counter. offline.ts keeps it to that kind of room.
        const place = key.split(":")[3];
        if (place) w({ kind: "prop", text: `${PLACE_TEXT[place] ?? place} ${a} ${b}`, biome: a, role: b, place });
        else w({ kind: "prop", text: `${a} ${b}`, biome: a, role: b });
        break;
      }
      case "objtype":
        w({ kind: "prop", text: a.replace(/_/g, " "), biome: b, role: a });
        break;
      case "landmark": {
        const hit = landmarks.get(a);
        w({ kind: "prop", text: hit ? `${hit.l.name} ${hit.l.tags}` : a.replace(/_/g, " "), biome: hit?.biome, prefer: ["structure", "building"] });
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

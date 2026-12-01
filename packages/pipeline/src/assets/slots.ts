/**
 * Slot enumeration: every piece of art a game needs, as slot keys plus the
 * query the asset stage resolves them with.
 */
import { slot, type AssetKind, type GameSpec } from "@gen/spec";
import { worldSlots } from "../adapters/worldgen";

export interface SlotNeed {
  key: string;
  kind: AssetKind;
  /** Search text: the look tags. */
  text: string;
  biome?: string;
  role?: string;
  /** World slots resolve by biome and role without a model call. */
  world: boolean;
  /** Custom-sprite priority: higher is generated first when the library match is poor. 0 = never generate. */
  genPriority: number;
}

const SHOOTERS = new Set(["shooter", "turret", "lobber", "sniper", "orbiter"]);
const PROJECTILE_WEAPONS = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot", "orbit"]);
const PROJECTILE_PATTERNS = new Set(["fan", "ring", "spiral", "aimed_burst", "rain", "wall", "bomb_lob"]);

/** Object types implied by beats, so their generic look per biome is resolved too. */
const BEAT_OBJECTS: Record<string, string[]> = {
  key_door: ["door"],
  treasure: ["chest"],
  secret: ["breakable"],
  rest: ["checkpoint"],
  puzzle: ["switch", "pressure_plate", "push_block"],
  hazards: ["spikes", "saw", "flame_jet"],
  moving_platforms: ["moving_platform", "falling_platform"],
  vertical: ["ladder"],
};

export function entitySlots(spec: GameSpec): SlotNeed[] {
  const out: SlotNeed[] = [];
  const firstBiome = (pred: (r: GameSpec["regions"][number]) => boolean) => spec.regions.find(pred)?.biome;
  const finalBoss = spec.win.kind === "boss" ? spec.win.ref : spec.regions.map((r) => r.boss).filter(Boolean).pop();

  out.push({ key: slot.player(), kind: "character", text: spec.player.look.tags, world: false, genPriority: 100 });
  out.push({ key: slot.portrait("player"), kind: "portrait", text: spec.player.look.tags, world: false, genPriority: 0 });

  // Signature enemies: the ones that appear most across regions, then the toughest.
  const appearances = new Map<string, number>();
  for (const r of spec.regions) for (const m of r.enemies) appearances.set(m.enemy, (appearances.get(m.enemy) ?? 0) + m.weight);
  const ranked = [...spec.enemies].sort((a, b) => (appearances.get(b.id) ?? 0) + b.toughness - ((appearances.get(a.id) ?? 0) + a.toughness));
  for (const e of spec.enemies) {
    const rank = ranked.indexOf(e);
    out.push({
      key: slot.enemy(e.id), kind: "enemy", text: e.look.tags, world: false,
      biome: firstBiome((r) => r.enemies.some((m) => m.enemy === e.id)),
      role: e.flying ? "flying" : undefined,
      genPriority: rank < 3 ? 60 - rank * 5 : 0,
    });
    if (SHOOTERS.has(e.archetype)) out.push({ key: slot.projectile(e.id), kind: "projectile", text: `${e.element !== "none" ? e.element + " " : ""}projectile fired by ${e.look.tags}`, world: false, genPriority: 0 });
  }
  for (const b of spec.bosses) {
    out.push({ key: slot.boss(b.id), kind: "boss", text: b.look.tags, world: false, biome: firstBiome((r) => r.boss === b.id), genPriority: b.id === finalBoss ? 90 : 70 });
    if (b.phases.some((p) => p.attacks.some((a) => PROJECTILE_PATTERNS.has(a.pattern)))) out.push({ key: slot.projectile(b.id), kind: "projectile", text: `glowing projectile of ${b.look.tags}`, world: false, genPriority: 0 });
  }
  for (const n of spec.npcs) {
    out.push({ key: slot.npc(n.id), kind: "character", text: n.look.tags, world: false, biome: firstBiome((r) => r.id === n.region), genPriority: 0 });
    out.push({ key: slot.portrait(n.id), kind: "portrait", text: n.look.tags, world: false, genPriority: 0 });
  }
  for (const i of spec.items) out.push({ key: slot.item(i.id), kind: "item", text: i.look.tags, world: false, genPriority: 0 });
  for (const w of spec.weapons) {
    if (w.kind === "none" || w.kind === "aura" || w.kind === "heal_pulse") continue;
    out.push({ key: slot.weapon(w.id), kind: "weapon", text: w.look?.tags ?? w.name, world: false, genPriority: 0 });
    if (PROJECTILE_WEAPONS.has(w.kind)) out.push({ key: slot.projectile(w.id), kind: "projectile", text: `${w.element !== "none" ? w.element + " " : ""}${w.look?.tags ?? w.name}`, world: false, genPriority: 0 });
  }
  for (const o of spec.objects) {
    if (o.look) out.push({ key: slot.object(o.id), kind: "prop", text: o.look.tags, role: o.type, world: false, biome: firstBiome((r) => r.id === o.region), genPriority: 0 });
  }
  const objTypes = new Set<string>();
  for (const r of spec.regions) {
    for (const b of r.beats) for (const t of BEAT_OBJECTS[b.beat] ?? []) objTypes.add(`${t}|${r.biome}`);
  }
  for (const o of spec.objects) objTypes.add(`${o.type}|${spec.regions.find((r) => r.id === o.region)?.biome ?? spec.regions[0]!.biome}`);
  for (const ot of objTypes) {
    const [type, biome] = ot.split("|") as [string, string];
    if (spec.meta.view === "top" && ["ladder", "moving_platform", "falling_platform", "crusher"].includes(type)) continue;
    out.push({ key: slot.objectType(type, biome), kind: "prop", text: `${type.replace(/_/g, " ")} ${biome.replace(/_/g, " ")}`, biome, role: type, world: true, genPriority: 0 });
  }
  return dedupe(out);
}

/** World slots with queries derived from their keys. */
export function worldSlotNeeds(spec: GameSpec): { needs: SlotNeed[]; source: "worldgen" | "fallback" } {
  const { keys, source } = worldSlots(spec);
  const landmarks = new Map(spec.regions.flatMap((r) => r.landmarks.map((l) => [l.id, { l, biome: r.biome }] as const)));
  const needs: SlotNeed[] = [];
  for (const key of keys) {
    const [head, a = "", b = ""] = key.split(/[:.]/);
    switch (head) {
      case "terrain":
        needs.push({ key, kind: "texture", text: `${a} ${b} texture`, biome: a, role: b, world: true, genPriority: 0 });
        break;
      case "cap":
        needs.push({ key, kind: "cap", text: `${a} top edge`, biome: a, world: true, genPriority: 0 });
        break;
      case "backdrop":
        needs.push({ key, kind: "backdrop", text: `${a} ${b} backdrop`, biome: a, role: b, world: true, genPriority: 0 });
        break;
      case "prop":
        needs.push({ key, kind: "prop", text: `${a} ${b}`, biome: a, role: b, world: true, genPriority: 0 });
        break;
      case "landmark": {
        const hit = landmarks.get(a);
        needs.push({ key, kind: "prop", text: hit ? `${hit.l.name} ${hit.l.tags}` : a, biome: hit?.biome, role: "structure", world: true, genPriority: 0 });
        break;
      }
      default:
        needs.push({ key, kind: "prop", text: key.replace(/[:._]/g, " "), world: true, genPriority: 0 });
    }
  }
  return { needs, source };
}

function dedupe(xs: SlotNeed[]): SlotNeed[] {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
}

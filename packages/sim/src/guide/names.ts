/**
 * Names of spec things as they read inside a sentence. Every name comes from
 * the spec (or a readable form of a vocabulary id); nothing is invented.
 */
import { bossInSentence, bossIsPerson, placeInSentence } from "@gen/spec";
import type { Knowledge } from "./knowledge";
import { count, definite, indefinite, plural, proper } from "./words";

const UNIQUE_KINDS = new Set(["key", "quest", "ability", "weapon", "upgrade"]);
const COUNTABLE = /\b(coin|gem|shard|token|crown|piece|crystal|mark|chip|bead|pearl|star|feather|scale|bone|ring|seed|stone|button|scrap|ember|spark|note|bill|ticket|medal|nugget|bolt|cog|gear|fragment|orb|rune|leaf|petal|sigil|tooth|fang|claw|core|cell|chit|bit)$/i;

const readable = (id: string) => id.replace(/_/g, " ");

export function npcName(k: Knowledge, id: string): string {
  return proper(k.npcs.get(id)?.name || readable(id));
}

export function bossName(k: Knowledge, id: string): string {
  const b = k.bosses.get(id);
  return bossInSentence(b?.name || readable(id), { person: !!b && bossIsPerson(b, [...k.npcs.values()]) });
}

export function enemyName(k: Knowledge, id: string): string {
  return k.enemies.get(id)?.name || readable(id);
}

export function itemName(k: Knowledge, id: string): string {
  return k.items.get(id)?.name || readable(id);
}

/** Currency named by a mass noun ("Glim", "Gold") reads "20 Glim"; countable ones read "20 Coins". */
function isMass(k: Knowledge, id: string): boolean {
  const it = k.items.get(id);
  if (!it) return false;
  // Open-world materials named by a substance read "14 Stone", "8 Coal", "8 Iron Ore".
  if (it.kind === "material") return MASS_MATERIAL.test(it.name.trim());
  return it.kind === "currency" && !COUNTABLE.test(it.name.trim());
}

const MASS_MATERIAL = /(stone|coal|ore|fib(er|re)|wood|clay|sand|cloth|leather|metal|iron|steel|gold|silver|copper|salt|wool|silk|flint|resin|sap|scrap|dust|ash)$/i;

/** One of an item: "the Beacon Key" for unique things, "a Heart Bun" for common ones. */
export function itemOne(k: Knowledge, id: string): string {
  const it = k.items.get(id);
  const name = itemName(k, id);
  if (isMass(k, id)) return name;
  return it && UNIQUE_KINDS.has(it.kind) ? definite(name) : indefinite(name);
}

/** n of an item: "3 Lost Pages", "20 Glim", "the Beacon Key". */
export function itemCount(k: Knowledge, id: string, n: number): string {
  const name = itemName(k, id);
  if (isMass(k, id)) return `${n} ${name}`;
  if (n === 1) return itemOne(k, id);
  return count(n, name);
}

/** Bare plural or mass form: "Ember Shards", "Glim". */
export function itemPlural(k: Knowledge, id: string): string {
  return isMass(k, id) ? itemName(k, id) : plural(itemName(k, id));
}

/** n of an enemy: "a Marsh Slime", "5 Frost Mites". */
export function enemyCount(k: Knowledge, id: string, n: number): string {
  return count(n, enemyName(k, id));
}

/**
 * A landmark inside a sentence: "the Old Mill". Open worlds name their points of interest
 * like places on a map ("Pier Four", "Gull Hall", "the Glass Plaza"), so there the place
 * rule decides the article.
 */
export function landmarkName(k: Knowledge, id: string): string {
  const name = k.landmarks.get(id)?.name || readable(id);
  return k.spec.open ? placeInSentence(name) : definite(name);
}

export function questName(k: Knowledge, id: string): string {
  return proper(k.quests.get(id)?.title || readable(id));
}

export function weaponName(k: Knowledge, id: string): string {
  return definite(k.weapons.get(id)?.name || readable(id));
}

/**
 * How a flag-gated thing opens, as the end of a sentence: "opens with a switch.",
 * "opens when you finish Tunnel-Friend." Mirrors the planner's search order.
 */
export function flagOpens(k: Knowledge, flag: string): string {
  const type = (k.flagSpots.get(flag) ?? [])[0]?.type;
  if (type === "switch") return "opens with a switch.";
  if (type === "pressure_plate") return "opens while its pressure plate is held down.";
  if (type === "torch") return "opens when its torch is lit.";
  for (const act of k.flagActs.get(flag) ?? []) {
    const h = act.home;
    if (h.type === "dialogue") {
      const npc = k.dialogueOwners.get(h.dialogue)?.[0];
      if (npc) return `opens after you talk to ${npcName(k, npc)}.`;
    } else if (h.type === "quest") {
      const q = k.quests.get(h.quest);
      if (!q) continue;
      const last = h.stage < 0 || h.stage === q.stages.length - 1;
      return last ? `opens when you finish ${questName(k, h.quest)}.` : `opens partway through ${questName(k, h.quest)}.`;
    } else {
      const r = k.spec.rules[h.rule];
      if (!r) continue;
      switch (r.on) {
        case "enter_region":
          return `opens when you reach ${placeInSentence(k.regionName(r.ref))}.`;
        case "enter_landmark":
          return `opens when you reach ${landmarkName(k, r.ref)}.`;
        case "boss_defeated":
          return `opens once ${bossName(k, r.ref)} is defeated.`;
        case "item_collected":
          return `opens once you have ${itemOne(k, r.ref)}.`;
        case "quest_done":
          return `opens when you finish ${questName(k, r.ref)}.`;
        case "quest_stage":
          return `opens partway through ${questName(k, r.ref)}.`;
        case "interact":
          if (k.npcs.has(r.ref)) return `opens after you talk to ${npcName(k, r.ref)}.`;
          if (k.objects.has(r.ref)) return `opens after you use ${definite(k.objects.get(r.ref)!.name || "it")}.`;
          break;
        default:
          break;
      }
    }
  }
  return "is shut for now.";
}

export function takeNeed(k: Knowledge, gate: { kind: string; ref: string; n: number }, item: string, have: number): string {
  const it = definite(itemName(k, item));
  switch (gate.kind) {
    case "key":
      return `You need ${itemOne(k, gate.ref)} to take ${it}.`;
    case "items":
      return `You need ${itemCount(k, gate.ref, Math.max(1, gate.n))} to take ${it}. You have ${have}.`;
    case "ability":
      return `You need ${ABILITY_NOUN[gate.ref] ?? "a new ability"} to take ${it}.`;
    case "flag": {
      const opens = flagOpens(k, gate.ref);
      if (!opens.startsWith("opens ")) return `You cannot take ${it} yet.`;
      return `You can take ${it} ${opens.slice(6).replace(/^with a switch\.$/, "after you use a switch.")}`;
    }
    case "quest":
      return `You can take ${it} when you finish ${questName(k, gate.ref)}.`;
    case "boss":
      return `You can take ${it} once ${bossName(k, gate.ref)} is defeated.`;
    case "clear":
      return `You can take ${it} when the enemies nearby are defeated.`;
    default:
      return `You cannot take ${it} yet.`;
  }
}

/** What an ability gate asks for: "The way needs a dash." */
export const ABILITY_NOUN: Record<string, string> = {
  double_jump: "a double jump", dash: "a dash", wall_jump: "a wall jump", glide: "a glide", ground_pound: "a ground pound",
  stomp: "a stomp", sprint: "a sprint", swim: "the ability to swim", shield_block: "a shield", magnet: "a magnet", light: "a light",
};

export function abilityNoun(id: string): string {
  return ABILITY_NOUN[id] ?? `the ${readable(id)} ability`;
}

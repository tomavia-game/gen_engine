/**
 * Tutorial hints and lock messages, written by the engine from the player's
 * actual controls, weapons, abilities and items. Control tokens in braces
 * ({move}, {jump}, {attack}, {secondary}, {special}, {dash}, {interact}, {item})
 * are replaced by the HUD with the key, button or touch control in use.
 *
 * Timing: contextual hints (a first enemy, something to use, a new ability, a
 * locked door, low health) show at once; the opening lessons (move, jump, the
 * starting abilities, the second and third weapon) wait in a queue and come out
 * a few seconds apart so they never pile up.
 */
import type { Weapon } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import type { GateSpec } from "../logic/gates";
import { knowledge } from "./index";
import { ABILITY_NOUN, abilityNoun, bossName, flagOpens, itemCount, itemName, itemOne, npcName, questName, takeNeed, weaponName } from "./names";
import { capitalize, definite, indefinite } from "./words";
import { toolItem } from "./open";

/** Seconds of play between queued lessons. */
export const HINT_GAP = 5;

const NUMBER = ["", "once", "twice", "three times"];

/**
 * #130: an arsenal gun with no rounds at all (the ammo item counts every round, loaded or not) cannot
 * fire, so its lesson says where to get rounds instead: from a shop that sells them, else to pick them up.
 */
function noRoundsLesson(g: Game, w: Weapon): string {
  if (!g.spec.open?.arsenal || !w.ammo || (g.d.state.player.inventory[w.ammo] ?? 0) > 0) return "";
  const k = knowledge(g);
  const name = capitalize(weaponName(k, w.id));
  const shop = g.spec.npcs.find((n) => n.shop.some((x) => x.item === w.ammo));
  return shop
    ? `${name} has no rounds. Buy ${itemOne(k, w.ammo)} from ${npcName(k, shop.id)}.`
    : `${name} has no rounds. Pick up ${itemOne(k, w.ammo)} to load it.`;
}

/** What pressing a weapon's button does, as a sentence with its control token. */
function weaponLesson(g: Game, w: Weapon, token: string): string {
  const name = weaponName(knowledge(g), w.id);
  const dry = noRoundsLesson(g, w);
  if (dry) return dry;
  switch (w.kind) {
    case "melee_swing":
    case "melee_thrust":
    case "melee_spin": {
      const verb = w.kind === "melee_swing" ? `swing ${name}` : w.kind === "melee_thrust" ? `thrust with ${name}` : `spin ${name}`;
      const combo = w.count > 1 ? ` Press it ${NUMBER[Math.min(3, w.count)]} in a row for a combo.` : "";
      return `Press ${token} to ${verb}.${combo}`;
    }
    case "ranged_shot":
      return `Press ${token} to fire ${name}.`;
    case "ranged_charge":
      return `Hold ${token} to charge ${name}, then let go to fire.`;
    case "thrown_bomb":
      return `Press ${token} to throw ${name}. It bursts after a moment.`;
    case "boomerang":
      return `Press ${token} to throw ${name}. It comes back to you.`;
    case "orbit":
    case "aura":
      return `${capitalize(name)} hurts enemies close to you on its own.`;
    case "auto_shot":
      return `${capitalize(name)} fires at the nearest enemy on its own.`;
    case "heal_pulse":
      return `Press ${token} to use ${name} and heal.`;
    default:
      return "";
  }
}

const ABILITY_LESSON: Record<string, (side: boolean) => string> = {
  dash: (side) => (side ? "Press {dash} to dash through the air." : "Press {dash} to roll. You cannot be hurt while rolling."),
  double_jump: () => "Press {jump} again in mid-air to jump a second time.",
  wall_jump: () => "Jump into a wall to slide down it, then press {jump} to kick off it.",
  glide: () => "Hold {jump} while falling to glide.",
  ground_pound: () => "In the air, hold down and press {attack} to slam the ground.",
  stomp: () => "Land on an enemy's head to hurt it and bounce off.",
  sprint: () => "Hold {dash} to sprint.",
  swim: () => "You can swim now. Walk into water to cross it.",
  shield_block: () => "Hold {special} to block. Block just before a hit to send shots back.",
  magnet: () => "Pickups now fly to you from further away.",
  light: () => "You carry a light now. It shows the way through dark places.",
};

/** Abilities worth a lesson at the start of play (the others are passive or explained when they matter). */
const START_LESSONS = new Set(["dash", "double_jump", "wall_jump", "glide", "ground_pound", "stomp", "sprint", "shield_block"]);

const SLOT_TOKEN = { primary: "{attack}", secondary: "{secondary}", special: "{special}" } as const;

/** The engine's text for a hint, or "" when there is nothing true to say. */
export function hintText(g: Game, about: string): string {
  const k = knowledge(g);
  const pv = g.d.state.player;
  switch (about) {
    case "move":
      return g.side ? "Use {move} to run and {jump} to jump. Hold {jump} to jump higher." : "Use {move} to walk.";
    case "jump":
      return "Press {jump} to jump. Hold it to jump higher.";
    case "attack": {
      const w = k.weapons.get(pv.weapons.primary);
      const t = w ? weaponLesson(g, w, SLOT_TOKEN.primary) : "";
      if (t) return t;
      const any = [pv.weapons.secondary, pv.weapons.special].some((id) => {
        const x = k.weapons.get(id);
        return x && x.kind !== "none" && x.kind !== "heal_pulse";
      });
      if (any) return "";
      if (g.side && (g.has("stomp") || g.has("ground_pound"))) return g.has("stomp") ? ABILITY_LESSON.stomp!(true) : ABILITY_LESSON.ground_pound!(true);
      return "You have no weapon. Keep away from enemies.";
    }
    case "secondary":
    case "special": {
      const w = k.weapons.get(pv.weapons[about]);
      return w ? weaponLesson(g, w, SLOT_TOKEN[about]) : "";
    }
    case "item": {
      const id = pv.quickItem;
      return id ? `Press {item} to use ${itemOne(k, id)} when you are hurt.` : "";
    }
    case "low_hp": {
      const id = pv.quickItem;
      return id ? `Your health is low. Press {item} to use ${itemOne(k, id)}.` : "";
    }
    default: {
      if (about.startsWith("weapon:")) {
        const id = about.slice(7);
        const slot = (["primary", "secondary", "special"] as const).find((s) => pv.weapons[s] === id);
        const w = k.weapons.get(id);
        return slot && w ? weaponLesson(g, w, SLOT_TOKEN[slot]) : "";
      }
      const lesson = ABILITY_LESSON[about];
      return lesson ? lesson(g.side) : "";
    }
  }
}

/** "Press {interact} to talk to Fen." for whatever the player can use right now. */
export function interactText(g: Game, e: Entity): string {
  const k = knowledge(g);
  if (e.kind === "npc") return `Press {interact} to talk to ${npcName(k, e.ref)}.`;
  const name = definite(k.objects.get(e.ref)?.name || (k.objectName({ spawn: { kind: "object", ref: e.ref, objectType: e.variant, uid: "", x: 0, y: 0 }, type: e.variant })));
  const verb: Record<string, string> = {
    chest: "open", door: "open", switch: "use", torch: "light", altar: "use", portal: "step into", sign: "read",
    campfire: "rest at", checkpoint: "use",
  };
  return `Press {interact} to ${verb[e.variant] ?? "use"} ${name}.`;
}

/** Opening lessons, queued at the start of play. */
export function openingLessons(g: Game): string[] {
  // Open worlds teach moving in the opening lessons (open/tutorial), with the beacon and the route.
  const out = g.spec.open ? [] : ["move"];
  for (const a of g.d.state.player.abilities) if (START_LESSONS.has(a)) out.push(a);
  return out;
}

/** Queue a lesson to show after the ones before it, HINT_GAP seconds apart. */
export function queueHint(g: Game, about: string): void {
  const q = (g.d.hintQ ??= []);
  if (g.d.hints.includes(about) || q.includes(about)) return;
  q.push(about);
}

/** Per tick: release the next queued lesson when its turn comes; warn about low health. No allocation. */
export function pumpHints(g: Game): void {
  const d = g.d;
  const q = d.hintQ;
  if (q && q.length && d.playTime - (d.hintT ?? -1e9) >= HINT_GAP) {
    const about = q.shift()!;
    g.hint(about);
  }
  const p = g.player;
  if (p.alive && d.state.player.quickItem && p.hp < p.maxHp * 0.35 && !d.hints.includes("low_hp")) g.hint("low_hp");
}

export function takeText(g: Game, gate: GateSpec, item: string): string {
  const k = knowledge(g);
  const from = gate.kind === "ability" ? k.abilityItems.get(gate.ref)?.[0] : undefined;
  return `${takeNeed(k, gate, item, g.d.state.player.inventory[gate.ref] ?? 0)}${from ? ` Find ${definite(itemName(k, from))}.` : ""}`;
}

/**
 * Why something is shut, in plain words, for the player who just bumped into it:
 * "This door needs the Beacon Key." `subject` is "This door", "This way", "This chest"...
 */
export function lockedText(g: Game, gate: GateSpec, subject: string): string {
  const k = knowledge(g);
  switch (gate.kind) {
    case "key":
      return `${subject} needs ${itemOne(k, gate.ref)}.`;
    case "items": {
      const n = Math.max(1, gate.n);
      return `${subject} needs ${itemCount(k, gate.ref, n)}. You have ${g.d.state.player.inventory[gate.ref] ?? 0}.`;
    }
    case "ability": {
      const item = k.spec.items.find((i) => i.kind === "ability" && i.ref === gate.ref);
      const noun = ABILITY_NOUN[gate.ref] ? abilityNoun(gate.ref) : "a new ability";
      return `${subject} needs ${noun}.${item ? ` Find ${definite(itemName(k, item.id))}.` : ""}`;
    }
    case "flag":
      return `${subject} ${flagOpens(k, gate.ref)}`;
    case "quest":
      return `${subject} opens when you finish ${questName(k, gate.ref)}.`;
    case "boss":
      return `${subject} opens once ${bossName(k, gate.ref)} is defeated.`;
    case "clear":
      return `${subject} opens when the enemies nearby are defeated.`;
    // Open worlds (docs/OPENWORLD.md): a seal broken with a tool, a faction's trust, a vehicle that crosses.
    case "tool": {
      const tier = Math.max(1, gate.n);
      const id = toolItem(k.spec, gate.ref, tier);
      const tool = id ? itemOne(k, id) : `a stronger ${gate.ref.replace(/_/g, " ")}`;
      return `${subject} needs ${tool} to break through.`;
    }
    case "rep": {
      const f = k.spec.factions?.find((x) => x.id === gate.ref);
      return `${subject} opens once ${f ? definite(f.name) : "the locals"} trust you more.`;
    }
    case "vehicle":
      return `${subject} needs ${indefinite(gate.ref.replace(/_/g, " "))} to cross.`;
    default:
      return `${subject} is shut for now.`;
  }
}

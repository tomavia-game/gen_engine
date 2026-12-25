import type { Weapon } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import type { GateSpec } from "../logic/gates";
import { knowledge } from "./index";
import { ABILITY_NOUN, abilityNoun, bossName, flagOpens, itemCount, itemName, itemOne, npcName, questName, takeNeed, weaponName } from "./names";
import { capitalize, definite, indefinite } from "./words";
import { toolItem } from "./open";

export const HINT_GAP = 5;

const NUMBER = ["", "once", "twice", "three times"];

function noRoundsLesson(g: Game, w: Weapon): string {
  if (!g.spec.open?.arsenal || !w.ammo || (g.d.state.player.inventory[w.ammo] ?? 0) > 0) return "";
  const k = knowledge(g);
  const name = capitalize(weaponName(k, w.id));
  const shop = g.spec.npcs.find((n) => n.shop.some((x) => x.item === w.ammo));
  return shop
    ? `${name} has no rounds. Buy ${itemOne(k, w.ammo)} from ${npcName(k, shop.id)}.`
    : `${name} has no rounds. Pick up ${itemOne(k, w.ammo)} to load it.`;
}

function weaponLesson(g: Game, w: Weapon, token: string): string {
  const name = weaponName(knowledge(g), w.id);
  const dry = noRoundsLesson(g, w);
  if (dry) return dry;
  switch (w.kind) {
    case "melee_swing":
    case "melee_thrust":
    case "melee_spin": {
      const verb = w.kind === "melee_swing" ? `swing ${name}` : w.kind === "melee_thrust" ? `thrust with ${name}` : `spin ${name}`;
      const combo = w.count > 1 ? ` Press it ${NUMBER[Math.min(3, w.count)]!} quickly for a combo.` : "";
      return `Press ${token} to ${verb}.${combo}`;
    }
    case "ranged_shot":
      return `Press ${token} to fire ${name}.`;
    case "ranged_charge":
      return `Hold ${token} to charge ${name}, and let go to fire.`;
    case "thrown_bomb":
      return `Press ${token} to throw ${name}.`;
    case "boomerang":
      return `Press ${token} to throw ${name}. It comes back to you.`;
    case "orbit":
    case "aura":
      return `${capitalize(name)} hurts enemies near you.`;
    case "auto_shot":
      return `${capitalize(name)} fires by itself.`;
    case "heal_pulse":
      return `Press ${token} to heal with ${name}.`;
    default:
      return "";
  }
}

const ABILITY_LESSON: Record<string, (side: boolean) => string> = {
  dash: (side) => (side ? "Press {dash} to dash, also in the air." : "Press {dash} to roll. Attacks miss you while you roll."),
  double_jump: () => "Press {jump} again in the air to jump a second time.",
  wall_jump: () => "Press {jump} while you slide down a wall to jump off it.",
  glide: () => "Hold {jump} while falling to glide.",
  ground_pound: () => "In the air, hold down and press {attack} to slam into the ground.",
  stomp: () => "Land on an enemy's head to hurt it.",
  sprint: () => "Hold {dash} to sprint.",
  swim: () => "You can go into the water now, because you know how to swim.",
  shield_block: () => "Hold {special} to block. If you block just before a shot hits you, it flies back.",
  magnet: () => "Items on the ground now come to you from further away.",
  light: () => "You now carry a light, so you can see in the dark.",
};

const START_LESSONS = new Set(["dash", "double_jump", "wall_jump", "glide", "ground_pound", "stomp", "sprint", "shield_block"]);

const SLOT_TOKEN = { primary: "{attack}", secondary: "{secondary}", special: "{special}" } as const;

export function hintText(g: Game, about: string): string {
  const k = knowledge(g);
  const pv = g.d.state.player;
  switch (about) {
    case "move":
      return g.side ? "Use {move} to run and {jump} to jump. Hold {jump} to go higher." : "Use {move} to walk.";
    case "jump":
      return "Press {jump} to jump. Hold it to go higher.";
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
      return "You have no weapon, so keep away from enemies.";
    }
    case "secondary":
    case "special": {
      const w = k.weapons.get(pv.weapons[about]);
      return w ? weaponLesson(g, w, SLOT_TOKEN[about]) : "";
    }
    case "item": {
      const id = pv.quickItem;
      return id ? `Press {item} to use ${itemOne(k, id)}.` : "";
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

export function openingLessons(g: Game): string[] {
  const out = g.spec.open ? [] : ["move"];
  for (const a of g.d.state.player.abilities) if (START_LESSONS.has(a)) out.push(a);
  return out;
}

export function queueHint(g: Game, about: string): void {
  const q = (g.d.hintQ ??= []);
  if (g.d.hints.includes(about) || q.includes(about)) return;
  q.push(about);
}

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
      return `${subject} opens when the enemies here are defeated.`;
    case "tool": {
      const tier = Math.max(1, gate.n);
      const id = toolItem(k.spec, gate.ref, tier);
      const tool = id ? itemOne(k, id) : `a stronger ${gate.ref.replace(/_/g, " ")}`;
      return `${subject} needs ${tool}.`;
    }
    case "rep": {
      const f = k.spec.factions?.find((x) => x.id === gate.ref);
      return `${subject} opens once ${f ? definite(f.name) : "the locals"} trust you more.`;
    }
    case "vehicle":
      return `${subject} needs ${indefinite(gate.ref.replace(/_/g, " "))} to cross.`;
    default:
      return `${subject} cannot be opened yet.`;
  }
}

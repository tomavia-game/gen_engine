/** Player-facing words derived from the spec and state. Pure helpers. */
import { Flag, type EntityView, type GameSpec, type PlayerView, type SimState } from "@gen/spec";
import type { Action } from "../input/bindings";
import { humanize } from "./notices";

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m % 60).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

const OBJECT_VERBS: Record<string, string> = {
  chest: "Open", door: "Open", switch: "Use", sign: "Read", portal: "Enter", altar: "Use", torch: "Light",
  checkpoint: "Rest", campfire: "Rest", pickup: "Take", push_block: "Push", pylon: "Use",
};

export interface InteractLabel {
  verb: string;
  name: string;
}

/** The nearest thing the player can use right now, as "Talk · Old Tamsin". */
export function interactTarget(state: SimState, spec: GameSpec): InteractLabel | null {
  const e = state.entities.find((x: EntityView) => (x.flags & Flag.Interactable) !== 0 && x.kind !== "player");
  if (!e) return null;
  if (e.kind === "npc") {
    const npc = spec.npcs.find((n) => n.id === e.ref);
    const verb = npc && !npc.dialogue && npc.shop.length ? "Shop" : "Talk";
    return { verb, name: npc?.name ?? humanize(e.ref) };
  }
  if (e.kind === "pickup") {
    const item = spec.items.find((i) => i.id === e.ref);
    return { verb: "Take", name: item?.name ?? humanize(e.ref) };
  }
  const obj = spec.objects.find((o) => o.id === e.ref);
  const type = obj?.type ?? e.ref;
  return { verb: OBJECT_VERBS[type] ?? "Use", name: obj?.name || (obj ? humanize(obj.type) : humanize(e.ref)) };
}

/** What an action does in this game, named after the weapon or ability behind it. */
export function actionName(action: Action | "move" | "aim", spec: GameSpec, player: PlayerView): string {
  const weapon = (id: string) => spec.weapons.find((w) => w.id === id)?.name ?? (id ? humanize(id) : "");
  switch (action) {
    case "move": return "Move";
    case "aim": return "Aim";
    case "jump": return "Jump";
    case "attack": return weapon(player.weapons.primary) || "Attack";
    case "secondary": return weapon(player.weapons.secondary) || "Secondary";
    case "special":
      return weapon(player.weapons.special) || (player.abilities.includes("shield_block") ? "Block" : "Special");
    case "dash":
      if (player.abilities.includes("sprint") && !player.abilities.includes("dash")) return "Sprint";
      return spec.meta.view === "top" ? "Dodge" : "Dash";
    case "interact": return "Interact";
    case "item": {
      const it = spec.items.find((i) => i.id === player.quickItem);
      return it ? `Use ${it.name}` : "Use item";
    }
    case "pause": return "Pause";
  }
}

/** The action a hint or ability teaches, for showing its button. */
export function actionForTopic(about: string | undefined): Action | "move" | null {
  switch (about) {
    case "move": return "move";
    case "jump":
    case "double_jump":
    case "wall_jump":
    case "glide":
    case "ground_pound":
    case "stomp": return "jump";
    case "attack": return "attack";
    case "dash":
    case "sprint": return "dash";
    case "interact": return "interact";
    case "shield_block":
    case "special": return "special";
    case "secondary": return "secondary";
    case "item": return "item";
    default: return null;
  }
}

/** Collectible items with a goal, taken from a collect objective that names them. */
export function collectibleGoal(spec: GameSpec, itemId: string): number {
  let goal = 0;
  for (const q of spec.quests) for (const s of q.stages) {
    if (s.objective.type === "collect" && s.objective.ref === itemId) goal = Math.max(goal, s.objective.n);
  }
  return goal;
}

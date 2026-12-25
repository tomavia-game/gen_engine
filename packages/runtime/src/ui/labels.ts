import { BUILD_LOOK, Flag, holdOf, vehicleWords, type EntityView, type GameSpec, type PlayerView, type SimState } from "@gen/spec";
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
  chest: "Open", door: "Open", switch: "Pull", sign: "Read", portal: "Enter", altar: "Use", torch: "Light",
  checkpoint: "Rest", campfire: "Rest", pickup: "Take", push_block: "Push", pylon: "Use",
};

const OBJECT_PREP: Record<string, string> = { checkpoint: "at", campfire: "at" };

export interface InteractLabel {
  verb: string;
  name: string;
  phrase: string;
}

export function interactTarget(state: SimState, spec: GameSpec): InteractLabel | null {
  const e = state.entities.find((x: EntityView) => (x.flags & Flag.Interactable) !== 0 && x.kind !== "player");
  if (!e) return null;
  if (e.kind === "npc") {
    const npc = spec.npcs.find((n) => n.id === e.ref);
    const job = !!state.open?.markers.some((m) => m.entity === e.id && m.id.startsWith("mission:"));
    const shop = !!npc && !npc.dialogue && npc.shop.length > 0 && !job;
    const name = npc?.name ?? humanize(e.ref);
    return shop ? { verb: "Shop", name, phrase: `Shop with ${name}` } : { verb: "Talk", name, phrase: `Talk to ${name}` };
  }
  if (e.kind === "vehicle") {
    const v = spec.vehicles?.find((x) => x.id === e.ref);
    const name = v?.name ?? humanize(e.ref);
    const getIn = vehicleWords(v?.kind).getIn;
    const verb = getIn[0]!.toUpperCase() + getIn.slice(1);
    return { verb, name, phrase: `${verb} ${/^the /i.test(name) ? name : `the ${name}`}` };
  }
  if (e.kind === "pickup") {
    const item = spec.items.find((i) => i.id === e.ref);
    const name = item?.name ?? humanize(e.ref);
    return { verb: "Take", name, phrase: `Take ${name}` };
  }
  if (e.kind === "object" && e.variant in BUILD_LOOK) {
    const built = holdOf(spec)?.builds.find((b) => b.id === e.ref)?.name;
    return { verb: "Build", name: built ?? "Empty ground", phrase: built ? `Mend or replace ${built}` : "Build here" };
  }
  const obj = spec.objects.find((o) => o.id === e.ref);
  const generated = !obj && /_o\d+$/.test(e.ref) && !!e.variant;
  const type = obj?.type ?? (generated ? e.variant : e.ref);
  const verb = OBJECT_VERBS[type] ?? "Use";
  const name = obj?.name || humanize(type);
  const noun = obj?.name || name.toLowerCase();
  if (type === "portal" && obj?.text) {
    const region = spec.regions.find((r) => r.id === obj.text);
    if (region) return { verb: "Travel", name, phrase: `Travel to ${region.name}` };
  }
  const prep = OBJECT_PREP[type];
  return { verb, name, phrase: prep ? `${verb} ${prep} ${obj?.name ? noun : `the ${noun}`}` : `${verb} ${noun}` };
}

export function interactBubble(e: Pick<EntityView, "flags" | "kind" | "ref">, spec: Pick<GameSpec, "blocks">): boolean {
  if ((e.flags & Flag.Interactable) === 0 || e.kind === "player") return false;
  if (e.kind === "object" && !!spec.blocks?.some((b) => b.id === e.ref)) return false;
  return true;
}

export function actionName(action: Action | "move" | "aim", spec: GameSpec, player: PlayerView): string {
  const weapon = (id: string) => spec.weapons.find((w) => w.id === id)?.name ?? (id ? humanize(id) : "");
  switch (action) {
    case "move": return "Move";
    case "aim": return "Aim";
    case "jump": return "Jump";
    case "attack": return weapon(player.weapons.primary) || "Attack";
    case "secondary": return weapon(player.weapons.secondary) || "Second weapon";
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
    case "power": return spec.signature?.name || "Use your power";
    case "pause": return "Pause";
  }
}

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
    case "power": return "power";
    default: return null;
  }
}

export function collectibleGoal(spec: GameSpec, itemId: string): number {
  let goal = 0;
  for (const q of spec.quests) for (const s of q.stages) {
    if (s.objective.type === "collect" && s.objective.ref === itemId) goal = Math.max(goal, s.objective.n);
  }
  return goal;
}

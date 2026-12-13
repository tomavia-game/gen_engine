/**
 * The walk-in metric (issue #16): how long a player takes from a giver's front door to the giver's offer. Givers
 * stand indoors, behind counters, beside signs; a door a person misses or a sign that takes the E press shows up
 * here as seconds. From outside the door of the building the mission's giver stands in, the bot takes the mission
 * (walk in, walk up, press E, accept) and the run ends when the mission is active.
 */
import type { Area, BuiltWorld, GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { MissionStart } from "../../open/plan";
import { OpenBot } from "./bot";
import { missionDirector } from "./director";
import { besidePoint, startInjection } from "./start";

/** Simulated seconds a walk-in may take before it counts as failed. */
export const WALK_IN_CAP = 60;

export interface WalkIn {
  quest: string;
  giver: string;
  /** The interior the giver stands in. */
  inside: string;
  /** Simulated seconds from the door to the offer accepted. */
  seconds: number;
  ok: boolean;
}

/** The area holding a giver and, when it is an interior, the open-area point outside its door. */
function giverDoor(world: BuiltWorld, giver: string): { inside: string; host: string; at: { x: number; y: number } } | null {
  const ids = Object.keys(world.areas);
  const inside = ids.find((id) => world.areas[id]!.spawns.some((s) => s.kind === "npc" && s.ref === giver));
  if (!inside || world.areas[inside]!.open) return null;
  for (const id of ids) {
    const h = world.areas[id]! as Area;
    if (!h.open) continue;
    const ex = h.exits.find((e) => e.toArea === inside);
    if (!ex) continue;
    // Just outside the door, on the street side (besidePoint prefers south: doors face the street).
    return { inside, host: id, at: besidePoint(h, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2) };
  }
  return null;
}

/** Take `start` from its giver, starting outside the giver's front door. Null when the giver is not indoors. */
export function walkIn(spec: GameSpec, world: BuiltWorld, seed: number, start: MissionStart, cap = WALK_IN_CAP): WalkIn | null {
  if (!start.giver) return null;
  const door = giverDoor(world, start.giver);
  if (!door) return null;
  const sim = createSim({ spec, world, seed, autostart: true });
  const inj = startInjection(spec, start);
  inj.area = door.host;
  inj.pos = door.at;
  sim.inject(inj);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed, softlockSeconds: cap });
  bot.quest = start.quest;
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  const taken = () => sim.state.quests.find((q) => q.id === start.quest)?.state !== "inactive";
  const res = bot.run(taken, cap);
  return { quest: start.quest, giver: start.giver, inside: door.inside, seconds: res.seconds, ok: taken() };
}

/** Every mission of a plan whose giver stands indoors, walked into on one seed. */
export function walkIns(spec: GameSpec, world: BuiltWorld, seed: number, starts: readonly MissionStart[], cap = WALK_IN_CAP): WalkIn[] {
  const out: WalkIn[] = [];
  const seen = new Set<string>();
  for (const s of starts) {
    // One walk per giver: the door, the counter and the sign are the same for each of their missions.
    if (!s.giver || seen.has(s.giver)) continue;
    seen.add(s.giver);
    const w = walkIn(spec, world, seed, s, cap);
    if (w) out.push(w);
  }
  return out;
}

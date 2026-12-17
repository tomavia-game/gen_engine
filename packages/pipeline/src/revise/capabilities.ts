/**
 * What the engine cannot make, written once (GitHub #266). The request reader (triage.ts) is given these lines in
 * its prompt as plain sentences, so a request that needs one of them is answered "not supported" by the one cheap
 * reading call, before any rewrite. Where a request's own words make the need certain for this game (`words`), the
 * reading is refused in code too, whatever the reader answered and when the reading call failed.
 *
 * Each line states only what the vocabulary makes certain (packages/spec/src/vocab.ts, docs/ARCHITECTURE.md):
 * vehicles exist only in open worlds and come in VEHICLE_KINDS; a day-and-night clock exists only in an open world
 * (OpenWorld.clock); a place's light (LIGHTING) and weather (WEATHER) are its own settings, and the action
 * set_weather changes the weather; dying is `lose.death` respawn or permadeath, with no count of lives; a defend
 * target that falls restarts its step (sim logic/defend.ts). Streams that add one of these to the engine change or
 * remove its line here, in the same commit.
 */
import type { GameSpec } from "@gen/spec";

export interface Capability {
  id: string;
  /** The sentence the reader is given, and the reason the creator reads when `words` refuse a request. */
  line: string;
  /** Whether the line is true of this game. */
  applies: (spec: GameSpec) => boolean;
  /** Words that make the need certain: a request matching them is not supported in this game, read in code. */
  words?: RegExp;
}

const open = (s: GameSpec) => !!s.open;
const always = () => true;

const VEHICLE = "(?:cars?|trucks?|vans?|buses|bus|motorbikes?|motorcycles?|bikes?|scooters?|boats?|ships?|horses?|vehicles?)";

export const CAPABILITIES: readonly Capability[] = [
  { id: "players", line: "Games are for one player: there is no multiplayer, co-op or online play.", applies: always },
  { id: "kind", line: "A game stays the kind of game it was made as: it cannot become a card, strategy, rhythm or turn-based game.", applies: always },
  { id: "view", line: "A game keeps the view it was made with (side view or top-down); there is no 3D or first-person view.", applies: (s) => !open(s) },
  {
    id: "vehicles", line: "This game has no vehicles: cars, bikes, boats and mounts to drive or ride exist only in open-world games.", applies: (s) => !open(s),
    words: new RegExp(`\\b(drive|drives|driving|ride|rides|riding)\\s+(?:a|an|the|my|our|their|some)?\\s*${VEHICLE}\\b|\\bheadlights?\\b`, "i"),
  },
  { id: "vehicle_kinds", line: "Vehicles are the engine's own kinds (car, fast car, truck, bike, mount, cart, boat, hover-bike), each moving its own fixed way: no new ways for a vehicle to move.", applies: open },
  {
    id: "aircraft", line: "There are no aircraft to fly: no planes, helicopters, jets or spaceships for the player to pilot.", applies: always,
    words: /\b(fly|flies|flying|pilot|piloting)\s+(?:a|an|the|my|our)?\s*(plane|aeroplane|airplane|helicopter|jet|airship|spaceship|space ship)s?\b|\b(plane|aeroplane|airplane|helicopter|jet|airship|spaceship)s?\s+(?:that\s+)?(?:i|you|the player|we)\s+can\s+(fly|pilot)\b/i,
  },
  {
    id: "clock", line: "Time does not pass in this game: each place has its own fixed light (day, dusk, night, dark and the like), so there is no day-and-night cycle and night never falls.", applies: (s) => !open(s),
    words: /\b(day[- ]?(?:and[- ]?|\/)?night\s+(cycle|clock)|day\/night|night\s*falls|nightfall|time of day (?:passes|changes)|night comes)\b/i,
  },
  {
    id: "weather", line: "Weather is a look: each place has its own (rain, snow, fog, storm and the like) and an event can change it, but weather never changes how the game plays.", applies: always,
    // How often weather comes, how long it stays and what it does to the player: none of it is a setting (round C's sandstorms).
    words: /\b(?:sand|snow|rain|thunder|dust)?storms?\b[^.]{0,40}\b(?:more often|less often|more frequent|oftener|last(?:s|ing)? (?:longer|shorter)|hurt|damage|slow (?:me|you|the player))|\bweather\b[^.]{0,40}\b(?:more often|change(?:s)? (?:more|over time)|hurt|damage|affect(?:s)? (?:play|me|the player))/i,
  },
  { id: "lives", line: "There is no count of lives: when the hero falls the game either returns them to a checkpoint or ends the run.", applies: always },
  // True to the engine: a rule or a dialogue choice can carry the `lose` action (vocab.ts; the guide already reads a
  // choice whose other answer loses, sim guide/plan.ts). The earlier line said a game is lost only by a fall or a time
  // limit, and "naming the wrong guest loses" was refused for it (Pearls in the Snow, GitHub #289).
  { id: "losing", line: "A game can be lost when the hero falls with no way back, when an overall time limit runs out, or when a rule or an answer in a conversation ends it (naming the wrong suspect, for one); in an open world a mission can also fail by its own conditions. A guarded thing that falls starts its step again, except that a game with waves to survive can be made to end when the thing guarded there falls.", applies: always },
  { id: "physics", line: "There is no physics simulation: things do not tumble, stack or ragdoll.", applies: always },
  { id: "voices", line: "There are no recorded voices: characters speak in text.", applies: always },
  { id: "services", line: "There are no online services: no leaderboards, achievements or purchases.", applies: always },
];

/** The lines true of this game, for the reader's prompt. */
export function cannotLines(spec: GameSpec): string[] {
  return CAPABILITIES.filter((c) => c.applies(spec)).map((c) => c.line);
}

/** The capability whose words this request matches in this game: the request cannot be made here. */
export function cannotMake(spec: GameSpec, request: string): Capability | undefined {
  return CAPABILITIES.find((c) => c.words && c.applies(spec) && c.words.test(request));
}

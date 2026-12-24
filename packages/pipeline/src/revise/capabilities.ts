import type { GameSpec } from "@gen/spec";

export interface Capability {
  id: string;
  line: string;
  applies: (spec: GameSpec) => boolean;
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
    words: /\b(?:sand|snow|rain|thunder|dust)?storms?\b[^.]{0,40}\b(?:more often|less often|more frequent|oftener|last(?:s|ing)? (?:longer|shorter)|hurt|damage|slow (?:me|you|the player))|\bweather\b[^.]{0,40}\b(?:more often|change(?:s)? (?:more|over time)|hurt|damage|affect(?:s)? (?:play|me|the player))/i,
  },
  { id: "lives", line: "There is no count of lives: when the hero falls the game either returns them to a checkpoint or ends the run.", applies: always },
  { id: "losing", line: "A game can be lost when the hero falls with no way back, when an overall time limit runs out, or when a rule or an answer in a conversation ends it (naming the wrong suspect, for one); in an open world a mission can also fail by its own conditions. A guarded thing that falls starts its step again, except that a game with waves to survive can be made to end when the thing guarded there falls.", applies: always },
  { id: "physics", line: "There is no physics simulation: things do not tumble, stack or ragdoll.", applies: always },
  { id: "voices", line: "There are no recorded voices: characters speak in text.", applies: always },
  { id: "services", line: "There are no online services: no leaderboards, achievements or purchases.", applies: always },
];

export function cannotLines(spec: GameSpec): string[] {
  return CAPABILITIES.filter((c) => c.applies(spec)).map((c) => c.line);
}

export function cannotMake(spec: GameSpec, request: string): Capability | undefined {
  return CAPABILITIES.find((c) => c.words && c.applies(spec) && c.words.test(request));
}

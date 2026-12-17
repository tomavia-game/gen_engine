/** Shapes of the open-world bot: what its director asks for, and how a run ends. */

/**
 * One thing to do now. Positions are in the area named by `area`; the body finds the
 * way there (exits, roads, the local window) and does the obvious thing on arrival.
 */
export type Goal =
  /** `drive`: the vehicle itself must arrive (deliver it, race, drive to): stay in it until within r. */
  /** `brake`: inside r, brake rather than coast (a car keeping its distance behind a moving target). */
  | { kind: "go"; area: string; x: number; y: number; r: number; why: string; exit?: boolean; feet?: boolean; drive?: boolean; brake?: boolean }
  /** Interact with an NPC (talk, take a mission, hand something over). */
  | { kind: "talk"; area: string; npc: string; x: number; y: number; why: string }
  /** Interact with an object (a switch, a chest, a station). */
  | { kind: "use"; area: string; ref: string; entity?: number; x: number; y: number; why: string }
  /** Break an object or wreck a vehicle by hitting it. */
  | { kind: "smash"; area: string; entity: number; x: number; y: number; why: string }
  /** Fight enemies with these refs (any hostile when empty) near a point. */
  | { kind: "hunt"; area: string; refs: string[]; x: number; y: number; why: string }
  | { kind: "boss"; area: string; ref: string; x: number; y: number; why: string }
  /** Get into this vehicle entity. */
  | { kind: "board"; area: string; entity: number; x: number; y: number; why: string }
  /** Stand still and defend (a target that moves to the bot, a timer that runs out). */
  | { kind: "hold"; area: string; x: number; y: number; why: string }
  /** Chase a moving target (a vehicle or a runner): drive after it, ram it, shoot it. */
  | { kind: "chase"; area: string; entity: number; x: number; y: number; why: string }
  /** Lose the pursuit: get out of sight and out of the search circle. */
  /** outrun: no garage and no building to wait in, only the chase itself (the escape probe, escape.ts). */
  | { kind: "escape"; why: string; outrun?: boolean }
  /** Push a block onto a pressure plate (a puzzle in a special region): the regional push solver plays it. */
  | { kind: "push"; area: string; plate: { x: number; y: number }; block: { x: number; y: number }; why: string }
  /** Mine the block on this tile (stand next to it and swing). */
  | { kind: "mine"; area: string; x: number; y: number; why: string }
  /** Craft a recipe n times (at its station when it has one: the station block's tile is x, y). */
  | { kind: "craft"; recipe: string; n: number; why: string; station?: { x: number; y: number } }
  /** Place a block item on this tile (build mode). */
  | { kind: "place"; area: string; item: string; x: number; y: number; why: string }
  /** Feed a wild animal the food it is tamed with (walk up to it and press interact). */
  | { kind: "feed"; area: string; entity: number; x: number; y: number; why: string }
  /** Fish: stand at x, y on the water's edge, face the water tile at wx, wy, cast, and reel in on the bite. */
  | { kind: "fish"; area: string; x: number; y: number; wx: number; wy: number; why: string }
  /** Sleep in the bed object at this tile. */
  | { kind: "sleep"; area: string; x: number; y: number; why: string }
  /** A skill takes over this tick (gathering, crafting, building); it steps the sim itself. */
  | { kind: "skill"; name: string; why: string }
  | { kind: "stuck"; why: string; note: string };

export const goalKey = (g: Goal): string => {
  switch (g.kind) {
    case "talk": return `talk:${g.area}:${g.npc}`;
    case "use": return `use:${g.area}:${g.ref}`;
    case "smash": case "board": case "chase": case "feed": return `${g.kind}:${g.entity}`;
    case "hunt": return `hunt:${g.area}:${g.refs.join(",")}`;
    case "boss": return `boss:${g.ref}`;
    case "escape": return "escape";
    case "skill": return `skill:${g.name}:${g.why}`;
    case "craft": return `craft:${g.recipe}`;
    case "place": return `place:${g.item}:${Math.floor(g.x)},${Math.floor(g.y)}`;
    case "push":
      return `push:${g.area}:${Math.floor(g.plate.x)},${Math.floor(g.plate.y)}`;
    case "mine": return `mine:${Math.floor(g.x)},${Math.floor(g.y)}`;
    case "stuck": return `stuck:${g.why}`;
    default: return `${g.kind}:${g.area}:${Math.round(g.x)},${Math.round(g.y)}`;
  }
};

export interface OpenStuck {
  area: string;
  x: number;
  y: number;
  /** District (region id) under the bot, or the area's region. */
  district: string;
  /** What the bot was working on: the mission stage and the goal. */
  objective: string;
  note: string;
}

export interface OpenRunResult {
  /** done: the run's goal held (a mission passed, a tier crafted); won: the game was won. */
  outcome: "done" | "won" | "timeout" | "softlock" | "lost" | "error" | "failed";
  /** Simulated seconds played in this run. */
  seconds: number;
  /** CPU milliseconds the run took (bot and sim together). */
  cpuMs: number;
  deaths: number;
  /** Retries of failed mission stages. */
  retries: number;
  /** Stages failed on purpose and retried (OpenBotOptions.drill). */
  drills?: number;
  /** Seconds spent driving. */
  drove: number;
  /** Stages (0-based) of the bot's quest that began and passed within one step: never played (unplayed.ts). */
  unplayed?: number[];
  /** Craft lines of the guide that stood without their inputs during the run (guidewatch.ts). */
  guideFaults?: import("./guidewatch").GuideFault[];
  /** Race stages (0-based) of the bot's quest that passed within `RACE_MIN_SECONDS` of beginning: no race was driven. */
  shortRaces?: number[];
  stuck?: OpenStuck;
  error?: string;
  log: string[];
}

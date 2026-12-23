/**
 * The `how` lines (GuideView.how): for each step the guide can show, the control and
 * the method in one plain sentence with the same control tokens hints use ({interact},
 * {attack}, {move}, {craft}, {build}, {map}...). The instruction says what and where;
 * this line says which button and what to do with it, so a first-time player never has
 * to guess. Open worlds only: the guide fills `how` only when `spec.open` is set.
 *
 * Keys follow guide/registry.ts: objective types, `gate:<kind>`, and `step:<what>` for
 * the steps the planner works back through. Every objective type and gate kind that an
 * open world can use has an entry here; the fleshing-out objectives (tail, discover,
 * tame, job, buy) get a plain default that their own systems may replace.
 */
import type { Game } from "../game";
import { HOW_GUIDES, type HowCtx, type HowGuide } from "./registry";
import { rideWords } from "./ride";
import { capitalize, indefinite } from "./words";

/** Does the player fight with guns (the arsenal) rather than a swing? */
const guns = (g: Game) => !!g.spec.open?.arsenal;

/** "press {attack} to fire" or "hit it with {attack}" for the game's fighting. */
const attackWords = (g: Game) => (guns(g) ? "Aim at it and press {attack} to fire" : "Hit it with {attack}");

/** The vehicle an objective or gate is about (an id or a kind), for its words. */
const rideRef = (h: HowCtx) => (h.o && ["drive", "steal", "race", "chase"].includes(h.o.type) ? h.o.ref : h.gate?.kind === "vehicle" ? h.gate.ref : "");

const enterVehicle: HowGuide = (h) =>
  h.driving ? "Steer with {move}. Follow the route on the minimap." : `Walk up to it and press {interact} to ${rideWords(h.g, rideRef(h)).getIn}, then steer with {move}.`;

const reach: HowGuide = ({ g, driving }) => {
  const car = !driving && (g.spec.vehicles ?? []).some((v) => v.traffic > 0 || v.kind === "mount");
  const w = rideWords(g);
  return `Follow the route on the minimap to the marker.${car ? ` Press {interact} beside ${indefinite(w.noun)} to ${w.getIn} and get there faster.` : ""}`;
};

const talk: HowGuide = ({ name }) => (name ? `Walk up to ${name} and press {interact}.` : "Walk up to them and press {interact}.");

const fight: HowGuide = ({ g }) => `${attackWords(g)}. Keep moving with {move} so you are hard to hit.`;

const STEPS: Record<string, HowGuide> = {
  "step:talk": talk,
  "step:buy": ({ name }) => `Press {interact} beside ${name || "the seller"} to open the shop, then pick what you want.`,
  "step:pickup": () => "Walk over it to pick it up.",
  "step:open": () => "Stand next to it and press {interact} to open it.",
  "step:break": ({ g }) => `${attackWords(g)} until it breaks.`,
  "step:use": () => "Stand next to it and press {interact}.",
  "step:push": () => "Walk up against it and keep walking to push it one step at a time.",
  "step:stand": () => "Walk onto it and stand there.",
  "step:fight": fight,
  "step:mine": () => "Stand next to it and hit it with {attack}. The best tool you carry is used for you.",
  "step:craft": ({ name }) => `Press {craft} to open crafting, pick ${name || "the recipe"} and make it.`,
  "step:station": () => "Press {build} to hold a block from your bag, aim at a free spot and press {attack} to place it.",
  "step:place": () => "Press {build}, pick the block, aim at a free spot and press {attack} to place it.",
  "step:enter_vehicle": enterVehicle,
  "step:reach": reach,
  // G2: a step inside a building from the street, or out of one.
  // Doors take walkers only (logic/index.ts checkExits): a rider gets off first.
  "step:enter": ({ g, driving }) =>
    `${driving ? `${capitalize(rideWords(g).getOut)}, then walk` : "Walk"} through its door to go in. The marker shows the door.`,
  "step:leave": () => "Walk out through the door to go back outside.",
};

const OBJECTIVES: Record<string, HowGuide> = {
  reach,
  talk,
  defeat: fight,
  collect: () => "Walk over them to pick them up. Open containers with {interact}.",
  deliver: ({ name }) => `Carry it to ${name || "them"}, walk up and press {interact} to hand it over.`,
  // By what the object is: some are used by walking onto them or by breaking them, not with a press.
  activate: ({ g, o }) => {
    const ref = o?.ref ?? "";
    const obj = g.spec.objects.find((x) => x.id === ref);
    switch (obj?.type ?? ref) {
      case "door": {
        // A gated door opens by itself for whoever meets its gate; only a plain door takes a press.
        if (!obj?.gate) return "Stand next to it and press {interact}.";
        const key = obj.gate.kind === "key" ? g.spec.items.find((i) => i.id === obj.gate!.ref)?.name : "";
        return key ? `Walk up to it with the ${key}. It opens by itself.` : "Walk up to it. It opens by itself once you have what it needs.";
      }
      case "checkpoint": return "Walk onto it. It lights up when it counts.";
      case "pressure_plate": return "Walk onto it and stand there.";
      case "breakable":
      case "pylon": return `${attackWords(g)} until it breaks.`;
      default: return "Stand next to it and press {interact}.";
    }
  },
  survive: ({ g }) => `Stay alive: keep moving with {move} and ${guns(g) ? "fire with {attack}" : "fight back with {attack}"}.`,
  choice: () => "Talk to them with {interact} and pick an answer.",
  defend: ({ g }) => `Stay close to it and ${guns(g) ? "shoot" : "hit"} anything that attacks it with {attack}.`,
  clear: fight,
  escape: ({ g }) => `Get out of their sight and ${rideWords(g).go} or run out of the search circle on the minimap. The stars go out when you are clear.`,
  chase: ({ g, o }) => {
    const vehicle = !!o && (g.spec.vehicles ?? []).some((v) => v.id === o.ref);
    return vehicle
      ? `Keep up with it in a vehicle and ram it, or ${guns(g) ? "shoot it with {attack}" : "hit it"}, until it is wrecked.`
      : `Run them down and ${guns(g) ? "shoot them with {attack}" : "hit them with {attack}"} until they fall.`;
  },
  race: (h) => {
    const w = rideWords(h.g, rideRef(h));
    return h.driving
      ? `${w.Go} through each checkpoint in order. The next one is marked on the minimap.`
      : `Press {interact} beside ${indefinite(w.noun)} to ${w.getIn}, then ${w.go} through each checkpoint in order.`;
  },
  // The person escorted, from the objective: the step's own name is where they are going.
  escort: ({ g, o, name }) => {
    const who = o ? g.spec.npcs.find((n) => n.id === o.ref)?.name ?? "" : name;
    const w = rideWords(g);
    return `${who ? `${who} follows` : "They follow"} you on foot and rides with you ${w.on} ${indefinite(w.noun)}. Do not get too far ahead.`;
  },
  steal: (h) => {
    const w = rideWords(h.g, rideRef(h));
    return h.driving ? `${w.Go} it with {move} to the marker. ${w.wreck ? "Avoid crashing it" : "Keep it out of harm's way"}.` : `Walk up to it and press {interact} to ${w.getIn}.`;
  },
  destroy: ({ g }) => `${attackWords(g)} until it breaks. Ram vehicles to wreck them.`,
  gather: () => "Stand next to it and hit it with {attack}. What it drops goes into your bag.",
  craft: ({ name }) => `Press {craft} to open crafting, pick ${name || "it"} and make it.`,
  build: () => "Press {build}, pick the block, aim at a free spot and press {attack} to place it.",
  drive: enterVehicle,
  // Fleshing-out objectives: plain defaults; the systems that implement them may replace these.
  tail: () => "Stay behind them, not too close and not too far. Keep out of their sight.",
  discover: ({ g }) => `Explore: walk or ${rideWords(g).go} somewhere new. Places you find appear on the map.`,
  tame: () => "Walk up slowly with the food it likes and press {interact} to feed it.",
  job: () => "Go to the job's marker and press {interact} to start the work.",
  buy: () => "Walk up to the sign and press {interact} to buy it.",
};

const GATES: Record<string, HowGuide> = {
  "gate:key": () => "Walk up to it with the key in your bag and it opens.",
  "gate:items": () => "Walk up to it with enough in your bag and it opens.",
  "gate:ability": () => "Once you can, walk or jump through.",
  "gate:flag": () => "It opens on its own once that is done.",
  "gate:quest": () => "It opens on its own once that job is done.",
  "gate:boss": fight,
  "gate:clear": fight,
  "gate:tool": () => "Stand next to it with the tool in your bag and hit it with {attack}. The best tool you carry is used for you.",
  "gate:rep": () => "Do jobs for them to earn their trust. Mission rewards say how much trust you gain.",
  "gate:vehicle": enterVehicle,
};

let registered = false;

/** Fill HOW_GUIDES with the engine's own lines (once). Entries a system registered already are kept. */
export function registerHows(): void {
  if (registered) return;
  registered = true;
  for (const table of [STEPS, OBJECTIVES, GATES]) for (const k in table) HOW_GUIDES[k] ??= table[k]!;
}

/**
 * G2: steps other systems' describers write (route guides, item sources) carry no `how`
 * of their own. Their first words are engine-written and fixed, so the guide finds the
 * line by them: "Climb the ladder up to the roof" is `step:climb_up`, "Harvest the Wheat"
 * `step:harvest`. The keys are registered by the systems that own the steps (their
 * how.ts); a key nobody registered gives no line.
 */
export const HOW_BY_VERB: readonly (readonly [RegExp, string])[] = [
  [/^Climb down /, "step:climb_down"],
  [/^Climb .* up to /, "step:climb_up"],
  [/^Jump across /, "step:roof_jump"],
  [/^Ride the zip line/, "step:zip"],
  [/^Drop down /, "step:drop"],
  [/^(Search|Read) the /, "step:search"],
  [/^Harvest /, "step:harvest"],
  [/^Wait for .* to grow/, "step:grow"],
  [/^Plant /, "step:plant"],
  [/^Hunt /, "step:hunt"],
  [/^Catch /, "step:fish"],
  [/^Collect .* from your /, "step:collect"],
  [/^Tame /, "tame"],
  [/^Earn \d+ more /, "step:earn"],
  [/^(Drop back from|Catch up with) /, "step:tail"],
];

/** The `how` key a step's instruction starts with, or "". */
export function verbKey(text: string): string {
  for (const [re, key] of HOW_BY_VERB) if (re.test(text)) return key;
  return "";
}

/** For tests and callers outside the planner. */
export function howLine(key: string, h: HowCtx): string {
  return HOW_GUIDES[key]?.(h) ?? "";
}

/**
 * What a step asks the player to do, so a `how` line is never shown with a step it does not
 * fit (a mining line under "Defeat 2 Tusk Boars"). Keys and the engine's own step words
 * (their first words are fixed: the planner and the describers write them) map to one
 * action each; a key or a line that maps to none fits anything.
 */
export type StepAction = "fight" | "mine" | "craft" | "place" | "talk" | "reach" | "pickup" | "open" | "break" | "buy" | "vehicle" | "deliver";

const KEY_ACTION: Record<string, StepAction> = {
  "step:fight": "fight", defeat: "fight", clear: "fight", "gate:boss": "fight", "gate:clear": "fight",
  "step:mine": "mine", gather: "mine",
  "step:craft": "craft", craft: "craft",
  "step:station": "place", "step:place": "place", build: "place",
  "step:talk": "talk", talk: "talk",
  "step:reach": "reach", reach: "reach",
  "step:pickup": "pickup", collect: "pickup",
  "step:open": "open",
  "step:break": "break", "gate:tool": "break", destroy: "break",
  "step:buy": "buy",
  "step:enter_vehicle": "vehicle", drive: "vehicle", steal: "vehicle", race: "vehicle",
  deliver: "deliver",
};

const TEXT_ACTION: readonly (readonly [RegExp, StepAction])[] = [
  [/^(Defeat|Take down)\b/, "fight"],
  [/^(Mine|Chop|Dig|Gather)\b/, "mine"],
  [/^Pick (?!up\b)/, "mine"],
  [/^Make\b/, "craft"],
  [/^Place\b(?!.*\bon\b)/, "place"],
  [/^Talk to\b/, "talk"],
  [/^(Reach|Go to)\b/, "reach"],
  [/^(Pick up|Collect)\b/, "pickup"],
  [/^Open\b/, "open"],
  [/^(Break|Smash)\b/, "break"],
  [/^Buy\b/, "buy"],
  [/^(Get in|Get on|Get back (in|on)|Drive|Ride (?!the zip line)|Sail|Steal|Race)\b/, "vehicle"],
  [/^Bring\b/, "deliver"],
];

/** The action a `how` key is about, or "" for one that is not tied to a single action. */
export function actionOfKey(key: string): StepAction | "" {
  return KEY_ACTION[key] ?? "";
}

/** The action a step's line asks for, read from its first words, or "" when they say none of these. */
export function actionOfText(text: string): StepAction | "" {
  for (const [re, a] of TEXT_ACTION) if (re.test(text)) return a;
  return "";
}

/** Does a `how` key fit a step's line? Only a clash of two known actions is a misfit. */
export function howFits(key: string, text: string): boolean {
  const a = actionOfKey(key);
  const b = actionOfText(text);
  return !a || !b || a === b;
}

const ACTION_KEY: Record<StepAction, string> = {
  fight: "step:fight", mine: "step:mine", craft: "step:craft", place: "step:place", talk: "step:talk", reach: "step:reach",
  pickup: "step:pickup", open: "step:open", break: "step:break", buy: "step:buy", vehicle: "step:enter_vehicle", deliver: "deliver",
};

/** The `how` key for a step known only by its words: a system's own step (verbKey), else the action its first words name. */
export function keyForText(text: string): string {
  const v = verbKey(text);
  if (v) return v;
  const a = actionOfText(text);
  return a ? ACTION_KEY[a] : "";
}

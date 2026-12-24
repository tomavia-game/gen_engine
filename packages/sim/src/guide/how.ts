import type { Game } from "../game";
import { HOW_GUIDES, type HowCtx, type HowGuide } from "./registry";
import { rideWords } from "./ride";
import { capitalize, indefinite } from "./words";

const guns = (g: Game) => !!g.spec.open?.arsenal;

const attackWords = (g: Game) => (guns(g) ? "Aim and press {attack}" : "Hit it with {attack}");

const rideRef = (h: HowCtx) => (h.o && ["drive", "steal", "race", "chase"].includes(h.o.type) ? h.o.ref : h.gate?.kind === "vehicle" ? h.gate.ref : "");

const enterVehicle: HowGuide = (h) =>
  h.driving ? "Steer with {move}." : `Press {interact} beside it to ${rideWords(h.g, rideRef(h)).getIn}.`;

const reach: HowGuide = ({ g, driving }) => {
  const car = !driving && (g.spec.vehicles ?? []).some((v) => v.traffic > 0 || v.kind === "mount");
  const w = rideWords(g);
  return car ? `Follow the route. ${capitalize(indefinite(w.noun))} is faster: {interact} to ${w.getIn}.` : "Follow the route.";
};

const talk: HowGuide = ({ name }) => (name ? `Press {interact} beside ${name}.` : "Press {interact} beside them.");

const fight: HowGuide = ({ g }) => `${attackWords(g)}. Keep moving.`;

const STEPS: Record<string, HowGuide> = {
  "step:talk": talk,
  "step:buy": ({ name }) => `Press {interact} beside ${name || "the seller"} to shop.`,
  "step:pickup": () => "Walk over it.",
  "step:open": () => "Press {interact} beside it.",
  "step:break": ({ g }) => `${attackWords(g)} until it breaks.`,
  "step:use": () => "Press {interact} beside it.",
  "step:push": () => "Walk up against it to push it one step.",
  "step:stand": () => "Walk onto it and stand there.",
  "step:fight": fight,
  "step:mine": () => "Hit it with {attack}.",
  "step:craft": ({ name }) => `Press {craft} and make ${name || "it"}.`,
  "step:station": () => "Press {build}, aim at a free spot, then {attack}.",
  "step:place": () => "Press {build}, aim at a free spot, then {attack}.",
  "step:enter_vehicle": enterVehicle,
  "step:reach": reach,
  "step:enter": ({ g, driving }) =>
    `${driving ? `${capitalize(rideWords(g).getOut)}, then go` : "Go"} in through its door.`,
  "step:leave": () => "Walk out through the door.",
};

const OBJECTIVES: Record<string, HowGuide> = {
  reach,
  talk,
  defeat: fight,
  collect: () => "Walk over them. {interact} opens containers.",
  deliver: ({ name }) => `Press {interact} beside ${name || "them"} to hand it over.`,
  activate: ({ g, o }) => {
    const ref = o?.ref ?? "";
    const obj = g.spec.objects.find((x) => x.id === ref);
    switch (obj?.type ?? ref) {
      case "door": {
        if (!obj?.gate) return "Press {interact} beside it.";
        const key = obj.gate.kind === "key" ? g.spec.items.find((i) => i.id === obj.gate!.ref)?.name : "";
        return key ? `Bring the ${key} to it.` : "It opens once you have what it needs.";
      }
      case "checkpoint": return "Walk onto it.";
      case "pressure_plate": return "Stand on it.";
      case "breakable":
      case "pylon": return `${attackWords(g)} until it breaks.`;
      default: return "Press {interact} beside it.";
    }
  },
  survive: ({ g }) => `Keep moving. ${guns(g) ? "Fire" : "Hit back"} with {attack}.`,
  choice: () => "Talk with {interact} and pick an answer.",
  defend: ({ g }) => `Stay close. ${guns(g) ? "Shoot" : "Hit"} what attacks it with {attack}.`,
  clear: fight,
  escape: ({ g }) => `Break their line of sight, then ${rideWords(g).go} or run out of the search circle.`,
  chase: ({ g, o }) => {
    const vehicle = !!o && (g.spec.vehicles ?? []).some((v) => v.id === o.ref);
    return vehicle
      ? `Ram it or ${guns(g) ? "shoot it with {attack}" : "hit it"} until it is wrecked.`
      : `Catch them and ${guns(g) ? "shoot" : "hit"} with {attack} until they fall.`;
  },
  race: (h) => {
    const w = rideWords(h.g, rideRef(h));
    return h.driving
      ? `${w.Go} through each checkpoint in order.`
      : `Press {interact} beside ${indefinite(w.noun)} to ${w.getIn}, then ${w.go} through each checkpoint in order.`;
  },
  escort: ({ g, o, name }) => {
    const who = o ? g.spec.npcs.find((n) => n.id === o.ref)?.name ?? "" : name;
    const w = rideWords(g);
    return `${who ? `${who} follows` : "They follow"} you, on foot or ${w.on} ${indefinite(w.noun)}. Stay close.`;
  },
  steal: (h) => {
    const w = rideWords(h.g, rideRef(h));
    return h.driving ? `${w.Go} it to the marker. ${w.wreck ? "Don't crash it" : "Keep it safe"}.` : `Press {interact} beside it to ${w.getIn}.`;
  },
  destroy: ({ g }) => `${attackWords(g)} until it breaks. Ram vehicles.`,
  gather: () => "Hit it with {attack}.",
  craft: ({ name }) => `Press {craft} and make ${name || "it"}.`,
  build: () => "Press {build}, aim at a free spot, then {attack}.",
  drive: enterVehicle,
  tail: () => "Stay behind them, out of sight. Not too close.",
  discover: ({ g }) => `Walk or ${rideWords(g).go} somewhere new.`,
  tame: () => "Bring the food it likes. {interact} to feed it.",
  job: () => "Press {interact} at the job's marker.",
  buy: () => "Press {interact} at the sign.",
};

const GATES: Record<string, HowGuide> = {
  "gate:key": () => "Bring the key to it.",
  "gate:items": () => "Bring enough to it.",
  "gate:ability": () => "Come back when you can get through.",
  "gate:flag": () => "It opens once that is done.",
  "gate:quest": () => "It opens once that job is done.",
  "gate:boss": fight,
  "gate:clear": fight,
  "gate:tool": () => "Carry the tool and hit it with {attack}.",
  "gate:rep": () => "Do jobs for them to earn their trust.",
  "gate:vehicle": enterVehicle,
};

let registered = false;

export function registerHows(): void {
  if (registered) return;
  registered = true;
  for (const table of [STEPS, OBJECTIVES, GATES]) for (const k in table) HOW_GUIDES[k] ??= table[k]!;
}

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

export function verbKey(text: string): string {
  for (const [re, key] of HOW_BY_VERB) if (re.test(text)) return key;
  return "";
}

export function howLine(key: string, h: HowCtx): string {
  return HOW_GUIDES[key]?.(h) ?? "";
}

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

export function actionOfKey(key: string): StepAction | "" {
  return KEY_ACTION[key] ?? "";
}

export function actionOfText(text: string): StepAction | "" {
  for (const [re, a] of TEXT_ACTION) if (re.test(text)) return a;
  return "";
}

export function howFits(key: string, text: string): boolean {
  const a = actionOfKey(key);
  const b = actionOfText(text);
  return !a || !b || a === b;
}

const ACTION_KEY: Record<StepAction, string> = {
  fight: "step:fight", mine: "step:mine", craft: "step:craft", place: "step:place", talk: "step:talk", reach: "step:reach",
  pickup: "step:pickup", open: "step:open", break: "step:break", buy: "step:buy", vehicle: "step:enter_vehicle", deliver: "deliver",
};

export function keyForText(text: string): string {
  const v = verbKey(text);
  if (v) return v;
  const a = actionOfText(text);
  return a ? ACTION_KEY[a] : "";
}

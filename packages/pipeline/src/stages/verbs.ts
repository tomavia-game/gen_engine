import type { GameSpec } from "@gen/spec";

type Objective = GameSpec["quests"][number]["stages"][number]["objective"];

interface Verb {
  id: string;
  asked: RegExp;
  in: "open" | "regional" | "both";
  instead: (open: boolean) => string;
  holds: (spec: GameSpec) => boolean;
  missing: string;
}

const PEOPLE = "people|persons?|kids?|child(?:ren)?|survivors?|victims?|everyone|civilians?|villagers?|townsfolk|patients?|prisoners?|captives?|hostages?|workers?|miners?|sailors?|friends?|scribes?|archivists?|the wounded|the injured|the trapped";
const FIERY = /\b(?:fires?|fiery|flames?|flaming|flares?|blaz(?:e|es|ing)|embers?|burn(?:s|ing)?|inferno|sparks?|furnace|bonfires?|smoulder\w*|wildfires?)\b/i;
const FALLING = "(?:the |a |my |our |it |they )?(?:[a-z]+ )?(?:roof|ceiling|building|house|bridge|mine|tunnel|tower|floor|walls?|cave|ship)";

const objectives = (spec: GameSpec): Objective[] => spec.quests.flatMap((q) => q.stages.map((s) => s.objective));
const some = (spec: GameSpec, test: (o: Objective) => boolean) => objectives(spec).some(test);

function putOut(spec: GameSpec, o: Objective): boolean {
  const foe = (id: string) => [...spec.enemies, ...spec.bosses].some((e) => e.id === id && FIERY.test(`${e.name} ${e.look.tags}`));
  const thing = (id: string) => spec.objects.some((x) => (x.id === id || x.id.startsWith(`${id}_`)) && FIERY.test(`${x.name} ${x.look?.tags ?? ""}`) && x.type !== "torch");
  if (o.type === "defeat") return foe(o.ref);
  if (o.type === "clear") return !!spec.regions.find((r) => r.id === o.ref)?.enemies.some((e) => foe(e.enemy));
  return (o.type === "destroy" || o.type === "activate") && thing(o.ref);
}

function saves(spec: GameSpec, o: Objective): boolean {
  if (spec.open) return o.type === "escort";
  return o.type === "talk" && spec.npcs.some((n) => n.id === o.ref && n.region !== spec.start);
}

const handsOn = (spec: GameSpec, o: Objective): boolean =>
  o.type === "activate" || o.type === "craft" || o.type === "build" || (o.type === "deliver" && spec.objects.some((x) => x.id === o.to));

const VERBS: Verb[] = [
  {
    id: "fire", in: "both",
    asked: /\b(?:put(?:s|ting)? out|extinguish(?:es|ing)?|dous(?:e|es|ing)|fight(?:s|ing)?) (?:[a-z]+ ){0,2}?(?:fires?|blazes?|flames?|wildfires?|burning [a-z]+)\b|\bfire ?(?:fight(?:er|ers|ing)|m[ae]n|wom[ae]n)\b/g,
    instead: () => "a fire is a creature you fight or a thing you use once, and buildings do not burn",
    holds: (s) => some(s, (o) => putOut(s, o)),
    missing: "You asked to put out fires. No step in this game has a fire to put out.",
  },
  {
    id: "rescue", in: "both",
    asked: new RegExp(`\\b(?:carry|carries|carrying|pull(?:s|ing)?|drag(?:s|ging)?|get(?:s|ting)?) (?:[a-z]+ ){0,2}?(?:${PEOPLE}|them|him|her) (?:out|to safety|to an? (?:ambulance|hospital|boat))\\b|\\b(?:rescu(?:e|es|ing)|free|frees|freeing|sav(?:e|es|ing)) (?:[a-z]+ ){0,3}?(?:${PEOPLE})\\b`, "g"),
    instead: (open) => (open ? "nobody is carried: someone you rescue walks or rides with you to a safe place" : "a rescue is a talk: you find the person and speak to them, and they stay where they are"),
    holds: (s) => some(s, (o) => saves(s, o)),
    missing: "You asked to rescue people. No step in this game has you find someone and save them.",
  },
  {
    id: "collapse", in: "both",
    asked: new RegExp(`\\bbefore ${FALLING} (?:falls?|collapses?|comes? down|caves? in|gives? way|sinks?)\\b`, "g"),
    instead: () => "nothing falls down or sinks: that is a time limit",
    holds: (s) => s.lose.timeLimit > 0 || s.quests.some((q) => q.stages.some((st) => (st.timer ?? 0) > 0)),
    missing: "You asked for something that falls or sinks if you are too slow. No step in this game has a time limit.",
  },
  {
    id: "repair", in: "both",
    asked: /\b(?:repair|fix|mend)(?:s|ing)? (?:(?:the|a|an|my|our|his|her|its|their|every|each|old|broken|damaged) )+(?!(?:mess|problem|past|game|day|damage|eyes|gaze|mind|attention)\b)[a-z]+/g,
    instead: () => "a repair is one step: you bring a part to the thing, make the part, or use the thing once",
    holds: (s) => some(s, (o) => handsOn(s, o)),
    missing: "You asked to repair things. No step in this game has you bring a part to something, make one or use what is broken.",
  },
  {
    id: "plant", in: "regional",
    asked: /\b(?:plant|grow|farm|tend)(?:s|ing)? (?:to )?(?:[a-z]+ ){0,3}?(?:crops?|seeds?|trees?|palms?|melons?|vegetables?|flowers?|gardens?|herbs?|wheat|corn|pumpkins?|carrots?|roses?)\b|\b(?:hunt|fish|gather|craft|cook|build)(?:ing)?,? (?:and )?farm(?:ing)?\b/g,
    instead: () => "nothing is planted and nothing grows: tending a place is bringing things to it or using what stands there",
    holds: (s) => some(s, (o) => handsOn(s, o)),
    missing: "You asked to plant or grow things. No step in this game has you do that.",
  },
  {
    id: "fish", in: "regional",
    asked: /(?:^|[.;] |\b(?:to|i|you|we|can|then|hunt,?|hunt and) )(?:fish|fishing) (?:in|at|through|for|off)\b|\bfish(?:ing)? (?:in|on|at|through|off) (?:the |a )?(?:[a-z]+ )?(?:lagoon|lake|river|sea|ice|pond|bay|ocean|stream|creek)\b|\bgo(?:es)? fishing\b|\bcatch(?:es|ing)? (?:[a-z]+ ){0,2}?fish\b|(?:^|\b(?:hunt|gather|cook)(?:ing)?, )fish(?:ing)?,/g,
    instead: () => "there is no fishing rod: a fish is a thing you find",
    holds: (s) => s.items.some((i) => /\b(?:fish|trout|salmon|carp|eel|catch)\b/i.test(i.name)),
    missing: "You asked to catch fish. There is no fish in this game.",
  },
  {
    id: "race", in: "regional",
    asked: /\bwin(?:s|ning)? (?:[a-z]+ ){0,3}?races?\b|\b(?:street|boat|car|horse|bike|foot) rac(?:e|es|ing)\b|\brac(?:e|es|ing) (?:against (?!time|the clock)|rivals?\b|other\b)/g,
    instead: () => "there are no rival racers: a race is a time limit",
    holds: (s) => s.lose.timeLimit > 0 || some(s, (o) => o.type === "race"),
    missing: "You asked for races. No step in this game is one.",
  },
  {
    id: "tame", in: "regional",
    asked: /\btam(?:e|es|ing) (?:and rid(?:e|es|ing) )?(?:a|an|the|my|wild|giant|[a-z]+s)\b/g,
    instead: () => "animals cannot be tamed or ridden: they are people you talk to or creatures you meet",
    holds: () => false,
    missing: "You asked to tame animals. This game has no animal to tame.",
  },
];

const OPEN_ONLY: Record<string, (spec: GameSpec) => boolean> = {
  plant: (s) => (s.blocks ?? []).some((b) => b.kind === "crop"),
  fish: (s) => s.items.some((i) => i.kind === "tool" && i.ref === "rod"),
  race: (s) => some(s, (o) => o.type === "race"),
  tame: (s) => some(s, (o) => o.type === "tame") || (s.creatures ?? []).some((c) => !!c.food),
};

const DENIED = /\b(?:not|no|never|without|instead of|rather than|unlike|isn't|don't|can't|cannot|nor|nobody)\b[^.,;:!?]{0,24}$/;
const flat = (prompt: string) => prompt.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ");

function asks(prompt: string): Verb[] {
  const p = flat(prompt);
  return VERBS.filter((v) => [...p.matchAll(v.asked)].some((m) => !DENIED.test(p.slice(Math.max(0, m.index - 40), m.index))));
}

export const askedVerbs = (prompt: string): string[] => asks(prompt).map((v) => v.id);

const standIns = (prompt: string, open: boolean) => asks(prompt).filter((v) => v.in === "both" || (v.in === "open") === open).map((v) => v.instead(open));

export function verbsNotice(prompt: string, open = false): string {
  const parts = standIns(prompt, open);
  return parts.length ? `This engine makes some of what you ask for in a simpler form: ${parts.join("; ")}.` : "";
}

export function verbsPreference(prompt: string, open = false): string {
  const parts = standIns(prompt, open);
  return parts.length
    ? `The prompt asks for things this engine makes only in a simpler form: ${parts.join("; ")}. Plan the game with these, give each of them a step of its own in the main story, and say in the plan and in the game's text what the player really does. Never write that something happens which the player does not see, and name only people who are in the cast.`
    : "";
}

export function verbLines(prompt: string, spec: GameSpec): string[] {
  return asks(prompt).filter((v) => !((spec.open ? OPEN_ONLY[v.id] : undefined) ?? v.holds)(spec)).map((v) => v.missing);
}

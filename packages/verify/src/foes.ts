import type { GameSpec } from "@gen/spec";

export type FoeKind = "foe" | "machine" | "innocent";

const HELPLESS = /\b(?:frightened|scared|terrified|panicked|lost|injured|wounded|runaway|escaped|orphan(?:ed)?)\b/i;
const HARMLESS = /\b(?:carthorse|horse|mare|foal|pony|donkey|mule|goat|sheep|lamb|cow|calf|hen|chicken|duck|puppy|dog|kitten|cat|rabbit|deer|fawn|child|toddler|baby)\b/i;
const FIERCE = /\b(?:undead|zombie|demon|rabid|mutant|possessed|cursed|killer|man-?eating|hell|war|iron|clockwork|mechanical|robot|giant|monstrous|king|queen|captain|boss|lord|lady)\b/i;
const MACHINE = /\b(?:machine|engine|train|locomotive|crane|truck|tank|drone|turret|reactor|generator|excavator|digger|harvester|submarine|gunship|helicopter|cart|wagon|boiler|furnace)\b/i;

export function foeKind(b: { name: string; title?: string; looks?: string }): FoeKind {
  const called = `${b.name} ${b.title ?? ""}`;
  if (FIERCE.test(called)) return "foe";
  if (HARMLESS.test(called) || HELPLESS.test(called)) return "innocent";
  if (MACHINE.test(called)) return "machine";
  const looks = b.looks ?? "";
  return HELPLESS.test(looks) && HARMLESS.test(looks) ? "innocent" : "foe";
}

const BEAST = /\b(?:bear|wolf|wolves|boar|shark|whale|snake|serpent|spider|scorpion|lion|tiger|panther|hound|dog|bull|ram|stag|moose|rat|bat|crow|raven|hawk|eagle|owl|gull|crab|lobster|eel|squid|octopus|toad|frog|lizard|crocodile|alligator|gator|worm|wasp|hornet|beetle|ape|gorilla|horse|goat|fox|mouse|cat|rabbit|badger|otter|hedgehog)\b/i;

export function cannotSpeak(spec: Pick<GameSpec, "npcs" | "player">, b: { id: string; name: string; title?: string }): boolean {
  if (spec.npcs.some((n) => n.id === b.id || n.name === b.name)) return false;
  if (foeKind(b) === "machine") return true;
  return BEAST.test(b.name) && !BEAST.test(`${spec.player.name} ${spec.player.look.tags}`);
}

export const GOAL_VERB: Record<FoeKind, string> = { foe: "Defeat", machine: "Stop", innocent: "Catch" };

const KILLS = /\b(?:defeat|kill|beat|destroy|slay|fight)\b/i;

export function goalHurtsInnocent(spec: GameSpec, goal: string): string {
  const b = spec.bosses.find((x) => goal.includes(x.name) && foeKind({ name: x.name, title: x.title, looks: x.look.tags }) === "innocent");
  return b && KILLS.test(goal.slice(0, goal.indexOf(b.name))) ? b.name : "";
}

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

export const GOAL_VERB: Record<FoeKind, string> = { foe: "Defeat", machine: "Stop", innocent: "Catch" };

const KILLS = /\b(?:defeat|kill|beat|destroy|slay|fight)\b/i;

export function goalHurtsInnocent(spec: GameSpec, goal: string): string {
  const b = spec.bosses.find((x) => goal.includes(x.name) && foeKind({ name: x.name, title: x.title, looks: x.look.tags }) === "innocent");
  return b && KILLS.test(goal.slice(0, goal.indexOf(b.name))) ? b.name : "";
}

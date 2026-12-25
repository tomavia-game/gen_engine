import {
  ART_FAMILIES, FINALES, HUD_MOTIFS, POWERS, POWER_LIMITS, POWER_PRICES, POWER_USES, SCAR_KINDS, SHAPES, SIGNATURE_TWISTS, SUBSTANCES, TALLIES, type GameFingerprint, type View,
} from "@gen/spec";
import { fingerprintLine, worldShapeText, type OpenPlan } from "@gen/design";
import type { ReadyVocab } from "@gen/verify";
import type { Axes } from "../authoring/axes";
import type { JsonRequest, Models } from "../providers/types";
import { preferencesBlock } from "./preferences";
import { conceptBlock, type Concept } from "../idea/concept";
import { stageSkills } from "./skills";
import { HOUSE, axesText } from "./stages";
import { vocabText } from "./vocab";

const lines = (t: Record<string, { desc: string; views?: readonly View[] }>, only: readonly string[], view?: View) =>
  only.filter((k) => !view || !t[k]!.views || t[k]!.views!.includes(view)).map((k) => `- ${k}: ${t[k]!.desc}`).join("\n");
const all = (t: object) => Object.keys(t);
const plain = (t: Record<string, string>) => Object.entries(t).map(([k, d]) => `- ${k}: ${d}`).join("\n");

export function ideaVocab(view: View, open: boolean, ready: ReadyVocab): string {
  const powers = ready.powers.length
    ? [
        `## Signature powers (id "none" only when the player's own idea is a mechanic the engine already has and a power would bury it)\n${lines(POWERS, ready.powers, view)}`,
        ready.substances.length ? `## Substances, for the power "pour"\n${lines(SUBSTANCES, ready.substances)}` : "",
        `## How the power is used\n${lines(POWER_USES, all(POWER_USES), view)}`,
        `## What limits it\n${lines(POWER_LIMITS, all(POWER_LIMITS))}`,
        `## What it costs\n${lines(POWER_PRICES, all(POWER_PRICES))}`,
        `## How a place can turn it round\n${lines(SIGNATURE_TWISTS, all(SIGNATURE_TWISTS))}`,
        `## Finales\n${lines(FINALES, all(FINALES))}`,
      ].filter(Boolean)
    : [`## Signature powers\nNone can be used in this game: write "none", and build the surprise from the shape, the people, the places and how the rules meet.`];
  return [
    `# What a concept is made of. Use these ids verbatim; nothing else exists.`,
    ...powers,
    `## Shapes of a game\n${lines(SHAPES, ready.shapes)}`,
    ready.endings || open ? `## What an ending can count (few or many)\n${lines(TALLIES, all(TALLIES))}` : "",
    ready.scars ? `## How a place can change for good\n${lines(SCAR_KINDS, all(SCAR_KINDS))}` : `## How a place can change for good\nNo place changes for good in this game: leave changes empty, and promise none in the surprise or an ending.`,
    `## Looks\n${Object.entries(ART_FAMILIES).map(([k, f]) => `- ${k}: ${f.desc}`).join("\n")}`,
    `## Screen motifs (what the health, the power and the goal are drawn as)\n${plain(HUD_MOTIFS)}`,
  ].filter(Boolean).join("\n\n");
}

const EXAMPLE_FAULTS = `Signs that a concept is weak, so write another:
- It would still make sense with a different power or a different shape.
- The main story is go somewhere, fetch something, beat somebody.
- The surprise is a piece of story, a mood or a place, and the player's hands do what they do in every other game.
- It opens with somebody explaining the job.
- It ends with a boss because games do.
- Two of the concepts share a power, a shape or an ending.`;

export function conceptSystem(view: View, open: boolean, ready: ReadyVocab): string {
  return `${HOUSE}

${ideaVocab(view, open, ready)}

# Your job: the concept
You are the person who decides what this game is, before anything else is written. Write several concepts for the request, each a different game, and code will take the one that fits the engine best and is least like the studio's recent games.
A good concept is familiar with one big surprise: a player knows what to do in the first ten seconds, and a minute later the game does something they have never seen and lets them do it with their own hands.
- Start from what is particular in the request: the work somebody does there, what they are afraid of, what the place is made of. The power is something that person or that place would have. If the request names a mechanic, that is the surprise: take the power, use or shape closest to it and never replace it with a cleverer one.
- Promise only what this engine can show. The player ${view === "side" ? "runs, jumps, climbs, " : "walks and dodges (never jumps or climbs in this view), "}hits things, uses the power, works switches and doors, picks things up and hands them over, talks and chooses. Places have ledges, hazards, moving platforms, locked ways and enemies. Nothing is pushed along, ridden, thrown, steered or put together by hand unless the power or the shape says so, and enemies do not steal, carry or drop scenery to climb on.
- One big idea. The power, the shape, the finale and the endings all come from it, and everything else stays ordinary so that it stands out.
- The use, the limit and the price are design choices, not decoration. A power that costs health in a hospital says something; a power that works on a beat in a dance hall plays differently from one that is held.
- The steps of the main story are a rhythm of different things to do. No kind twice in a row, no familiar pattern of reach, collect, defeat, and no opening conversation unless the talk itself is the game.
- A boss exists only when the idea is about one opponent. Most concepts have none.
- The endings are told apart by how the player played, and the player can feel which way they are going.
- Places change because of what the player did, and people remember it. Say what the player did, not that "the world reacts".
- The game is for teenagers and adults. Cute, soft and storybook only when the request asks for it. Otherwise pick the look the subject would have in a graphic novel, a film or a modern design book, with colours taken from that place: a dark, a light and one accent strong enough to find in a dark room.
- The concepts do not share a look: use at least two of the grown-up looks between them, and grounds of different hue and brightness (chalk, rust, snow glare, wet asphalt, nicotine yellow), chosen from the materials and the light of the place. Dark teal with an orange light is what everybody draws first, so leave it out unless the place is exactly that.
- The screen belongs to this world: the motif, the gauge and the three words come from the job people do there.
- The player's own explicit wishes always win over everything above.

${EXAMPLE_FAULTS}
Write four concepts. Every field is short, plain and concrete, in whole sentences.`;
}

export function conceptUser(prompt: string, axes: Axes, preferences: string[], recent: readonly GameFingerprint[], look = ""): string {
  return [
    `Player's request:\n"""${prompt.slice(0, 1200)}"""`,
    `Design axes chosen at intake:\n${axesText(axes)}`,
    preferencesBlock(preferences),
    look ? `The creator chose the look "${look}": every concept uses it.` : "",
    recent.length
      ? `The studio's latest games. Every concept differs from each of them in its power or shape, in its steps and in how it ends, and the four differ from each other:\n${recent.slice(0, 12).map((f) => `- ${fingerprintLine(f)}`).join("\n")}`
      : "",
    `Write the concepts.`,
  ].filter(Boolean).join("\n\n");
}

export function partsSystem(view: View, ready: ReadyVocab): string {
  return `${HOUSE}

${vocabText(view, ["logic"])}

${ideaVocab(view, false, ready)}

# Your job: the parts of the concept
The game's concept and brief are chosen. You write the few parts that carry it, using only the ids in the plan. Others write the regions, people, items and quests at the same time from the same plan.
- twists: where the power turns out differently, in the order the player gets there. A twist belongs where the story has a reason for it.
- second power: only when two things meeting is the whole idea.
- endings: each is decided by how the player played, by a choice, by a lasting change or by what somebody feels. The player must be able to reach every one of them and to miss every one but the last: never let one wait for something that always happens. The last one is "otherwise". The engine counts who was helped, harmed, saved and lost, and names them under the ending, so the text does not list them. The text is what has happened to whom, with no moral.
- last tasks (finales): what the player does at the very end, after the main story. Write two or three that are different things to do in different places, each one following from how the game was played, or none when one end is right for every player. They are decided the way the endings are, and each leads to an ending that fits it. The steps name places, people and things that are in the plan.
- lasting changes: places that are not the same afterwards because of something the player did, let happen or put right. The sentence says what can be seen there now.
- people who remember: what they mind, whom they tell, whether they walk away, and one line for each feeling, about what the player did and never about how they feel. They speak like themselves.
- a heist: a way in is named after the way itself, a noun ("Kitchen Door"), and not after a plan. The ways in need different things from the player. One of them needs nothing. Each piece of intel makes one way easier, opens another or changes what goes wrong. What goes wrong changes the way out.
- a clock: a moment is named after the bad thing itself ("School Flood"), never after a time or a rescue. Things happen in different places, so nobody can prevent them all. Saving one costs the time for another. At least two can be prevented, each by its own flag. Each has an action the player can see the result of. The engine records what happened, so no action sets a flag for it.
- a case: at least two clues point at the culprit, and one ending asks whether the right person was named (flag case_right). The culprit is not the first person anybody suspects, one clue looks bad for somebody innocent and another clears them. What people say and what things show disagree somewhere.
- a hold: what is built comes from what is lying about in that place, and each thing answers a different attacker. An ending can ask whether it fell (flag hold_lost). The game is over when it falls, so no last task waits for that.
- The goal lines of the shape are this game's own words. "Save what you can in time" would fit every game: name the people, the place or the thing.
- An action does something that lasts: it opens, closes, reveals, spawns, changes the place, or sets a flag that somebody reacts to. A toast alone is not a consequence.
Text is plain, whole and short.

${stageSkills("parts")}`;
}

export function partsUser(prompt: string, c: Concept, briefJson: string, plan: string): string {
  return [
    `Player's request:\n"""${prompt.slice(0, 800)}"""`,
    conceptBlock(c),
    `Design brief:\n${briefJson}`,
    `Id plan (use these ids exactly):\n${plan}`,
    `Write the parts.`,
  ].join("\n\n");
}

const SERVES = /^(?:brief|skeleton_(?!idea)|narrative|rules|encounters|tables|story|missions|sandbox|crafting|streets|wild|plan_revise|repair_)/;

export const withConceptBlock = (models: Models, c: Concept, open: boolean): Models => withBlock(models, conceptBlock(c, open));
export const withWorldShape = (models: Models, plan: OpenPlan): Models => withBlock(models, worldShapeText(plan));

function withBlock(models: Models, block: string): Models {
  return {
    json: <T>(req: JsonRequest) => models.json<T>(SERVES.test(req.label) ? { ...req, user: `${block}\n\n${req.user}` } : req),
    vision: (req) => models.vision(req),
    moderate: (text) => models.moderate(text),
    image: (req) => models.image(req),
    routing: () => models.routing(),
  };
}

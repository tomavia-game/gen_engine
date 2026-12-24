/**
 * Prompts of the fleshed-out open-world parts (docs/FLESHOUT.md): `streets` (bystanders, side
 * jobs, places to buy, armour, companions, notes, the collectible) and `wild` (animals, foods,
 * crops, the rod), and the lines that tell the missions which new objectives this game has.
 * Which fields a part writes is the plan's (authoring/flesh.ts); the schema already leaves out
 * the systems the game does not have. Tiers and ids only, never numbers.
 */
import type { Axes } from "../authoring/axes";
import type { FleshPlan } from "../authoring/flesh";
import { fleshSystems } from "../authoring/flesh";
import { HOUSE, axesText } from "./stages";
import { stageSkills } from "./skills";

export type FleshPart = "streets" | "wild";

const JOB: Record<FleshPart, string> = {
  streets: `# Your job: life on the streets
Write what makes the districts feel lived in, for the systems listed in the schema only:
- talk: kinds of passer-by (use the planned pedestrian ids) with short small-talk lines in their own voice about this place and its people; never instructions, never a quest. Nerve says what they do when trouble starts.
- jobs: repeatable paid work, each starting at a named place in a different district (a planned landmark id, or a short new place name). Taxi work needs a car; courier work carries a parcel; vigilante work is for the law against a gang's members; bounty and rampage hunt a gang's members.
- properties: places to buy that become safehouses; the first cheap and near home, later ones dearer and paying more.
- armor: one body-armour item sold by a shopkeeper the plan has.
- companions: named characters of the brief who would join the player after a story mission in the middle of the chain; never the rival.
- notes and the collectible: short notes found in buildings and stashes, each a clue about a real place or person of this game; one kind of collectible to hunt around the map.
Reference only ids that exist (listed below) or plain new names where the schema allows.`,
  wild: `# Your job: the wild
Write the animals, foods and crops of the land, for the systems listed in the schema only:
- creatures: animals that suit the setting and the districts they live in (wild districts, never streets). Prey drops raw meat or hide when brought down; a herd animal gives something each day once tamed; a pet follows and bites at enemies; a steed becomes the player's mount once tamed; fish are caught with the rod at water. Herd, pet and steed name the food they are tamed with.
- foods: every food the animals, crops and fish give, and each cooked food with the raw food it is cooked from at a fire. Cooked food fills more than raw.
- crops: crops grown from seeds; each names the food it gives, its seed and the natural block that drops the seed in the wild.
- rod: the fishing rod's plain name.
Use plain names; ids of districts and blocks exactly as planned.`,
};

export function fleshSystem(part: FleshPart): string {
  return `${HOUSE}

${JOB[part]}

${stageSkills(part, true)}`;
}

export function fleshUser(prompt: string, axes: Axes, briefJson: string, plans: string, part: FleshPart, plan: FleshPlan): string {
  return [
    `Player's request:\n"""${prompt.slice(0, 800)}"""`,
    `Design axes:\n${axesText(axes)}\nOpen-world family: ${plan.family}.`,
    `The systems this game has:\n${fleshSystems(plan).map((s) => `- ${s}`).join("\n")}`,
    `Design brief (follow it):\n${briefJson}`,
    plans,
    part === "wild" ? watchText(plan) : "",
    `Write the ${part === "streets" ? "street life" : "wild"} section. Other designers write the vehicles, factions, survival ladder and missions at the same time from the same plan: use the planned ids exactly.`,
  ].filter(Boolean).join("\n\n");
}

function watchText(plan: FleshPlan): string {
  if (!plan.watch?.length) return "";
  return `The player comes to see these animals: ${plan.watch.join(", ")}. They are peaceful and they live only in the open districts, never in a special region. Never write one of them as an enemy.`;
}

const OBJECTIVE_USE: Record<FleshPlan["objectives"][number], string> = {
  discover: "discover: find new places; ref \"\" for any, a kind of place (\"dock\", \"ruin\") or \"secret\" for hidden stashes; n how many.",
  tail: "tail: follow someone without being seen; ref the npc id followed, to the landmark id they lead to; no timer.",
  tame: "tame: tame an animal; ref \"\" for any or the animal's plain name; n how many.",
  job: "job: finish side-job runs; ref \"\" for any; n how many.",
  buy: "buy: buy a place; ref the landmark id or plain name of the place to buy. Only in a mission after the story has paid enough.",
};

/** Lines for the missions prompt: the game's systems and the new objectives it may use (and those it may not). */
export function fleshMissionsText(plan: FleshPlan): string {
  const systems = fleshSystems(plan);
  if (!systems.length) return "";
  const off = (["tail", "tame", "job", "buy"] as const).filter((o) => !plan.objectives.includes(o));
  return [
    `This game also has:\n${systems.map((s) => `- ${s}`).join("\n")}`,
    `New objectives you may use, at most one per mission and never in the first mission. Use two or three of them across the story where they fit (a buy or a job suits a quiet mission, a tail or a discover a mission that finds something out):\n${plan.objectives.map((o) => `- ${OBJECTIVE_USE[o]}`).join("\n")}`,
    off.length ? `Do not use these objectives in this game: ${off.join(", ")}.` : "",
    plan.abilities.includes("sneak") ? "A stage may fail when the player is spotted (fail spotted, with the guards' faction id)." : "Never use the spotted fail condition in this game.",
    plan.watch?.length ? `${watchText(plan)} The game has no camera: a photograph is an activate stage on a photo spot (an object of type altar that asks for no item) at a named place in the district where that animal lives. Say in the stage which animal and which place, use a different photo spot for each animal, and give the photo item in the then of the stage if the story needs it.` : "",
  ].filter(Boolean).join("\n");
}

import { OBJECTIVES } from "@gen/spec";
import { openAvailable } from "@gen/design";
import type { Axes } from "../authoring/axes";
import type { StoryOut } from "../authoring/story";
import { slug, uniqueSlug } from "../util/text";
import { HOUSE, axesText } from "./stages";
import { stageSkills } from "./skills";
import { vocabText } from "./vocab";

export function notesBlock(notes: string | undefined): string {
  const n = (notes ?? "").trim();
  return n ? `The creator's own notes (binding wishes: follow them unless they break the studio rules or the content limits):\n"""${n.slice(0, 800)}"""` : "";
}

export function storySystem(): string {
  return `${HOUSE}

${vocabText("top", ["open"], true)}

# Your job: the story bible
The brief of this open-world game is written. You are the story lead. Write the story bible that every later designer follows: the missions of each act, the dialogue, the calls and the barks are all written from it, so they agree with each other.
- Premise: who did what to whom, and what the player is going to do about it, in one breath a friend could repeat. If the brief's story turns on papers, money owed on paper or bookings that the player never asked for, keep its people and places and give it a harm that hurts.
- The player character (the brief's player): what was done to them or what they did, what they want, and the weakness that gets in their way.
- The rival: one named character who did the harm and thinks they were right. One concrete thing happened between them and the player before the game, something a person could have seen, taken from this place and its trouble and never from an example in these instructions; the first act's giver tells the player early. Never only a lost friendship or a broken trust. The rival works against the player the whole game, stands at a landmark in a district (so the player can meet them) and is in the cast. The finale settles things with the rival or the power behind them, in the form that the shape of this world names; a rival is not a boss unless it says so.
- Cast: 8-12 named characters. Keep every character of the brief's cast with the same name and region, then add the rest. Each wants or fears something in this story, feels something about the player (trust, blame, fear, hope, envy), relates to one other named character (loves them, fears them, betrayed them, replaced them), and has a way of speaking that nobody else here has and that shows only in some of their lines. Somebody lies. Two people want opposite things. Include a main giver for each act (one person may carry two acts), a shopkeeper, an informant, and someone the player can lose or save.
- As many acts as the shape of this world says, each with the number of story missions it gives. The first starts next door, at home, and teaches the basics. Every act but the last ends on a turning point that changes what the player wants, and no two turn the same way. The last act is the push to the finale. Each act: a title of a few words that is a name and not a sentence, an intro (one short sentence of news that makes things worse, or empty), the turning point, its story missions in order (title, giver, and the beat: what happens and what it opens), and 1-2 side missions or activities it opens.
- Every beat changes somebody's situation: freed, taken, betrayed, lost, found out, armed. Fetching and delivering are how, never what a mission is about.
- After the last story mission comes the finale. Keep the rules of the mission-chains skill: each story mission opens something visible, one new system per mission, a quiet mission after a loud one, difficulty rising with the districts, and a finale that only uses what the player learned.
- Choices: one or two moments where a named character puts a choice to the player, between two people or two harms. Each sets a flag named chose_<option> and changes something later that the player sees: a character's line, a side mission, or the ending.
- Endings: two or three. Earlier endings need a choice flag set (or not set); the last one has flag "" and always applies. Each is one visible thing that one named person now does, and never a list of what became of everybody.
Use only the brief's region names; every giver is in the cast. Names are original, ordinary and easy to tell apart. Write no numbers, prices or mechanics: tiers and systems are decided by other designers.

${stageSkills("story", true)}`;
}

export function storyUser(prompt: string, axes: Axes, family: string, briefJson: string, notes?: string): string {
  return [
    `Player's request:\n"""${prompt.slice(0, 1200)}"""`,
    `Design axes:\n${axesText(axes)}\nOpen-world family: ${family}.`,
    notesBlock(notes),
    `Design brief (follow it):\n${briefJson}`,
    "Write the story bible.",
  ].filter(Boolean).join("\n\n");
}

export interface MissionPlan {
  acts: { act: number; title: string; missions: { id: string; title: string; giver: string; beat: string }[]; side: string[] }[];
  finale: { id: string; title: string; beat: string };
}

export function missionPlan(story: StoryOut): MissionPlan {
  const used = new Set<string>();
  const acts = (story.acts ?? []).map((a, i) => ({
    act: i + 1,
    title: a.title,
    missions: (a.missions ?? []).map((m) => ({ id: uniqueSlug(slug(m.title, `mission_${used.size + 1}`), used), title: m.title, giver: m.giver, beat: m.beat })),
    side: a.side ?? [],
  }));
  const ftitle = story.finale?.title || "The Finale";
  return { acts, finale: { id: uniqueSlug(slug(ftitle, "finale"), used), title: ftitle, beat: story.finale?.beat ?? "" } };
}

export function missionPlanText(plan: MissionPlan): string {
  const lines = ["Mission plan (story missions of every act, with their ids; use these ids exactly, in requires too):"];
  for (const a of plan.acts) {
    lines.push(`Act ${a.act} "${a.title}":`);
    for (const m of a.missions) lines.push(`- ${m.id} = "${m.title}" (giver ${m.giver}): ${m.beat}`);
    if (a.side.length) lines.push(`  side content of act ${a.act}: ${a.side.join("; ")}`);
  }
  lines.push(`Finale: ${plan.finale.id} = "${plan.finale.title}": ${plan.finale.beat}`);
  return lines.join("\n");
}

export function actTask(plan: MissionPlan, act: number, story: StoryOut): string {
  const a = plan.acts.find((x) => x.act === act);
  const last = act === plan.acts.length;
  const prevAct = plan.acts.find((x) => x.act === act - 1);
  const prev = prevAct?.missions[prevAct.missions.length - 1]?.id ?? "";
  const ids = (a?.missions ?? []).map((m) => m.id);
  const choices = (story.choices ?? []).filter((c) => c.act === act);
  const objectives = openAvailable(OBJECTIVES, "top");
  return [
    `Write act ${act} only: the story missions ${ids.join(", ") || "of this act"} in this order${last ? `, then the finale ${plan.finale.id} (kind finale)` : ""}, and 1-2 side missions or activities from this act's side content (ids starting a${act}_).`,
    prev ? `The first story mission of this act requires ${prev}; each later one requires the one before it. Side missions and activities require a story mission of this act.` : "Each story mission requires the one before it. Side missions and activities require the first story mission.",
    "Each mission has 3-5 stages. Across the act, mix objective types: no type more than twice in a row, at least one stage of talking or choosing among the loud ones, and a quiet mission after a hard one.",
    `Objective types this engine plays: ${objectives.join(", ")}.`,
    "Objects are written at the same time by another designer, and their ids follow one rule: the landmark id, then what it is (old_mill_lever stands at old_mill). An activate stage names in ref the object at the very place its text names, by that rule, and that landmark id in to. Every other ref and to is an id of the plan above, for the same place or person the text names.",
    choices.length ? `Choices in this act (the dialogue designer offers them in conversation; a stage of type choice waits for the flag): ${choices.map((c) => `${c.flag} from ${c.who}: ${c.question}`).join(" | ")}` : "",
    "Other acts are written at the same time by other designers from the same plan: never write their missions.",
  ].filter(Boolean).join("\n");
}

export function actUser(prompt: string, axes: Axes, family: string, briefJson: string, plans: string, story: StoryOut, plan: MissionPlan, act: number): string {
  return [
    `Player's request:\n"""${prompt.slice(0, 800)}"""`,
    `Design axes:\n${axesText(axes)}\nOpen-world family: ${family}.`,
    `Design brief (follow it):\n${briefJson}`,
    `Story bible (follow it; missions, givers and names come from here):\n${JSON.stringify(storyForMissions(story))}`,
    plans,
    missionPlanText(plan),
    actTask(plan, act, story),
  ].filter(Boolean).join("\n\n");
}

function storyForMissions(story: StoryOut): unknown {
  return {
    premise: story.premise, rival: story.rival,
    cast: (story.cast ?? []).map((c) => ({ name: c.name, role: c.role, wants: c.wants, region: c.region })),
    acts: (story.acts ?? []).map((a) => ({ title: a.title, intro: a.intro, turn: a.turn })),
    choices: story.choices, endings: (story.endings ?? []).map((e) => ({ id: e.id, title: e.title, flag: e.flag })),
  };
}

export function storyForDialogue(story: StoryOut | null | undefined): string {
  if (!story) return "";
  return `Story bible (each character's wants, relations and way of speaking, which their lines keep to; the acts; the choices to offer):\n${JSON.stringify({
    premise: story.premise, player: story.player, rival: story.rival, cast: story.cast,
    acts: (story.acts ?? []).map((a) => ({ title: a.title, intro: a.intro, turn: a.turn })), choices: story.choices,
  })}`;
}

export function reviseUser(briefJson: string, storyJson: string, changes: string[]): string {
  return [
    `The plan so far.\nDesign brief:\n${briefJson}`,
    storyJson ? `Story bible:\n${storyJson}` : "",
    `The creator asked for these changes, oldest first (the last one matters most; earlier ones still hold unless it undoes them):\n${changes.map((c) => `- """${c.slice(0, 400)}"""`).join("\n")}`,
    "Rewrite the brief so it honours every change and keeps everything the changes do not touch: same names, same regions, same cast, unless a change asks otherwise.",
  ].filter(Boolean).join("\n\n");
}

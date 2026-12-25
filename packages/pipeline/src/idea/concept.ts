import {
  ART_FAMILIES, ENDING_TONES, FINALES, HUD_FACES, HUD_GAUGES, HUD_MOTIFS, HUD_MOTIONS, HUD_PLACES, OBJECTIVES, POWERS, POWER_LIMITS, POWER_PRICES, POWER_USES, SCAR_KINDS,
  SHAPES, SUBSTANCES, TALLIES, type ArtFamily, type View,
} from "@gen/spec";
import { FINALE_FORMS, FINALE_FORM_IDS, OPEN_PLAN, vocabFor, type OpenPlanWish } from "@gen/design";
import type { ReadyVocab } from "@gen/verify";
import { S, type Infer } from "../schema/builder";

const ids = <T extends object>(t: T) => Object.keys(t) as (keyof T & string)[];
const some = (xs: readonly string[]) => (xs.length ? xs : ["none"]);

export const conceptSchema = (view: View, open: boolean, ready: ReadyVocab) =>
  S.obj({
    concepts: S.arr(S.obj({
      name: S.str("A working title: two to six ordinary words."),
      familiar: S.str("What a player recognises at once, in one short sentence."),
      surprise: S.str("The one big thing nobody expects here, in one short sentence a friend would repeat."),
      minute: S.str("What the player's hands and head do in an ordinary minute, in one sentence."),
      onlyHere: S.str("Why this could not be another game with new names, in one sentence."),
      power: S.obj({
        id: S.en(["none", ...ready.powers]),
        substance: S.en(["none", ...ready.substances]),
        use: S.en(ids(POWER_USES).filter((u) => POWER_USES[u].enabled !== false)),
        limit: S.en(ids(POWER_LIMITS)),
        price: S.en(ids(POWER_PRICES)),
        strength: S.int("tier 1-5"),
        name: S.str("What people in this world call it, one to three words."),
        rule: S.str("What it does, as the player is told once: one plain sentence."),
        lesson: S.str("What the player works out for themselves later, or \"\"."),
        finale: S.en(ids(FINALES)),
      }),
      ...(open ? {
        world: S.obj({
          districts: S.int(`How many districts this story needs, ${OPEN_PLAN.districts.min}-${OPEN_PLAN.districts.max}. A chase through one quarter needs few; a land to cross needs many.`),
          acts: S.arr(S.int("Story missions in this act."), `One entry per act, ${OPEN_PLAN.acts.min}-${OPEN_PLAN.acts.max} acts, ${OPEN_PLAN.missions.min}-${OPEN_PLAN.missions.max} story missions in all. The acts are not all the same length.`),
          finale: S.en(FINALE_FORM_IDS, `How the story ends. ${FINALE_FORM_IDS.map((f) => `${f}: ${FINALE_FORMS[f].desc}`).join(" ")}`),
        }),
      } : {}),
      shape: S.en(some(ready.shapes)),
      shapeHow: S.str("How the shape runs in this story, in one or two sentences: the job and what goes wrong, the hours and what happens in them, the crime and who did it, or the place and what attacks it."),
      steps: S.arr(S.en(vocabFor(OBJECTIVES, view, open)), "The kind of each step of the main story, in order. No kind twice in a row."),
      opening: S.str("What the player is doing in the first half minute. Already in the middle of something."),
      finale: S.str("The last stretch, and what it asks that nothing before it asked."),
      boss: S.str("Who the player fights and why the idea is about that fight, or \"\" when it is not."),
      endings: S.arr(S.obj({
        title: S.str(),
        tone: S.en(ENDING_TONES),
        when: S.en(["otherwise", "choice", ...ids(TALLIES)]),
        side: S.en(["few", "many"]),
        what: S.str("What has happened to whom, in one sentence."),
      }), "Two to four, the most demanding first and \"otherwise\" last."),
      changes: S.arr(S.obj({
        where: S.str("A place in this world."),
        kind: S.en(ids(SCAR_KINDS)),
        why: S.str("What the player does or fails to do that causes it."),
      }), "Places that change for good because of the player."),
      people: S.str("Who remembers what the player does, and what they do about it."),
      look: S.obj({
        family: S.en(ids(ART_FAMILIES)),
        ground: S.str("#rrggbb"), dark: S.str("#rrggbb"), light: S.str("#rrggbb"), accent: S.str("#rrggbb"), second: S.str("#rrggbb"),
        grain: S.int("0-5"), line: S.int("0-5"),
      }),
      screen: S.obj({
        motif: S.en(ids(HUD_MOTIFS)), gauge: S.en(HUD_GAUGES), face: S.en(HUD_FACES), place: S.en(HUD_PLACES), motion: S.en(HUD_MOTIONS),
        ink: S.str("#rrggbb, the lettering"), paper: S.str("#rrggbb, behind it"), accent: S.str("#rrggbb"),
        health: S.str("This world's word for health, one word"), power: S.str("Its word for the power"), goal: S.str("Its word for the goal"),
      }),
    })),
  });

export type ConceptsOut = Infer<ReturnType<typeof conceptSchema>>;
export type ConceptWorld = { districts: number; acts: number[]; finale: string };
export type Concept = ConceptsOut["concepts"][number] & { world?: ConceptWorld };

const LEADS_MOST = 3;
export function openWish(c: Pick<Concept, "world" | "steps" | "boss">): OpenPlanWish {
  const count = new Map<string, number>();
  for (const s of c.steps) if (s !== "reach" && s !== "talk") count.set(s, (count.get(s) ?? 0) + 1);
  const lead = [...count].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, LEADS_MOST);
  return { ...(c.world ?? {}), lead, boss: !!c.boss.trim() };
}

export const hasPower = (c: Pick<Concept, "power">): boolean => c.power.id !== "none" && Object.hasOwn(POWERS, c.power.id);

const ENGINE_QUEST = "The engine writes the steps of the main quest: plan one main quest with its title and a single step, and put everything else in side quests and in what people do.";
const SHAPE_NEEDS: Record<string, string> = {
  heist: `What the shape needs: ${ENGINE_QUEST} The game starts outside the place to break into. What is taken lies only inside it. Whatever a way in asks for can be found outside. The people and things the player learns from are outside too.`,
  clock: `What the shape needs: ${ENGINE_QUEST} The things that happen are spread over the places, and in each place there is somebody to warn or a switch to throw that prevents it. The places are close together, with no locked way between them.`,
  case: `What the shape needs: ${ENGINE_QUEST} There are three to five suspects and one more person who wants the answer. Clues come from people, from places, and from things that stay where they are and can be looked at (object type sign or chest), never from something the player picks up.`,
  hold: `What the shape needs: ${ENGINE_QUEST} One object of type pylon is what must stand. The material to build with is an item. The place that is attacked names three kinds of enemy that move differently, one of them tough, and has no boss beat.`,
};

const OPEN_FINALE = "The engine writes the steps of the finale mission: plan it with its title, its giver and a single step. Every story mission before it is yours, and gives the player something the last one uses.";
const OPEN_SHAPE_NEEDS: Record<string, string> = {
  heist: `What the shape needs: ${OPEN_FINALE} The place to break into is a special region, not a district, and no earlier mission goes inside it. What is taken lies only there. The people and things the player learns from stand in different districts, and the way out leads to a named place in a district.`,
  clock: "What the shape needs: The clock runs over the whole story. Each thing that happens strikes a different district, and one mission, more often a side mission than a story one, prevents it when it is finished in time. No player can prevent them all.",
  case: `What the shape needs: ${OPEN_FINALE} There are three to five suspects and one more person who wants the answer. The clues lie in different districts, with people, at places, and on things that stay where they are and can be looked at (object type sign or chest), never on something the player picks up.`,
  hold: `What the shape needs: ${OPEN_FINALE} The place that is attacked is a special region with layout top_arena, and no earlier mission goes there. One object of type pylon stands in it. The material to build with is an item. That region names three kinds of enemy that move differently, one of them tough, and has no boss beat.`,
};

export function conceptBlock(c: Concept, open = false): string {
  const p = c.power;
  const needs = (open ? OPEN_SHAPE_NEEDS : SHAPE_NEEDS)[c.shape] ?? "";
  const lines = [
    `Familiar: ${c.familiar}`,
    `The surprise: ${c.surprise}`,
    `An ordinary minute: ${c.minute}`,
    `Why it is this game and no other: ${c.onlyHere}`,
    hasPower(c)
      ? `Signature power: ${p.name} (${p.id}${p.id === "pour" ? ` ${p.substance}` : ""}, use ${p.use}, limit ${p.limit}, price ${p.price}). ${p.rule} The engine builds it, its controls and the places that need it. Everything else in the game is there to give it something to do: never add a second big idea.`
      : "",
    `Shape: ${c.shape} (${SHAPES[c.shape as keyof typeof SHAPES]?.desc ?? ""}) ${c.shapeHow}`,
    needs,
    needs && !open ? "" : `Main story steps, in order: ${c.steps.join(", ")}`,
    `Opening: ${c.opening}`,
    `Finale: ${c.finale}`,
    c.boss ? `Boss: ${c.boss}` : "Boss: none. Nobody waits at the end to be fought: leave every boss list empty and use no boss beat, boss gate or defeat-the-boss step.",
    c.endings.length > 1 ? `Endings: ${c.endings.map((e) => `"${e.title}" (${e.tone}; ${e.when === "otherwise" ? "otherwise" : e.when === "choice" ? "decided by a choice" : `${e.side} ${e.when}`}): ${e.what}`).join(" | ")}. The engine counts, judges and shows the ending: no rule, step or line of dialogue wins the game or sets one of these counts.` : "",
    c.changes.length ? `Places that change for good: ${c.changes.map((x) => `${x.where} is ${x.kind}: ${x.why}`).join(" | ")}` : "",
    c.people ? `People remember: ${c.people}` : "",
    `Look: ${ART_FAMILIES[c.look.family as ArtFamily]?.label ?? c.look.family}. ${ART_FAMILIES[c.look.family as ArtFamily]?.desc ?? ""}`,
  ];
  return `The concept this game was built around (binding; serve it, and where it disagrees with the player's own words the player's words win):\n${lines.filter(Boolean).map((l) => `- ${l}`).join("\n")}`;
}

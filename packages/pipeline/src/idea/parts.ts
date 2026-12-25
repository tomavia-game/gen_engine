import { BUILD_KINDS, ENDING_TONES, SCAR_KINDS, SIGNATURE_TWISTS, TALLIES, type ShapeId } from "@gen/spec";
import type { ReadyVocab } from "@gen/verify";
import { S, type Infer, type Sch } from "../schema/builder";
import { hasPower, type Concept } from "./concept";

const ids = <T extends object>(t: T) => Object.keys(t) as (keyof T & string)[];
const region = () => S.str("region id");
const act = () => S.obj({ do: S.str("action id from the vocabulary"), ref: S.str("the id it acts on, or \"\""), n: S.num("amount, or 0"), text: S.str("words the player reads, or \"\"") });

export const DEEDS = ["harm", "theft", "help", "broken_word", "waste", "kindness", "killing"] as const;
export const ENDING_WHENS = ["otherwise", "choice", "scarred", "liked_by", "hated_by", ...ids(TALLIES)] as const;

const powerPart = (ready: ReadyVocab) => ({
  twists: S.arr(S.obj({ region: region(), twist: S.en(ids(SIGNATURE_TWISTS)) }), "Up to three places, never the first, where the power turns out differently."),
  second: S.obj({ power: S.en(["none", ...ready.powers]), substance: S.en(["none", ...ready.substances]), region: S.str("region id where it joins the first, or \"\"") }, "\"none\" unless two things meeting is the whole idea."),
});

const endingsPart = {
  endings: S.arr(S.obj({
    title: S.str("Two to five plain words."),
    tone: S.en(ENDING_TONES),
    text: S.str("What has happened to whom, one or two short whole sentences."),
    when: S.en(ENDING_WHENS),
    side: S.en(["few", "many"]),
    ref: S.str("For choice the flag chose_<option>, for scarred the change id, for liked_by and hated_by the npc id, else \"\"."),
  }), "The most demanding first, \"otherwise\" last."),
};

const scarsPart = {
  scars: S.arr(S.obj({ id: S.str(), region: region(), kind: S.en(ids(SCAR_KINDS)), text: S.str("What the player sees has happened, one short sentence.") }), "One to four."),
};

const peoplePart = {
  people: S.arr(S.obj({
    npc: S.str("npc id"),
    minds: S.arr(S.en(DEEDS), "What this person cares about."),
    tells: S.arr(S.str("npc id")),
    leaves: S.bool(),
    gift: S.str("item id they give when they are loyal, or \"\""),
    warm: S.str("What they say to somebody they have come to like, or \"\""),
    cold: S.str("What they say to somebody who let them down, or \"\""),
    hates: S.str("What they say to somebody they hate, or \"\""),
  }), "Two or three people the player meets more than once."),
};

const SHAPE_PARTS: Record<Exclude<ShapeId, "journey">, () => Record<string, Sch<unknown>>> = {
  heist: () => ({
    heist: S.obj({
      target: S.str("item id of what is taken"),
      place: S.str("region id where it is"),
      out: S.str("region id the player must reach with it"),
      approaches: S.arr(S.obj({ id: S.str(), name: S.str(), desc: S.str("How this way in differs, one short sentence."), item: S.str("item id this way needs, or \"\""), via: S.str("landmark or region id it goes through, or \"\""), do: S.arr(act()) }), "Two or three ways in that play differently."),
      intel: S.arr(S.obj({ id: S.str(), name: S.str(), desc: S.str("What the player learns, one short sentence."), region: region(), at: S.str("landmark id, or \"\""), from: S.str("npc id who says it, or \"\""), do: S.arr(act()) }), "Two to four things to learn before the job, each of which changes it."),
      trouble: S.str("What goes wrong, one short sentence."),
      troubleDo: S.arr(act()),
    }),
  }),
  clock: () => ({
    clock: S.obj({
      mode: S.en(["once", "loop"]),
      span: S.int("tier 1-5"),
      what: S.str("What is coming, a few plain words."),
      moments: S.arr(S.obj({ id: S.str(), at: S.int("1-10, how far through the time"), name: S.str(), text: S.str("What happens, one short sentence."), saved: S.str("flag set when the player prevented it"), do: S.arr(act()) }), "Three to six things that happen whether the player is there or not, in different places."),
    }),
  }),
  case: () => ({
    case: S.obj({
      question: S.str("What everybody wants to know, as a question."),
      suspects: S.arr(S.str("npc id"), "Three to five."),
      culprit: S.str("npc id of the one who did it"),
      hearer: S.str("npc id the player names somebody to; not a suspect"),
      need: S.int("how many clues are enough"),
      clues: S.arr(S.obj({ id: S.str(), name: S.str(), text: S.str("What it shows, one plain sentence."), points: S.str("npc id it points at, or \"\""), clears: S.arr(S.str("npc id")), from: S.en(["person", "thing", "place"]), ref: S.str("npc, object, item or landmark id"), region: region(), after: S.str("clue id needed first, or \"\"") }), "Five to eight. More of them point at the culprit than at anybody else, and at least one clears a tempting suspect."),
    }),
  }),
  hold: () => ({
    hold: S.obj({
      heart: S.str("object or landmark id that must stand"),
      region: region(),
      rounds: S.int("how many attacks, tier 1-5"),
      calm: S.int("tier 1-5, how long between them"),
      material: S.str("item id that is spent to build"),
      builds: S.arr(S.obj({ id: S.str(), name: S.str(), desc: S.str("What it does, one short sentence."), kind: S.en(ids(BUILD_KINDS)), cost: S.int("tier 1-5"), look: S.str("what it looks like") }), "Three to five, made of what is lying about in this world."),
    }),
  }),
};

export function partsSchema(c: Concept, ready: ReadyVocab) {
  const shape = c.shape !== "journey" && ready.shapes.includes(c.shape as ShapeId) ? SHAPE_PARTS[c.shape as Exclude<ShapeId, "journey">]() : {};
  return S.obj({
    ...(hasPower(c) ? powerPart(ready) : {}),
    ...(ready.endings ? endingsPart : {}),
    ...(ready.scars ? scarsPart : {}),
    ...(ready.memory ? peoplePart : {}),
    ...shape,
  });
}

type Shapes = { heist: Record<string, unknown>; clock: Record<string, unknown>; case: Record<string, unknown>; hold: Record<string, unknown> };
export type IdeaParts = Partial<
  Infer<ReturnType<typeof S.obj<ReturnType<typeof powerPart>>>> & Infer<ReturnType<typeof S.obj<typeof endingsPart>>> & Infer<ReturnType<typeof S.obj<typeof scarsPart>>> & Infer<ReturnType<typeof S.obj<typeof peoplePart>>> & Shapes
>;

export const partsNeeded = (c: Concept, ready: ReadyVocab): boolean => Object.keys(partsSchema(c, ready).json.properties ?? {}).length > 0;

/**
 * The story bible (docs/FLESHOUT.md, P1): one top-model call after the brief that
 * every later stage of an open world reads, so missions, dialogue and barks agree.
 *
 * It holds the premise, the player character, the rival, a cast of eight to twelve
 * named characters with what each wants and how they relate, three acts (each with a
 * turning point and the outline of its story missions, which gives the per-act mission
 * calls a shared id plan), the finale, the choices whose flags later content reads, and
 * two or three endings (the last unconditional). Plain words and names only: no
 * numbers, no mechanics.
 */
import { S, type Infer } from "../schema/builder";

export const storySchema = () =>
  S.obj({
    premise: S.str("The story in two plain sentences: who the player is, what they want, what stands in the way."),
    player: S.obj({
      name: S.str("The player character's name (the brief's player)."),
      want: S.str("What they want, in one sentence."),
      flaw: S.str("What gets in their way inside themselves, in one sentence."),
    }),
    rival: S.obj({
      name: S.str("The rival's name: one of the cast below, who stands in a district and can be met."),
      want: S.str("What the rival wants, in one sentence."),
      method: S.str("How the rival works against the player, in one sentence."),
    }),
    cast: S.arr(S.obj({
      name: S.str("Short, original, easy to say."),
      role: S.str("giver, shopkeeper, rival, ally, informant, boss's lieutenant, family..."),
      wants: S.str("What they want from the player or the world, in one sentence."),
      relation: S.str("How they relate to the player and to one other named character, in one sentence."),
      voice: S.str("How they talk, in a few words."),
      region: S.str("Region name from the brief where they stand."),
    }), "8-12 named characters, the brief's cast first, including the rival and every mission giver."),
    acts: S.arr(S.obj({
      title: S.str("Under 40 chars."),
      intro: S.str("One plain sentence shown when the act begins: what changed and what the player is after now."),
      turn: S.str("The turning point that ends the act, in one sentence."),
      missions: S.arr(S.obj({
        title: S.str("Story mission title, under 40 chars."),
        giver: S.str("Name of the character who offers it."),
        beat: S.str("What happens and what it opens (a district, a weapon or tool, a faction's goodwill), in one sentence."),
      }), "3-4 story missions of this act, in order."),
      side: S.arr(S.str(), "1-2 side missions or activities this act opens, each as a title and a few words."),
    }), "Exactly three acts."),
    finale: S.obj({
      title: S.str("The finale mission's title."),
      beat: S.str("Where it happens and what the player must do to win, in one sentence."),
    }),
    choices: S.arr(S.obj({
      flag: S.str("lower_snake_case flag the choice sets, starting chose_ (chose_spare_kade)."),
      who: S.str("Name of the character who puts the choice to the player."),
      act: S.int("Act number 1-3 where it happens."),
      question: S.str("The choice in one plain sentence, with both options."),
      consequence: S.str("What later changes because of it (a line, a mission, the ending), in one sentence."),
    }), "1-2 choices with consequences later in the story."),
    endings: S.arr(S.obj({
      id: S.str("lower_snake_case id that set_ending actions name (free_and_clear)."),
      title: S.str("Under 50 chars."),
      text: S.str("What happened, plainly, under 240 chars (the writing-endings skill)."),
      flag: S.str("The choice flag this ending needs, or \"\" for the ending shown otherwise."),
      set: S.bool("true: needs the flag set; false: needs it unset."),
    }), "2-3 endings; the last one has flag \"\" and always applies."),
  });
export type StoryOut = Infer<ReturnType<typeof storySchema>>;

/** How many acts the bible writes; the spec allows five. */
export const STORY_ACTS = 3;

import { inWords, type OpenPlan } from "@gen/design";
import { S, type Infer } from "../schema/builder";

export const storySchema = (plan: Pick<OpenPlan, "acts">) =>
  S.obj({
    premise: S.str("The story in one breath: who did what to whom, and what the player is going to do about it."),
    player: S.obj({
      name: S.str("The player character's name (the brief's player)."),
      want: S.str("What they want, in one sentence."),
      flaw: S.str("What gets in their way inside themselves, in one sentence."),
    }),
    rival: S.obj({
      name: S.str("The rival's name: one of the cast below, who stands in a district and can be met."),
      want: S.str("What the rival wants or fears, and why they think they were right, in one sentence."),
      event: S.str("The one thing that happened between the rival and the player before the game, as somebody could have seen it, and who tells the player about it early, in one sentence."),
      method: S.str("How the rival works against the player, in one sentence."),
    }),
    cast: S.arr(S.obj({
      name: S.str("Short, original, easy to say."),
      role: S.str("giver, shopkeeper, rival, ally, informant, boss's lieutenant, family..."),
      wants: S.str("What they want or fear in this story, and what they lose if it goes wrong, in one sentence."),
      relation: S.str("What they feel about the player, and what is between them and one other named character, in one sentence."),
      voice: S.str("How much they talk, and one way of speaking nobody else here has, in a few words."),
      region: S.str("Region name from the brief where they stand."),
    }), "8-12 named characters, the brief's cast first, including the rival and every mission giver."),
    acts: S.arr(S.obj({
      title: S.str("Under 40 chars."),
      intro: S.str("One short sentence of news that makes things worse, shown when the act begins, or \"\"."),
      turn: S.str("The turning point that ends the act, in one sentence."),
      missions: S.arr(S.obj({
        title: S.str("Story mission title, under 40 chars."),
        giver: S.str("Name of the character who offers it."),
        beat: S.str("Whose situation changes and how, and what it opens (a district, a weapon or tool, a faction's goodwill), in one sentence."),
      }), `The story missions of this act, in order: ${plan.acts.map((n, i) => `${inWords(n)} in act ${i + 1}`).join(", ")}.`),
      side: S.arr(S.str(), "1-2 side missions or activities this act opens, each as a title and a few words."),
    }), `Exactly ${inWords(plan.acts.length)} ${plan.acts.length === 1 ? "act" : "acts"}.`),
    finale: S.obj({
      title: S.str("The finale mission's title."),
      beat: S.str("Where it happens and what the player must do to win, in one sentence."),
    }),
    choices: S.arr(S.obj({
      flag: S.str("lower_snake_case flag the choice sets, starting chose_ (chose_spare_kade)."),
      who: S.str("Name of the character who puts the choice to the player."),
      act: S.int(`Act number 1-${plan.acts.length} where it happens.`),
      question: S.str("The choice in one plain sentence, with both options."),
      consequence: S.str("What later changes because of it (a line, a mission, the ending), in one sentence."),
    }), "1-2 choices with consequences later in the story."),
    endings: S.arr(S.obj({
      id: S.str("lower_snake_case id that set_ending actions name (free_and_clear)."),
      title: S.str("Under 50 chars."),
      text: S.str("What happened next to somebody the player met, in one or two whole sentences (the writing-endings skill)."),
      flag: S.str("The choice flag this ending needs, or \"\" for the ending shown otherwise."),
      set: S.bool("true: needs the flag set; false: needs it unset."),
    }), "2-3 endings; the last one has flag \"\" and always applies."),
  });
export type StoryOut = Infer<ReturnType<typeof storySchema>>;

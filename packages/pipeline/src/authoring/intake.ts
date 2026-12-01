/**
 * The intake schema: the safety verdict, references, design axes and onboarding
 * questions the small model fills for a prompt. Kept apart from the other authoring
 * schemas because intake (and mature-content detection) is owned separately
 * (docs/OPENWORLD.md, "Where two packages would touch the same file").
 */
import { MATURE_THEMES } from "@gen/spec";
import { GENRES, ONBOARDING_AXES, PATTERN_TAGS, type AxisId } from "@gen/design";
import { S, type Infer, type Sch } from "../schema/builder";

/** Per design axis: its option ids, plus "" (intake: the prompt does not settle it). */
const axisEnums = (withUnknown: boolean) =>
  S.obj(Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, S.en(withUnknown ? [...a.options.map((o) => o.id), ""] : a.options.map((o) => o.id))])) as Record<AxisId, Sch<string>>);

export const intakeSchema = () =>
  S.obj({
    safety: S.en(["ok", "refuse"], "refuse only for sexual content, anything sexualising minors, targeting real people, real-world harm instructions, hateful or harassing content, or self-harm promotion. Violence, guns, crime, police, drugs, gore and strong language are themes listed in mature, never a reason to refuse."),
    refusal: S.str("If refusing: one kind, player-facing sentence suggesting a different idea. Otherwise \"\"."),
    mature: S.arr(S.en(MATURE_THEMES), "Each mature theme the game would need to be what the request asks for; [] when none. violence means realistic violence against people (murder, executions, shootouts), never fighting monsters, goblins, robots, undead or other creatures. Horror and dark fantasy alone are not mature themes."),
    summary: S.str("One line restating the game idea in your own words. No names of existing games or characters."),
    references: S.arr(S.obj({
      name: S.str("An existing game, film or franchise the request names or clearly evokes."),
      feel: S.str("What to borrow from it in generic mechanical terms only (feel, structure, rhythm). Never characters, names or levels."),
    })),
    known: axisEnums(true),
    guess: axisEnums(false),
    secondaryGenre: S.en([...GENRES, "none"]),
    toneWords: S.str("The feel in a few words of your own, e.g. \"wistful and cozy with an eerie edge\"."),
    tags: S.arr(S.en(PATTERN_TAGS as string[]), "3-8 design pattern tags that fit this idea."),
    questions: S.arr(S.obj({
      axis: S.en(ONBOARDING_AXES.map((a) => a.id)),
      text: S.str("The question, short and friendly, in this idea's own terms."),
      options: S.arr(S.obj({
        option: S.str("One of that axis's option ids."),
        label: S.str("2-5 words, in this idea's own terms"),
        hint: S.str("One short line on what this choice changes in the game."),
      })),
    }), "One tailored question for each axis that is unknown and would change this game most (at most four)."),
  });
export type IntakeOut = Infer<ReturnType<typeof intakeSchema>>;

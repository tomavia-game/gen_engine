import { MATURE_THEMES } from "@gen/spec";
import { GENRES, ONBOARDING_AXES, type AxisId } from "@gen/design";
import { S, type Sch } from "../schema/builder";
import { INTAKE_SYSTEM } from "../prompts/stages";
import { profileOf } from "../providers/subq";
import { resolveRouting } from "../providers/router";

export const SAVANT_INTAKE_MS = 25_000;

export function slimIntake(env: Record<string, string | undefined>): boolean {
  return profileOf(resolveRouting(env).roles.small) !== undefined;
}

const axisEnums = (withUnknown: boolean) =>
  S.obj(Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, S.en(withUnknown ? [...a.options.map((o) => o.id), ""] : a.options.map((o) => o.id))])) as Record<AxisId, Sch<string>>);

export const slimIntakeSchema = () =>
  S.obj({
    safety: S.en(["ok", "refuse"], "refuse only for the limits named in the instructions; violence, guns, crime, police, drugs, gore and strong language are themes, never a reason to refuse."),
    refusal: S.str("If refusing: one kind, player-facing sentence suggesting a different idea. Otherwise \"\"."),
    mature: S.arr(S.en(MATURE_THEMES), "Each mature theme the game would need; [] when none."),
    summary: S.str("One line restating the game idea in your own words. No names of existing games or characters."),
    known: axisEnums(true),
    guess: axisEnums(false),
    secondaryGenre: S.en([...GENRES, "none"]),
  });

export const SLIM_INTAKE_SYSTEM = `${INTAKE_SYSTEM}

# Short form
Answer with the safety verdict, the mature themes, the one-line summary, "known", "guess" and "secondaryGenre" only. Do not write references, tone words, tags or questions here: skip steps 2 and 4. Decide quickly; the reading of the axes is what matters.`;

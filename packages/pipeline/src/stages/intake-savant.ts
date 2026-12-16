/**
 * Intake on SubQ Savant only (the small role's provider is `subq`). Intake answers inside the API
 * request (30 s at the gateway), and Savant writes the full intake answer (about 3,800 tokens with
 * the tailored questions) in 65 to 85 s at its pace of 45 to 60 tokens a second, so the full call
 * timed out on every Savant job and the plain-words fallback chose the kind of game (#233).
 *
 * The short form asks only for what the fallback cannot know and the sheet cannot ask: the safety
 * verdict, the themes, the summary and the reading of each axis. The questions keep the sheet's own
 * wording. One attempt with the whole of the request's time, no retry: a second attempt could not
 * end in time. The default models never come here (packages/pipeline/src/elements/identity.test.ts
 * holds their prompts and schemas).
 */
import { MATURE_THEMES } from "@gen/spec";
import { GENRES, ONBOARDING_AXES, type AxisId } from "@gen/design";
import { S, type Sch } from "../schema/builder";
import { INTAKE_SYSTEM } from "../prompts/stages";
import { profileOf } from "../providers/subq";
import { resolveRouting } from "../providers/router";

/** One attempt, cut here: with moderation in parallel and the handler's own work the request ends under 30 s. */
export const SAVANT_INTAKE_MS = 25_000;

/** True when intake's model (the small role) is on a provider with a time profile, which today is SubQ. */
export function slimIntake(env: Record<string, string | undefined>): boolean {
  return profileOf(resolveRouting(env).roles.small) !== undefined;
}

const axisEnums = (withUnknown: boolean) =>
  S.obj(Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, S.en(withUnknown ? [...a.options.map((o) => o.id), ""] : a.options.map((o) => o.id))])) as Record<AxisId, Sch<string>>);

/** The fields of the intake schema the short form keeps, with the same names and values (authoring/intake.ts). */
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

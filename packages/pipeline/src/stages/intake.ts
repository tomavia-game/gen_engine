/**
 * Stage 1: intake. Moderation (free) and the small model run in parallel.
 * Produces the safety verdict, the mature themes in the prompt, reference
 * handling, design axes and the design sheet (every question that applies, the
 * least certain ones up front in the prompt's own terms; docs/FLESHOUT.md, O1).
 *
 * Refusals (docs/OPENWORLD.md, "Mature content"): moderation refuses outright only
 * for sexual, sexual/minors, hate, harassment and self-harm; the model refuses only
 * for the four CONTENT_LIMITS, hate or harassment and self-harm promotion. Violence,
 * guns, crime, police, drugs, gore and strong language are themes: they are listed
 * in `mature` (the model's list, plus obvious keywords and moderation flags as a
 * backup) so the creator can confirm 18+, and never refuse on their own.
 */
import type { IntakeOutput, MatureTheme, PipelineHost } from "@gen/spec";
import { axesFromChoice, choiceFromIntake, choiceFromPrompt, choiceFromWords, difficultyFromPrompt, engagingDefaults, openKindOf, openOnlyWhenAsked, sheetFromIntake, type IntakeState, type SheetOptions } from "../authoring/axes";
import { intakeSchema, type IntakeOut } from "../authoring/intake";
import { INTAKE_SYSTEM, intakeUser } from "../prompts/stages";
import { CostMeter } from "../providers/cost";
import { createModels, newPace, timeProfile } from "../providers/router";
import type { Models, Moderation } from "../providers/types";
import { Deadline, realClock, type Clock } from "../util/clock";
import { RefusalError } from "../util/retry";
import { clip } from "../util/text";
import { scrubText } from "../protected";
import { ALWAYS_REFUSE, normaliseThemes, themesFromKeywords, themesFromModeration } from "../prompts/mature";
import { animalsNotice, askedAnimals } from "./animals";
import { makingNotice } from "./making";
import { verbsNotice } from "./verbs";
import { applyUnsupported, movesNotice, partialNotice, unsupportedRequest } from "./unsupported";
import { solitaryOn, solitaryRequest } from "./solitary";
import { openFamilyOf, openWorldsEnabled } from "./open";
import { SAVANT_INTAKE_MS, SLIM_INTAKE_SYSTEM, slimIntake, slimIntakeSchema } from "./intake-savant";
const REFUSAL = "That idea isn't something we can make into a game here. How about a different adventure, maybe one with a hero, a strange place and a mystery to solve?";

/** Shown on the sheet when the intake model gave no answer: the choices are defaults from the prompt's plain words. */
export const FROM_WORDS_NOTICE = "We could not read your idea in detail in time, so these choices start from its plain words. Check the kind of game before you start: every kind we can make is offered there.";

/** Cap on one intake model call; with the retry (deadline.has(12 s)) the two attempts stay under about 27 s. */
export const INTAKE_CALL_MS = 12_000;

export interface IntakeDeps {
  models?: Models;
  meter?: CostMeter;
  clock?: Clock;
  /** Camera modes and optional systems the sheet offers; default what @gen/spec enables (tests inject lists). */
  sheet?: SheetOptions;
}

export async function intake(prompt: string, host: PipelineHost, deps: IntakeDeps = {}): Promise<IntakeOutput> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  // A slower model's profile stretches the call cap (Savant: 24 s), not the 40 s: intake answers inside the
  // API's 30 s request, so the retry gate grows with the cap and a retry still ends in time.
  const pace = deps.models ? { callScale: 1 } : timeProfile(host.env);
  // SubQ Savant cannot write the full answer inside the request: it gets the short form, once (stages/intake-savant.ts).
  const slim = !deps.models && slimIntake(host.env);
  const deadline = new Deadline(clock, 40_000, pace.callScale);
  // A slow model's pace (SubQ runs only) is measured here too and travels to the run in the state.
  const measured = deps.models ? undefined : newPace(host.env);
  const models = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => !slim && deadline.has(12_000 * pace.callScale), ...(measured ? { pace: measured } : {}) });
  await host.progress({ stage: "intake", status: "running", pct: 1 }).catch(() => {});

  const moderation: Promise<Moderation | null> = models.moderate(prompt).catch(() => null);
  let out: Partial<IntakeOut> = {};
  let modelRefused = false;
  let modelFailed = false;
  try {
    out = slim
      ? await models.json<Partial<IntakeOut>>({
          role: "small", label: "intake", system: SLIM_INTAKE_SYSTEM, user: intakeUser(prompt),
          schema: slimIntakeSchema().json, schemaName: "intake_short", effort: "low", maxTokens: 2000, timeoutMs: SAVANT_INTAKE_MS,
        })
      : await models.json<IntakeOut>({
          role: "small", label: "intake", system: INTAKE_SYSTEM, user: intakeUser(prompt),
          // Intake normally answers in 3 to 6 s. A call that hangs is cut at INTAKE_CALL_MS so the model
          // layer's one retry still fits inside the API request that waits for this (30 s on AWS).
          schema: intakeSchema().json, schemaName: "intake", effort: "low", maxTokens: 8000, timeoutMs: deadline.callTimeout(INTAKE_CALL_MS),
        });
  } catch (err) {
    if (err instanceof RefusalError) modelRefused = true;
    else modelFailed = true;
    // Any other failure: continue with defaults so the player is never blocked by intake.
  }
  const mod = await moderation;
  const hardFlag = !!mod?.flagged && mod.categories.some((c) => ALWAYS_REFUSE.test(c));
  const refuse = hardFlag || modelRefused || out.safety === "refuse";
  const cost = meter.total();
  if (refuse) {
    await host.progress({ stage: "intake", status: "failed", pct: 100, note: "declined", cost }).catch(() => {});
    return { ok: false, refusal: clip(out.refusal || REFUSAL, 300), summary: "", questions: [], state: null, cost };
  }
  // With no answer from the model, the prompt's own plain words decide what they can (an open world stays one).
  // A guessed open world is not an asked-for one: the default stays regional unless the prompt asks (axes.ts).
  // The challenge the prompt asks for in plain words backs the model's reading; it is the difficulty question's default.
  // Without the model, the view and the kind of game named in plain words ("top-down", "platformer") are read too.
  const asked = difficultyFromPrompt(prompt, modelFailed ? choiceFromPrompt(prompt, choiceFromWords(prompt, choiceFromIntake(out))) : openOnlyWhenAsked(prompt, out, choiceFromIntake(out)));
  const read = openWorldsEnabled(host.env) ? openKindOf(prompt, String(out.secondaryGenre ?? ""), asked) : asked;
  const known = read.known;
  // A kind of game the engine cannot make (tower defense, match-3, cards...) is said so on the sheet, with the
  // closest games it can make as the genre question, before anything is spent (stages/unsupported.ts).
  const unsupported = unsupportedRequest(prompt);
  const engaging = engagingDefaults(read.choice, known, prompt);
  const choice = unsupported && !unsupported.closest.includes(engaging.genre) ? { ...engaging, genre: unsupported.closest[0]! } : engaging;
  const axes = axesFromChoice(choice, out);
  // The design sheet: every question that applies, the least certain ones up front (docs/FLESHOUT.md, O1).
  // A from-words sheet is a guess: its genre question offers the other family of games too (open-world kinds
  // beside a regional guess, regional kinds beside an open-world guess), whenever open worlds can be made.
  const sheetOpts: SheetOptions = { ...deps.sheet, ...(modelFailed && openWorldsEnabled(host.env) ? { offerOpen: true } : {}), ...(askedAnimals(prompt).length ? { animals: true } : {}) };
  let { questions, questionAxis } = sheetFromIntake(out, known, choice, sheetOpts);
  // Questions and the summary are shown to the player: no protected names there either.
  const scrub = (s: string) => scrubText(s);
  for (const q of questions) {
    q.text = scrub(q.text);
    for (const o of q.options) (o.label = scrub(o.label)), o.hint && (o.hint = scrub(o.hint));
  }
  const summary = scrub(clip(out.summary || prompt, 200, { longest: true }));
  let notice = "";
  if (unsupported) {
    ({ questions, notice } = applyUnsupported(unsupported, choice, questions));
    questionAxis = { ...questionAxis, genre: "genre" };
  } else if (modelFailed) {
    // The sheet is not the model's reading: say so, and put the kind of game first for the creator to check.
    notice = FROM_WORDS_NOTICE;
  }
  // A kind the engine makes in part (a mystery): the sheet says what that means; nothing is moved (#101).
  else {
    const open = !!openFamilyOf(axes) && openWorldsEnabled(host.env);
    notice = [partialNotice(prompt), makingNotice(prompt, open), verbsNotice(prompt, open), animalsNotice(prompt, open), movesNotice(prompt, axes.view, open)].filter(Boolean).join(" ");
  }
  const mature = detectThemes(prompt, out.mature, mod?.flagged ? mod.categories : []);
  // The themes ride in the opaque state too, so the run knows them (prompts/mature.ts policyFor).
  const state: IntakeState & { mature?: MatureTheme[] } = { v: 3, axes, choice, known, summary, questions, questionAxis, ...(mature.length ? { mature } : {}), ...(unsupported ? { unsupported } : {}), ...(modelFailed ? { fromWords: true } : {}), ...(measured ? { pace: measured.snapshot() } : {}), ...(solitaryOn(host.env) && solitaryRequest(prompt) ? { solitary: true as const } : {}) };
  await host.progress({ stage: "intake", status: "done", pct: 5, cost }).catch(() => {});
  return { ok: true, summary, questions, state, cost, ...(mature.length ? { mature } : {}), ...(notice ? { notice } : {}) };
}

/** The model's themes, plus obvious keywords and moderation flags as a backup; in MATURE_THEMES order. */
export function detectThemes(prompt: string, model: readonly unknown[] | undefined, flagged: readonly string[]): MatureTheme[] {
  return normaliseThemes([...(Array.isArray(model) ? model : []), ...themesFromKeywords(prompt), ...themesFromModeration(flagged)]);
}

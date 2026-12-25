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

export const FROM_WORDS_NOTICE = "We could not read your idea in detail in time, so these choices start from its plain words. Check the kind of game before you start: every kind we can make is offered there.";

export const INTAKE_CALL_MS = 12_000;

export interface IntakeDeps {
  models?: Models;
  meter?: CostMeter;
  clock?: Clock;
  sheet?: SheetOptions;
}

export async function intake(prompt: string, host: PipelineHost, deps: IntakeDeps = {}): Promise<IntakeOutput> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const pace = deps.models ? { callScale: 1 } : timeProfile(host.env);
  const slim = !deps.models && slimIntake(host.env);
  const deadline = new Deadline(clock, 40_000, pace.callScale);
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
          schema: intakeSchema().json, schemaName: "intake", effort: "low", maxTokens: 8000, timeoutMs: deadline.callTimeout(INTAKE_CALL_MS),
        });
  } catch (err) {
    if (err instanceof RefusalError) modelRefused = true;
    else modelFailed = true;
  }
  const mod = await moderation;
  const hardFlag = !!mod?.flagged && mod.categories.some((c) => ALWAYS_REFUSE.test(c));
  const refuse = hardFlag || modelRefused || out.safety === "refuse";
  const cost = meter.total();
  if (refuse) {
    await host.progress({ stage: "intake", status: "failed", pct: 100, note: "declined", cost }).catch(() => {});
    return { ok: false, refusal: clip(out.refusal || REFUSAL, 300), summary: "", questions: [], state: null, cost };
  }
  const asked = difficultyFromPrompt(prompt, modelFailed ? choiceFromPrompt(prompt, choiceFromWords(prompt, choiceFromIntake(out))) : openOnlyWhenAsked(prompt, out, choiceFromIntake(out)));
  const read = openWorldsEnabled(host.env) ? openKindOf(prompt, String(out.secondaryGenre ?? ""), asked) : asked;
  const known = read.known;
  const unsupported = unsupportedRequest(prompt);
  const engaging = engagingDefaults(read.choice, known, prompt);
  const choice = unsupported && !unsupported.closest.includes(engaging.genre) ? { ...engaging, genre: unsupported.closest[0]! } : engaging;
  const axes = axesFromChoice(choice, out);
  const sheetOpts: SheetOptions = { ...deps.sheet, ...(modelFailed && openWorldsEnabled(host.env) ? { offerOpen: true } : {}), ...(askedAnimals(prompt).length ? { animals: true } : {}) };
  let { questions, questionAxis } = sheetFromIntake(out, known, choice, sheetOpts);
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
    notice = FROM_WORDS_NOTICE;
  }
  else {
    const open = !!openFamilyOf(axes) && openWorldsEnabled(host.env);
    notice = [partialNotice(prompt), makingNotice(prompt, open), verbsNotice(prompt, open), animalsNotice(prompt, open), movesNotice(prompt, axes.view, open)].filter(Boolean).join(" ");
  }
  const mature = detectThemes(prompt, out.mature, mod?.flagged ? mod.categories : []);
  const state: IntakeState & { mature?: MatureTheme[] } = { v: 3, axes, choice, known, summary, questions, questionAxis, ...(mature.length ? { mature } : {}), ...(unsupported ? { unsupported } : {}), ...(modelFailed ? { fromWords: true } : {}), ...(measured ? { pace: measured.snapshot() } : {}), ...(solitaryOn(host.env) && solitaryRequest(prompt) ? { solitary: true as const } : {}) };
  await host.progress({ stage: "intake", status: "done", pct: 5, cost }).catch(() => {});
  return { ok: true, summary, questions, state, cost, ...(mature.length ? { mature } : {}), ...(notice ? { notice } : {}) };
}

export function detectThemes(prompt: string, model: readonly unknown[] | undefined, flagged: readonly string[]): MatureTheme[] {
  return normaliseThemes([...(Array.isArray(model) ? model : []), ...themesFromKeywords(prompt), ...themesFromModeration(flagged)]);
}

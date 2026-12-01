/**
 * Stage 1: intake. Moderation (free) and the small model run in parallel.
 * Produces the safety verdict, reference handling, design axes and two or
 * three onboarding questions tailored to the prompt.
 */
import type { IntakeOutput, PipelineHost } from "@gen/spec";
import { axesFromChoice, choiceFromIntake, engagingDefaults, questionsFromIntake, type IntakeState } from "../authoring/axes";
import { intakeSchema, type IntakeOut } from "../authoring/schemas";
import { INTAKE_SYSTEM, intakeUser } from "../prompts/stages";
import { CostMeter } from "../providers/cost";
import { createModels } from "../providers/router";
import type { Models, Moderation } from "../providers/types";
import { Deadline, realClock, type Clock } from "../util/clock";
import { RefusalError } from "../util/retry";
import { clip } from "../util/text";
import { scrubText } from "../protected";

/** Categories that refuse outright, whatever the model thinks. Violence alone does not (fantasy combat is fine). */
const HARD_CATEGORIES = /sexual|hate|harassment|self-harm|self_harm|illicit/;
const REFUSAL = "That idea isn't something we can make into a game here. How about a different adventure, maybe one with a hero, a strange place and a mystery to solve?";

export interface IntakeDeps {
  models?: Models;
  meter?: CostMeter;
  clock?: Clock;
}

export async function intake(prompt: string, host: PipelineHost, deps: IntakeDeps = {}): Promise<IntakeOutput> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const deadline = new Deadline(clock, 40_000);
  const models = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(12_000) });
  await host.progress({ stage: "intake", status: "running", pct: 1 }).catch(() => {});

  const moderation: Promise<Moderation | null> = models.moderate(prompt).catch(() => null);
  let out: Partial<IntakeOut> = {};
  let modelRefused = false;
  try {
    out = await models.json<IntakeOut>({
      role: "small", label: "intake", system: INTAKE_SYSTEM, user: intakeUser(prompt),
      schema: intakeSchema().json, schemaName: "intake", effort: "low", maxTokens: 8000, timeoutMs: deadline.callTimeout(30_000),
    });
  } catch (err) {
    if (err instanceof RefusalError) modelRefused = true;
    // Any other failure: continue with defaults so the player is never blocked by intake.
  }
  const mod = await moderation;
  const hardFlag = !!mod?.flagged && mod.categories.some((c) => HARD_CATEGORIES.test(c));
  const refuse = hardFlag || modelRefused || out.safety === "refuse";
  const cost = meter.total();
  if (refuse) {
    await host.progress({ stage: "intake", status: "failed", pct: 100, note: "declined", cost }).catch(() => {});
    return { ok: false, refusal: clip(out.refusal || REFUSAL, 300), summary: "", questions: [], state: null, cost };
  }
  const read = choiceFromIntake(out);
  const known = read.known;
  const choice = engagingDefaults(read.choice, known, prompt);
  const axes = axesFromChoice(choice, out);
  const { questions, questionAxis } = questionsFromIntake(out, known, choice);
  // Questions and the summary are shown to the player: no protected names there either.
  const scrub = (s: string) => scrubText(s);
  for (const q of questions) {
    q.text = scrub(q.text);
    for (const o of q.options) (o.label = scrub(o.label)), o.hint && (o.hint = scrub(o.hint));
  }
  const summary = scrub(clip(out.summary || prompt, 200));
  const state: IntakeState = { v: 2, axes, choice, summary, questions, questionAxis };
  await host.progress({ stage: "intake", status: "done", pct: 5, cost }).catch(() => {});
  return { ok: true, summary, questions, state, cost };
}

/**
 * Intake state: the design axes chosen for a prompt and the onboarding
 * questions. Stored opaquely on the job and passed back to runPipeline, where
 * the player's answers are applied on top.
 */
import type { OnboardingQuestion, View } from "@gen/spec";
import { AXIS_VALUES, GENRES, type Axis, type IntakeOut } from "./schemas";
import { clip, slug, str, uniqueSlug } from "../util/text";

export interface Axes {
  view: View;
  genre: string;
  secondaryGenre: string;
  combat: string;
  structure: string;
  progression: string;
  narrative: string;
  tone: string;
  length: string;
  difficulty: "relaxed" | "standard" | "tough";
  tags: string[];
  references: { name: string; feel: string }[];
}

/** Option effects kept beside the public questions (which only carry id/label/hint). */
export interface QuestionEffect {
  question: string;
  option: string;
  label: string;
  axis: Axis | "none";
  value: string;
}

export interface IntakeState {
  v: 1;
  axes: Axes;
  summary: string;
  questions: OnboardingQuestion[];
  effects: QuestionEffect[];
}

const pick = <T extends string>(allowed: readonly T[], v: unknown, fallback: T): T => {
  const s = slug(v, "") as T;
  return allowed.includes(s) ? s : fallback;
};

export function axesFromIntake(o: Partial<IntakeOut>): Axes {
  return {
    view: pick(AXIS_VALUES.view, o.view, "side"),
    genre: pick(GENRES, o.genre, "adventure"),
    secondaryGenre: o.secondaryGenre && o.secondaryGenre !== "none" ? pick(GENRES, o.secondaryGenre, "adventure") : "",
    combat: pick(AXIS_VALUES.combat, o.combat, "melee"),
    structure: pick(AXIS_VALUES.structure, o.structure, "linear"),
    progression: pick(AXIS_VALUES.progression, o.progression, "abilities"),
    narrative: pick(AXIS_VALUES.narrative, o.narrative, "light"),
    tone: clip(o.tone || "hopeful adventure", 80),
    length: pick(AXIS_VALUES.length, o.length, "short"),
    difficulty: pick(AXIS_VALUES.difficulty, o.difficulty, "standard"),
    tags: (o.tags ?? []).map((t) => slug(t)).slice(0, 10),
    references: (o.references ?? []).slice(0, 4).map((r) => ({ name: clip(r.name, 60), feel: clip(r.feel, 240) })),
  };
}

/** Clean model-written questions into the public shape plus their axis effects. */
export function questionsFromIntake(o: Partial<IntakeOut>): { questions: OnboardingQuestion[]; effects: QuestionEffect[] } {
  const questions: OnboardingQuestion[] = [];
  const effects: QuestionEffect[] = [];
  const usedQ = new Set<string>();
  for (const q of (o.questions ?? []).slice(0, 3)) {
    const qid = uniqueSlug(slug(q.id || q.text, "q"), usedQ);
    const usedO = new Set<string>();
    const options: OnboardingQuestion["options"] = [];
    for (const opt of (q.options ?? []).slice(0, 4)) {
      const oid = uniqueSlug(slug(opt.id || opt.label, "opt"), usedO);
      options.push({ id: oid, label: clip(opt.label, 40), ...(opt.hint ? { hint: clip(opt.hint, 100) } : {}) });
      const axis = (["view", "genre", "combat", "structure", "progression", "narrative", "tone", "length", "difficulty"] as const).find((a) => a === opt.axis) ?? "none";
      effects.push({ question: qid, option: oid, label: clip(opt.label, 40), axis, value: str(opt.value) });
    }
    if (options.length < 2) continue;
    let def = options.find((x) => x.id === slug(q.default, "")) ?? options[0]!;
    // The default must not contradict the axes intake itself chose for this prompt:
    // prefer the option whose effect matches them (the prompt is the best guess at intent).
    const axes = axesFromIntake(o) as unknown as Record<string, string>;
    const eff = (id: string) => effects.find((e) => e.question === qid && e.option === id);
    const contradicts = (id: string) => {
      const e = eff(id);
      return !!e && e.axis !== "none" && e.axis !== "tone" && !!e.value && slug(e.value, "") !== axes[e.axis];
    };
    if (contradicts(def.id)) def = options.find((x) => { const e = eff(x.id); return !!e && e.axis !== "none" && slug(e.value, "") === axes[e.axis]; }) ?? def;
    questions.push({ id: qid, text: clip(q.text, 140), options, default: def.id });
  }
  return { questions, effects };
}

/**
 * Apply the player's answers (question id -> option id; missing answers take
 * the default). Returns the updated axes and plain-language preferences for
 * the brief prompt.
 */
export function applyAnswers(state: IntakeState, answers: Record<string, string>): { axes: Axes; preferences: string[] } {
  const axes: Axes = { ...state.axes, tags: [...state.axes.tags], references: [...state.axes.references] };
  const preferences: string[] = [];
  for (const q of state.questions) {
    const chosen = q.options.find((o) => o.id === answers[q.id]) ?? q.options.find((o) => o.id === q.default) ?? q.options[0];
    if (!chosen) continue;
    preferences.push(`${q.text} -> ${chosen.label}${chosen.hint ? ` (${chosen.hint})` : ""}`);
    const eff = state.effects.find((e) => e.question === q.id && e.option === chosen.id);
    if (!eff || eff.axis === "none" || !eff.value) continue;
    switch (eff.axis) {
      case "view":
        axes.view = pick(AXIS_VALUES.view, eff.value, axes.view);
        break;
      case "genre":
        axes.genre = pick(GENRES, eff.value, axes.genre as (typeof GENRES)[number]);
        break;
      case "tone":
        axes.tone = clip(eff.value, 80);
        break;
      case "difficulty":
        axes.difficulty = pick(AXIS_VALUES.difficulty, eff.value, axes.difficulty);
        break;
      default: {
        const allowed = AXIS_VALUES[eff.axis] as readonly string[];
        const v = slug(eff.value, "");
        if (allowed.includes(v)) (axes as unknown as Record<string, string>)[eff.axis] = v;
      }
    }
  }
  return { axes, preferences };
}

export function isIntakeState(x: unknown): x is IntakeState {
  return !!x && typeof x === "object" && (x as IntakeState).v === 1 && !!(x as IntakeState).axes;
}

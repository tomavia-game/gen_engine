/**
 * Intake state: the design axes for a prompt and the onboarding questions.
 *
 * Axes and their option ids come from @gen/design's ONBOARDING_AXES, and
 * which questions to ask comes from its pickOnboardingQuestions guidance; the
 * intake model only says which axes the prompt already settles, its best guess
 * for the rest, and tailors the wording of the questions. Stored opaquely on
 * the job and passed back to runPipeline, where the answers are applied.
 */
import {
  GENRES, ONBOARDING_AXES, axisById, impliedBy, isGenreId, isOpenGenre, pickOnboardingQuestions, recipeFor,
  type AxisId, type GenreId, type Implies, type OnboardingAxis,
} from "@gen/design";
import type { OnboardingQuestion, View } from "@gen/spec";
import type { IntakeOut } from "./intake";
import { clip, slug, str } from "../util/text";

/** Chosen option id per onboarding axis ("tone" is the mood option; the free-text tone is `tone`). */
export type AxisChoice = Record<AxisId, string>;

export interface Axes {
  view: View;
  genre: GenreId;
  secondaryGenre: GenreId | "";
  /** Option ids of the design axes. */
  combat: string;
  structure: string;
  progression: string;
  narrative: string;
  mood: string;
  length: string;
  difficulty: "relaxed" | "standard" | "tough";
  /** Free-text tone in the prompt's own words. */
  tone: string;
  tags: string[];
  references: { name: string; feel: string }[];
  /** What the chosen options imply for the spec (weapons, aim, minutes, palettes, card tags...). */
  implies: Implies;
}

export interface IntakeState {
  v: 2;
  axes: Axes;
  /** Axis values intake read from the prompt and its best guesses; answers override guesses. */
  choice: AxisChoice;
  summary: string;
  questions: OnboardingQuestion[];
  /** Question id -> axis it sets. */
  questionAxis: Record<string, AxisId>;
}

export const AXIS_IDS = ONBOARDING_AXES.map((a) => a.id);
export const optionIds = (axis: AxisId): string[] => axisById(axis).options.map((o) => o.id);

function validOption(axis: AxisId, v: unknown): string {
  const s = slug(v, "");
  return optionIds(axis).includes(s) ? s : "";
}

/** Axis values from intake: what the prompt settles, then best guesses, then the design fallbacks. */
export function choiceFromIntake(o: Partial<IntakeOut>): { known: Partial<AxisChoice>; choice: AxisChoice } {
  const known: Partial<AxisChoice> = {};
  const choice = {} as AxisChoice;
  for (const axis of ONBOARDING_AXES) {
    const k = validOption(axis.id, (o.known as Record<string, unknown> | undefined)?.[axis.id]);
    const g = validOption(axis.id, (o.guess as Record<string, unknown> | undefined)?.[axis.id]);
    if (k) known[axis.id] = k;
    choice[axis.id] = k || g || axis.fallback;
  }
  return { known, choice };
}

/** A prompt that asks for an open world in so many words. */
export const OPEN_WORLD_WORDS = /\bopen[- ]?world\b|\bsandbox\b|\bfree[- ]?roam(ing)?\b/i;
const CITY_WORDS = /\b(city|cities|cars?|driv(e|er|ing)|getaway|gangs?|police|cops?|sheriff|heists?|crime|criminal|cartel|smuggl\w+|mob|mafia|syndicate)\b/i;
const SURVIVAL_WORDS = /\b(surviv\w+|craft\w*|mining|mine (ore|rock|stone|iron)|gather\w*|chop\w*|build (a|an|your|my) (shelter|camp|base|home|house|fort|cabin))\b/i;

/**
 * What the prompt itself settles, for when the intake model gave no answer (a timeout or an
 * error): without this every such prompt falls back to the same side-view platformer, and a
 * request for an open world silently becomes one. Only plain words are read; the model's own
 * reading is better and is used whenever it arrives.
 */
export function choiceFromPrompt(prompt: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  if (!OPEN_WORLD_WORDS.test(prompt)) return read;
  const city = CITY_WORDS.test(prompt);
  const genre = city ? "city_sandbox" : SURVIVAL_WORDS.test(prompt) ? "survival_sandbox" : "open_adventure";
  const set: Partial<AxisChoice> = {};
  for (const [axis, value] of [["structure", "open_world"], ["genre", genre], ["view", "top"]] as const) {
    if (optionIds(axis).includes(value)) set[axis] = value;
  }
  return { known: { ...read.known, ...set }, choice: { ...read.choice, ...set } };
}

/**
 * An open world only when it is asked for. The intake model may guess an open-world genre for an idea
 * that merely involves travel ("a rowing adventure across foggy islands"). Open worlds take longer to
 * make and fail verification more often than regional games, so a guess alone does not make one: the
 * prompt has to say so in plain words, or the model has to read it as settled by the prompt (`known`).
 * The open-world genre stays an option the player can pick in the question; only the default moves, to
 * the model's secondary genre, else the first regional option of its own genre question, else a story
 * adventure.
 */
export function openOnlyWhenAsked(prompt: string, o: Partial<IntakeOut>, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  const { known, choice } = read;
  const guessedOpen = isOpenGenre(choice.genre) || choice.structure === "open_world";
  const asked = OPEN_WORLD_WORDS.test(prompt) || known.structure === "open_world" || isOpenGenre(known.genre ?? "");
  if (!guessedOpen || asked) return read;
  const next = { ...choice };
  if (isOpenGenre(next.genre)) {
    const regional = (g: unknown) => (typeof g === "string" && optionIds("genre").includes(g) && !isOpenGenre(g) ? g : "");
    const fromQuestion = (o.questions ?? []).find((q) => q.axis === "genre")?.options.map((x) => regional(slug(x.option, ""))).find(Boolean);
    next.genre = regional(str(o.secondaryGenre)) || fromQuestion || regional("story_adventure") || axisById("genre").fallback;
  }
  if (next.structure === "open_world") next.structure = axisById("structure").fallback;
  return { known, choice: next };
}

function recipeView(genre: GenreId): View | undefined {
  const v = recipeFor(genre)?.view;
  return v === "side" || v === "top" ? v : undefined;
}

/** Words that clearly ask for a game without fighting. Atmosphere words (haunted, quiet, night) do not. */
export const PEACEFUL_WORDS = /\b(cosy|cozy|peaceful|relax(ing|ed)?|calm|chill|gentle|wholesome|soothing|meditative|non[- ]?violent|no (combat|fighting|violence|enemies|monsters)|without (combat|fighting|violence)|for (a|my) (child|kid|toddler|little one))\b/i;

/**
 * Engaging defaults: unless the request asks for a peaceful game, a guessed
 * (not stated) "no fighting" becomes close combat and a guessed cosy-wander
 * genre becomes a story adventure, so the default game has something to play.
 * Peaceful games stay one onboarding answer away.
 */
export function engagingDefaults(choice: AxisChoice, known: Partial<AxisChoice>, prompt: string): AxisChoice {
  if (PEACEFUL_WORDS.test(prompt)) return choice;
  const out = { ...choice };
  if (!known.combat && out.combat === "none") out.combat = "close";
  if (!known.genre && out.genre === "cozy_exploration") out.genre = "story_adventure";
  return out;
}

export function axesFromChoice(choice: AxisChoice, o: Partial<IntakeOut>): Axes {
  const implies = impliedBy(choice);
  const genre = isGenreId(choice.genre) ? choice.genre : "action_platformer";
  const second = str(o.secondaryGenre);
  const difficulty = (["relaxed", "standard", "tough"].includes(choice.difficulty) ? choice.difficulty : implies.difficulty ?? "standard") as Axes["difficulty"];
  return {
    // A genre whose recipe fixes the view decides it (design's question guidance assumes the same).
    view: recipeView(genre) ?? (choice.view === "top" ? "top" : "side"),
    genre,
    secondaryGenre: isGenreId(second) && second !== genre ? second : "",
    combat: choice.combat,
    structure: choice.structure,
    progression: choice.progression,
    narrative: choice.narrative,
    mood: choice.tone,
    length: choice.length,
    difficulty,
    tone: clip(o.toneWords || axisById("tone").options.find((x) => x.id === choice.tone)?.label || "", 80),
    tags: [...new Set([...(o.tags ?? []).map((t) => slug(t)), ...(implies.tags ?? [])])].slice(0, 14),
    references: (o.references ?? []).slice(0, 4).map((r) => ({ name: clip(r.name, 60), feel: clip(r.feel, 240) })),
    implies,
  };
}

/**
 * The two or three questions to ask: axes chosen by design's guidance from
 * what the prompt already settles, worded by the model where it wrote a usable
 * question for that axis, and by design's player-facing labels otherwise.
 * Defaults are intake's best guess for the axis.
 */
export function questionsFromIntake(o: Partial<IntakeOut>, known: Partial<AxisChoice>, choice: AxisChoice): { questions: OnboardingQuestion[]; questionAxis: Record<string, AxisId> } {
  const axes = pickOnboardingQuestions(known, 3);
  const questions: OnboardingQuestion[] = [];
  const questionAxis: Record<string, AxisId> = {};
  for (const axis of axes) {
    const q = build(axis, (o.questions ?? []).find((x) => x.axis === axis.id), choice[axis.id]);
    if (!q) continue;
    questions.push(q);
    questionAxis[q.id] = axis.id;
  }
  return { questions, questionAxis };
}

function build(axis: OnboardingAxis, written: IntakeOut["questions"][number] | undefined, guess: string): OnboardingQuestion | null {
  const valid = new Set(axis.options.map((x) => x.id));
  const mine = (written?.options ?? []).filter((x) => valid.has(slug(x.option, "")));
  const seen = new Set<string>();
  let options: OnboardingQuestion["options"] = mine
    .filter((x) => !seen.has(slug(x.option, "")) && seen.add(slug(x.option, "")))
    .map((x) => ({ id: slug(x.option, ""), label: clip(x.label, 40), ...(x.hint ? { hint: clip(x.hint, 100) } : {}) }))
    .filter((x) => x.label)
    .slice(0, 4);
  let text = clip(written?.text ?? "", 140);
  if (options.length < 2) {
    // Design's own wording: the guess plus the strongest alternatives.
    const ordered = [...axis.options].sort((a, b) => Number(b.id === guess) - Number(a.id === guess));
    options = ordered.slice(0, 4).map((x) => ({ id: x.id, label: x.label, hint: x.desc }));
    text = axis.question;
  }
  if (!text) text = axis.question;
  if (!options.some((x) => x.id === guess)) {
    const g = axis.options.find((x) => x.id === guess);
    if (g) options = [{ id: g.id, label: g.label, hint: g.desc }, ...options].slice(0, 4);
  }
  const def = options.find((x) => x.id === guess)?.id ?? options[0]!.id;
  return { id: axis.id, text, options, default: def };
}

/** Apply answers (question id -> option id; missing answers keep the default). */
export function applyAnswers(state: IntakeState, answers: Record<string, string>): { axes: Axes; preferences: string[] } {
  const choice = { ...state.choice };
  const preferences: string[] = [];
  for (const q of state.questions) {
    const opt = q.options.find((x) => x.id === answers[q.id]) ?? q.options.find((x) => x.id === q.default);
    const axis = state.questionAxis[q.id];
    if (!opt || !axis) continue;
    choice[axis] = opt.id;
    preferences.push(`${q.text} -> ${opt.label}${opt.hint ? ` (${opt.hint})` : ""}`);
  }
  const base = state.axes;
  const next = axesFromChoice(choice, { toneWords: base.tone, secondaryGenre: base.secondaryGenre, tags: base.tags, references: base.references });
  return { axes: next, preferences };
}

export function isIntakeState(x: unknown): x is IntakeState {
  return !!x && typeof x === "object" && (x as IntakeState).v === 2 && !!(x as IntakeState).axes && !!(x as IntakeState).choice;
}

/** Axes for a game without intake (tests, decompiled fixtures). */
export function defaultAxes(view: View, over: Partial<AxisChoice> = {}): Axes {
  const choice = {} as AxisChoice;
  for (const a of ONBOARDING_AXES) choice[a.id] = over[a.id] ?? a.fallback;
  choice.view = view;
  return axesFromChoice(choice, {});
}

export { GENRES };

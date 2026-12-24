/**
 * Intake state: the design axes for a prompt and the design sheet (docs/FLESHOUT.md, O1).
 *
 * Axes and their option ids come from @gen/design's ONBOARDING_AXES, and
 * which questions to ask comes from its pickOnboardingQuestions guidance; the
 * intake model only says which axes the prompt already settles, its best guess
 * for the rest, and tailors the wording of the questions. Stored opaquely on
 * the job and passed back to runPipeline, where the answers are applied.
 */
import {
  FEATURE_OPTIONS, GENRES, OPEN_LENGTH_MINUTES, ONBOARDING_AXES, axisById, defaultFeatures, designSheet, featuresFor, impliedBy, isGenreId, isOpenGenre, namedSandbox, pickOnboardingQuestions, recipeFor, sheetFamily,
  type AxisId, type GenreId, type Implies, type OnboardingAxis, type SheetId, type SheetQuestion,
} from "@gen/design";
import { CAMERA_MODES, OPEN_FEATURES, PLAN_LIMITS, type CameraMode, type OnboardingQuestion, type OpenFeature, type View } from "@gen/spec";
import type { IntakeOut } from "./intake";
import { clamp, clip, num, slug, str } from "../util/text";
import { preferenceLines } from "../prompts/preferences";
import type { PaceSnapshot } from "../providers/pace";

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
  // The design sheet (docs/FLESHOUT.md, O1). Set by applyAnswers; absent on axes built without a sheet.
  /** Open worlds: the camera the creator chose (compile writes it to spec.meta.camera). */
  camera?: CameraMode;
  /** Open worlds: the world size the creator chose (compile writes it to spec.open.size). */
  size?: "S" | "M" | "L";
  /** Open worlds: the optional systems ticked on the sheet (OPEN_FEATURES); absent means the family's defaults. Compile maps them to spec fields (authoring/flesh.ts). */
  features?: OpenFeature[];
  /** The creator's free-text note, already checked by the host. */
  notes?: string;
  /**
   * The creator confirmed they are 18 or older and the prompt has mature themes (prompts/mature.ts
   * policyFor). Set by the run; compile lets bystanders be robbed only then (authoring/flesh.ts).
   */
  mature?: boolean;
  /**
   * Axes the creator answered on the sheet or the prompt settled. Compile lets these decide
   * the result in code (difficulty, minutes, camera, size) instead of the brief's reading.
   */
  decided?: SheetId[];
  /** The prompt says the player is alone (stages/solitary.ts, #102): compile adds the checklist line. */
  solitary?: boolean;
  facts?: string;
  makes?: string;
  reads?: string;
  animals?: string[];
  /**
   * Keep permadeath: set by decompile for a game that already has it (its creator chose it).
   * New games get permadeath only from the "Short runs" structure or a roguelite genre (compile deathRule).
   */
  permadeath?: boolean;
}

/**
 * Opaque intake state stored on the job. v:3 (the design sheet) asks every question that
 * applies, of kinds one, many and text, and `questionAxis` may name the sheet-only
 * questions (camera, size, features, notes). v:2 states (three single-choice questions)
 * stored before the sheet still load and apply the same way.
 */
export interface IntakeState {
  v: 2 | 3;
  axes: Axes;
  /** Axis values intake read from the prompt and its best guesses; answers override guesses. */
  choice: AxisChoice;
  summary: string;
  questions: OnboardingQuestion[];
  /** Question id -> axis (or sheet question) it sets. */
  questionAxis: Record<string, SheetId>;
  /** v:3: axes the prompt settles. */
  known?: Partial<AxisChoice>;
  /** A kind of game the prompt asked for that the engine cannot make (stages/unsupported.ts); absent otherwise. */
  unsupported?: { asked: string; missing: string; closest: string[] };
  /** The prompt says the player is alone (stages/solitary.ts, #102); absent otherwise. */
  solitary?: true;
  /** The intake model gave no answer (timeout or error): the sheet's defaults came from the prompt's plain words. */
  fromWords?: boolean;
  /** A slow text model's pace as intake measured it (providers/pace.ts); the run starts from it. SubQ runs only. */
  pace?: PaceSnapshot;
  /**
   * A slow model's run decided an open world would not fit (stages/pace-plan.ts) and planned a regional
   * game; a reviewed plan's build keeps that decision rather than taking it again.
   */
  slowRegional?: boolean;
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
const CITY_WORDS = /\b(city|cities|cars?|getaway|gangs?|police|cops?|sheriff|heists?|crime|criminal|cartel|smuggl\w+|mob|mafia|syndicate)\b/i;
const DRIVE_WORDS = /\bdriv(e|er|ing)\b/i;
const WILDERNESS_WORDS = /\b(wildlife|safari|savannah?|national park|nature reserve|wilderness)\b/i;
const SURVIVAL_WORDS = /\b(surviv\w+|craft\w*|mining|mine (ore|rock|stone|iron)|gather\w*|chop\w*|build (a|an|your|my) (shelter|camp|base|home|house|fort|cabin))\b/i;

/**
 * What people write when they mean a survival open world without saying "open world": each line is one thing the
 * player does there. Three of them together read as one ("a survival game ... gather ... craft ... build walls").
 * "Survivor" (an arena kind) is not "survival".
 */
const SURVIVAL_DOES: readonly RegExp[] = [
  /\bsurvival\b|\bsurvive\b/i,
  /\b(gather|scavenge|forage|salvage|chop)\w*\b/i,
  /\bcraft\w*\b/i,
  /\b(build|barricade)\w*\b/i,
  /\btam(e|es|ed|ing)\b/i,
  /\b(plant|farm|grow|fish|hunt|cook)(s|ed|ing)?\b/i,
  /\b(mine|mining|dig)(s|ging)?\b/i,
];
const VEHICLE_NOUNS = /\b(cars?|trucks?|vans?|bikes?|hover-?bikes?|motorcycles?|horses?|stagecoach(es)?|coaches|wagons?|haulers?|vehicles?|boats?)\b/i;
/** The same for a city open world: a place to move through with vehicles to take, people who give work, the law after you. */
const CITY_DOES: readonly RegExp[] = [
  /\b(city|town|streets?|districts?|harbou?r|docks?)\b/i,
  /\b(jobs|missions|errands|work|contracts) (from|for)\b/i,
  /\b(police|cops?|sheriff|patrols?|posse|bounty|wanted)\b/i,
  /\bbuy (back )?(the|my|a|an) (\w+ )?(stable|warehouse|garage|house|shop|bar|saloon|safehouse|hideout|business|property)\b/i,
  /\b(gangs?|crews?|factions?|cartels?|mob|mafia|syndicate)\b/i,
];
const count = (res: readonly RegExp[], text: string) => res.filter((re) => re.test(text)).length;

/**
 * The open-world family a prompt describes in plain words without naming it, or nothing. Survival: three of the
 * things a survival player does. City: vehicles to take (a verb and a vehicle) and two more city signs. Tested on
 * the study rounds' prompts (axes.words.test.ts): every open-world prompt reads as one and no regional one does.
 */
export function openFamilyFromWords(prompt: string): "survival_sandbox" | "city_sandbox" | undefined {
  if (count(SURVIVAL_DOES, prompt) >= 3) return "survival_sandbox";
  const takesVehicles = /\b(steal|hijack|drive|driving|ride|riding|take any)\b/i.test(prompt) && VEHICLE_NOUNS.test(prompt);
  if (takesVehicles && count(CITY_DOES, prompt) >= 2) return "city_sandbox";
  return undefined;
}

/**
 * What the prompt itself settles, for when the intake model gave no answer (a timeout or an
 * error): without this every such prompt falls back to the same side-view platformer, and a
 * request for an open world silently becomes one. Only plain words are read; the model's own
 * reading is better and is used whenever it arrives. An open world is read from its name ("open world",
 * "sandbox", "free roam", a well-known sandbox) or from what the player does there (openFamilyFromWords):
 * a described open world is a guess, so it is the default and not `known`, and the sheet asks.
 */
export function choiceFromPrompt(prompt: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  const named = namedSandbox(prompt);
  const asked = OPEN_WORLD_WORDS.test(prompt) || !!named;
  const described = asked ? undefined : openFamilyFromWords(prompt);
  if (!asked && !described) return read;
  const city = CITY_WORDS.test(prompt) || (DRIVE_WORDS.test(prompt) && !WILDERNESS_WORDS.test(prompt));
  const genre = named ?? described ?? (city ? "city_sandbox" : SURVIVAL_WORDS.test(prompt) ? "survival_sandbox" : "open_adventure");
  const set: Partial<AxisChoice> = {};
  for (const [axis, value] of [["structure", "open_world"], ["genre", genre], ["view", "top"]] as const) {
    if (optionIds(axis).includes(value)) set[axis] = value;
  }
  return { known: asked ? { ...read.known, ...set } : read.known, choice: { ...read.choice, ...set } };
}

/** A view named in plain words. "Overhead" alone is not read: it is also an everyday word. */
const TOP_VIEW_WORDS = /\btop[- ]?down\b|\bfrom above\b|\btop[- ]view\b|\boverhead (view|camera)\b|\bbird'?s[- ]eye\b/i;
const SIDE_VIEW_WORDS = /\bside[- ]?scroll(ing|er|ers)?\b|\bside[- ]view\b|\bfrom the side\b|\bplatform(er|ers|ing)\b/i;

/** Kinds of game named in plain words, most specific first. */
const GENRE_WORDS: readonly [RegExp, GenreId][] = [
  [/\bprecision platform(er|ing)\b/i, "precision_platformer"],
  [/\bmetroidvania\b/i, "metroidvania_lite"],
  [/\brun[- ]and[- ]gun\b/i, "run_and_gun"],
  [/\bcollect[- ]?a[- ]?thon\b/i, "collectathon"],
  [/\bplatform(er|ers|ing)\b|\bside[- ]?scroll(ing|er|ers)?\b/i, "action_platformer"],
  [/\bdungeon[- ]?crawl(er|ing)?\b|\bdungeons?\b/i, "dungeon_crawler"],
  [/\brogue[- ]?(like|lite)\b/i, "roguelite_chambers"],
  [/\btwin[- ]?stick\b/i, "twin_stick_shooter"],
  [/\bboss[- ]rush\b|\b(just|only) (the )?boss(es| fights?| battles?)\b|\bboss (fights?|battles?),? one after another\b/i, "boss_rush"],
  [/\bstealth\b/i, "stealth_puzzle"],
];

/**
 * The view and the kind of game a prompt names in plain words, for when the intake model gave no
 * answer: without it a prompt that says "top-down" got the side-view platformer every axis falls back
 * to. A view in words is settled (`known`); with a top view and no kind of game named, the choice
 * becomes a top-down adventure, since the fallback genre's recipe would force the side view back.
 * Never used when the model answers.
 */
export function choiceFromWords(prompt: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  const known = { ...read.known };
  const choice = { ...read.choice };
  const top = TOP_VIEW_WORDS.test(prompt);
  const side = !top && SIDE_VIEW_WORDS.test(prompt);
  const view: View | undefined = top ? "top" : side ? "side" : undefined;
  const fits = (g: GenreId) => {
    const v = recipeView(g);
    return optionIds("genre").includes(g) && (!view || !v || v === view);
  };
  const named = GENRE_WORDS.find(([re, g]) => re.test(prompt) && fits(g))?.[1];
  if (view && optionIds("view").includes(view)) known.view = choice.view = view;
  if (named) known.genre = choice.genre = named;
  else if (view && !fits(choice.genre as GenreId)) choice.genre = view === "top" ? "top_down_adventure" : "action_platformer";
  return { known, choice };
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
  // "make <a well-known sandbox>" asks for that kind of open world, whatever the model made of it.
  if (namedSandbox(prompt)) return choiceFromPrompt(prompt, read);
  const { known, choice } = read;
  const guessedOpen = isOpenGenre(choice.genre) || choice.structure === "open_world";
  // The request names an existing game and the model reads it as an open world: that is asking for one.
  const byReference = guessedOpen && (o.references ?? []).some((r) => str(r?.name));
  const asked = OPEN_WORLD_WORDS.test(prompt) || known.structure === "open_world" || isOpenGenre(known.genre ?? "") || byReference;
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

export function openKindOf(prompt: string, secondary: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  if (read.choice.structure !== "open_world" || isOpenGenre(read.choice.genre)) return read;
  const words = namedSandbox(prompt) ?? openFamilyFromWords(prompt) ?? (CITY_WORDS.test(prompt) ? "city_sandbox" : SURVIVAL_WORDS.test(prompt) || secondary === "survival_sandbox" ? "survival_sandbox" : "open_adventure");
  if (!optionIds("genre").includes(words)) return read;
  return { known: read.known.genre ? { ...read.known, genre: words } : read.known, choice: { ...read.choice, genre: words, view: "top" } };
}

function recipeView(genre: GenreId): View | undefined {
  const v = recipeFor(genre)?.view;
  return v === "side" || v === "top" ? v : undefined;
}

/** Words that clearly ask for a game without fighting. Atmosphere words (haunted, quiet, night) do not. */
export const PEACEFUL_WORDS = /\b(cosy|cozy|peaceful|relax(ing|ed)?|calm|chill|gentle|wholesome|soothing|meditative|non[- ]?violent|no (combat|fighting|violence|enemies|monsters)|without (combat|fighting|violence)|for (a|my) (child|kid|toddler|little one))\b/i;

/** Plain words that set the challenge: an easy game for a beginner or a child, or a hard one. */
const EASY_WORDS = /\b(easy|beginners?|first game|relax(ing|ed)?|cosy|cozy|gentle|chill|for (a |my )?(child|children|kids?|toddler|little one|son|daughter|niece|nephew|grand(son|daughter|kids?)))\b/i;
const HARD_WORDS = /\b(hardcore|brutal(ly)?|punishing|unforgiving|challenging|difficult|(very |really |super |extremely )?hard (game|platformer|fights?|bosses|levels?|jumps?|mode|challenge))\b/i;

/**
 * Intake's reading of the challenge, backed by the prompt's plain words: when the model did not read the
 * difficulty as settled by the prompt, words like "hard", "brutal", "relaxing" or "for my kid" set the
 * sheet's default. Words for both (or neither) leave the model's guess.
 */
export function difficultyFromPrompt(prompt: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  if (read.known.difficulty) return read;
  const easy = EASY_WORDS.test(prompt);
  const hard = HARD_WORDS.test(prompt);
  if (easy === hard) return read;
  return { known: read.known, choice: { ...read.choice, difficulty: easy ? "relaxed" : "tough" } };
}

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
    references: (o.references ?? []).slice(0, 4).map((r) => ({ name: clip(r.name, 60), feel: clip(r.feel, 240, { longest: true }) })),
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

/** Injected lists for tests; by default what @gen/spec enables. */
export interface SheetOptions {
  cameras?: readonly string[];
  features?: readonly string[];
  animals?: boolean;
  /** A from-words sheet (no model answer) with open worlds on: the genre question also offers the open-world kinds. */
  offerOpen?: boolean;
}

/**
 * The design sheet (docs/FLESHOUT.md, O1): every question that applies to this game, in
 * the sheet's order. The questions intake is least sure about keep the model's tailored
 * wording (questionsFromIntake) and are shown up front with the open world's camera; the
 * rest use design's wording, with every option, under "More options". Defaults are
 * intake's reading of the prompt, so accepting them all is the game intake read.
 */
export function sheetFromIntake(o: Partial<IntakeOut>, known: Partial<AxisChoice>, choice: AxisChoice, opts: SheetOptions = {}): { questions: OnboardingQuestion[]; questionAxis: Record<string, SheetId> } {
  const tailored = questionsFromIntake(o, known, choice);
  const upFront = Object.values(tailored.questionAxis);
  const sheet = designSheet({ known, choice, secondaryGenre: str(o.secondaryGenre), upFront, cameras: opts.cameras, features: opts.features, ...(opts.offerOpen ? { offerOpen: true } : {}), ...(opts.animals ? { animals: true } : {}) });
  const questions: OnboardingQuestion[] = [];
  const questionAxis: Record<string, SheetId> = {};
  for (const s of sheet) {
    // Difficulty keeps the sheet's own wording: its options say which player the playtests stand for.
    // On a from-words sheet the genre question is the sheet's own too: it carries the other family's kinds.
    const mine = !s.advanced && s.id !== "difficulty" && !(opts.offerOpen && s.id === "genre") ? tailored.questions.find((q) => tailored.questionAxis[q.id] === s.id) : undefined;
    questions.push(toQuestion(s, mine && s.id === "genre" && isOpenGenre(s.default) && !opts.offerOpen ? openKinds(mine, s) : mine));
    questionAxis[s.id] = s.id;
  }
  return { questions, questionAxis };
}

function openKinds(mine: OnboardingQuestion, s: SheetQuestion): OnboardingQuestion | undefined {
  const options = mine.options.filter((o) => s.options.some((x) => x.id === o.id));
  return options.length > 1 && options.some((o) => o.id === s.default) ? { ...mine, options, default: s.default } : undefined;
}

function toQuestion(s: SheetQuestion, tailored: OnboardingQuestion | undefined): OnboardingQuestion {
  const base = tailored ?? { id: s.id, text: s.text, options: s.options, default: s.default };
  return {
    ...base,
    kind: s.kind,
    ...(s.max !== undefined ? { max: s.max } : {}),
    group: s.group,
    help: s.help,
    ...(s.advanced ? { advanced: true } : {}),
  };
}

function build(axis: OnboardingAxis, written: IntakeOut["questions"][number] | undefined, guess: string): OnboardingQuestion | null {
  const valid = new Set(axis.options.map((x) => x.id));
  const mine = (written?.options ?? []).filter((x) => valid.has(slug(x.option, "")));
  const seen = new Set<string>();
  let options: OnboardingQuestion["options"] = mine
    .filter((x) => !seen.has(slug(x.option, "")) && seen.add(slug(x.option, "")))
    .map((x) => ({ id: slug(x.option, ""), label: clip(x.label, 40), ...(x.hint ? { hint: clip(x.hint, 100, { longest: true }) } : {}) }))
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

/** One answered question, for the prompts (prompts/preferences.ts). */
export interface PickedAnswer {
  question: string;
  kind: "one" | "many";
  /** Labels of the chosen options with their hints; empty for a "many" question with nothing ticked. */
  picked: { label: string; hint?: string }[];
}

/**
 * Everything the creator decided on the design sheet, typed: the axes (with camera, size,
 * features and notes on them, so they travel through `run.axes` to every stage and to
 * compile), and the answers in the creator's words for the prompts.
 */
export interface DesignChoices {
  axes: Axes;
  camera?: CameraMode;
  size?: "S" | "M" | "L";
  features: OpenFeature[];
  notes: string;
  answers: PickedAnswer[];
  dropped?: string[];
}

const SIZES = ["S", "M", "L"] as const;

/**
 * An answer in the axis's own wording (ONBOARDING_AXES), for the prompts. The difficulty question on
 * the sheet speaks to the creator (DIFFICULTY_SHEET: who each level is for); the brief is told the
 * same choice in the words it has always had, so the prompts of a default game do not change.
 */
function axisAnswer(axis: AxisId, opt: { id: string; label: string; hint?: string }): PickedAnswer {
  const a = axisById(axis);
  const o = a.options.find((x) => x.id === opt.id);
  return { question: a.question, kind: "one", picked: [o ? { label: o.label, hint: o.desc } : { label: opt.label, ...(opt.hint ? { hint: opt.hint } : {}) }] };
}
const isAxis = (id: string): id is AxisId => (AXIS_IDS as string[]).includes(id);

/** The ids of a "many" answer ("a,b"), kept only when they are options, de-duplicated, at most `max`. */
export function manyIds(q: Pick<OnboardingQuestion, "options" | "max">, answer: string): string[] {
  const valid = new Set(q.options.map((o) => o.id));
  const ids = [...new Set(answer.split(",").map((s) => s.trim()).filter((s) => valid.has(s)))];
  return ids.slice(0, q.max ?? ids.length);
}

/**
 * The one pure function from (intake state, answers, notes) to the design choices. Missing
 * or invalid answers keep the question's default; `notes` (the creator's checked note, sent
 * as StartJobRequest.notes) wins over a text answer. Works on v:2 and v:3 states.
 */
export function designChoices(state: IntakeState, answers: Record<string, string>, notes?: string): DesignChoices {
  const choice = { ...state.choice };
  const picked: PickedAnswer[] = [];
  let camera: CameraMode | undefined;
  let size: DesignChoices["size"];
  let features: OpenFeature[] | undefined;
  let text = "";
  /** Open-world answers the creator gave rather than left at the question's default. */
  const given = new Set<string>();
  const sent = new Set<string>();
  const decided = new Set<SheetId>(Object.keys(state.known ?? {}).filter((k) => state.known?.[k as AxisId]) as AxisId[]);
  for (const q of state.questions) {
    const target = state.questionAxis[q.id];
    if (!target) continue;
    const kind = q.kind ?? "one";
    const ans = answers[q.id];
    if (typeof ans === "string") (sent.add(target), ans !== q.default && given.add(target));
    if (kind === "text") {
      text = typeof ans === "string" ? ans : "";
      continue;
    }
    if (kind === "many") {
      const ids = manyIds(q, typeof ans === "string" ? ans : q.default);
      if (target === "features") features = ids.filter((id): id is OpenFeature => Object.hasOwn(OPEN_FEATURES, id));
      picked.push({ question: q.text, kind, picked: ids.map((id) => q.options.find((o) => o.id === id)!).map((o) => ({ label: o.label, ...(o.hint ? { hint: o.hint } : {}) })) });
      decided.add(target);
      continue;
    }
    const opt = q.options.find((x) => x.id === ans) ?? q.options.find((x) => x.id === q.default);
    if (!opt) continue;
    if (isAxis(target)) choice[target] = opt.id;
    else if (target === "camera" && Object.hasOwn(CAMERA_MODES, opt.id)) camera = opt.id as CameraMode;
    else if (target === "size" && (SIZES as readonly string[]).includes(opt.id)) size = opt.id as DesignChoices["size"];
    else continue;
    decided.add(target);
    picked.push(target === "difficulty" ? axisAnswer("difficulty", opt) : { question: q.text, kind: "one", picked: [{ label: opt.label, ...(opt.hint ? { hint: opt.hint } : {}) }] });
  }
  // An open world's sheet has no layout question: picking a regional genre there means a regional game.
  const asksStructure = Object.values(state.questionAxis).includes("structure");
  if (!asksStructure && choice.structure === "open_world" && !isOpenGenre(choice.genre) && isOpenGenre(state.choice.genre)) {
    choice.structure = axisById("structure").fallback;
  }
  const note = clip((notes ?? text).replace(/\s+/g, " ").trim(), PLAN_LIMITS.notesChars, { longest: true });
  const base = state.axes;
  const axes = axesFromChoice(choice, { toneWords: base.tone, secondaryGenre: base.secondaryGenre, tags: base.tags, references: base.references });
  // Camera, size and systems mean something only in an open world; a creator who switched to a regional genre drops them.
  const family = sheetFamily(choice, base.secondaryGenre);
  const open = !!family;
  // The sheet's camera and systems defaults were the guessed family's: picking another family
  // (or an open world after a regional guess) leaves untouched ones to the new family's defaults.
  if (family !== sheetFamily(state.choice, base.secondaryGenre)) {
    if (!sent.has("camera")) camera = undefined;
    if (!sent.has("features")) features = undefined;
    else if (family && features && !given.has("features")) features = [...new Set([...features, ...defaultFeatures(family)])];
  }
  const dropped: string[] = [];
  if (family && features) {
    const ok = featuresFor(family, Object.keys(OPEN_FEATURES));
    const off = features.filter((f) => !ok.includes(f));
    features = features.filter((f) => ok.includes(f));
    if (off.length && sent.has("features")) dropped.push(`This kind of open world cannot have everything you ticked. Left out: ${off.map((f) => FEATURE_OPTIONS[f].label.toLowerCase()).join(", ")}.`);
    if (off.length) for (const x of picked) if (x.kind === "many") x.picked = x.picked.filter((y) => !off.some((f) => FEATURE_OPTIONS[f].label === y.label));
  }
  const unused = open ? [] : [["camera", "the camera"], ["size", "the world size"], ["features", "the extra systems"]].filter(([id]) => given.has(id!)).map(([, name]) => name);
  if (unused.length) dropped.push(`The kind of game you picked is not an open world, so it does not use ${unused.join(", ")} you chose.`);
  const out: Axes = {
    ...axes,
    ...(open && camera ? { camera } : {}),
    ...(open && size ? { size } : {}),
    ...(open && features ? { features } : {}),
    ...(note ? { notes: note } : {}),
    decided: [...decided],
  };
  return {
    axes: out,
    ...(out.camera ? { camera: out.camera } : {}),
    ...(out.size ? { size: out.size } : {}),
    features: out.features ?? [],
    notes: note,
    answers: picked,
    ...(dropped.length ? { dropped } : {}),
  };
}

/**
 * Apply answers (question id -> option id, or ids joined with commas, or text; missing
 * answers keep the default). `preferences` are the lines prompts/preferences.ts renders
 * into the brief prompts, the creator's note last.
 */
export function applyAnswers(state: IntakeState, answers: Record<string, string>, notes?: string): { axes: Axes; preferences: string[]; choices: DesignChoices } {
  const choices = designChoices(state, answers, notes);
  return { axes: choices.axes, preferences: preferenceLines(choices), choices };
}

export function isIntakeState(x: unknown): x is IntakeState {
  const v = (x as IntakeState | null)?.v;
  return !!x && typeof x === "object" && (v === 2 || v === 3) && !!(x as IntakeState).axes && !!(x as IntakeState).choice;
}

/* ------------------------------------------------- decided in code (compile) */

type Difficulty = Axes["difficulty"];
const DIFFICULTIES: readonly string[] = ["relaxed", "standard", "tough"];
const isDecided = (axes: Axes, id: SheetId) => !!axes.decided?.includes(id);

/** Play time of an open world per length answer (defined beside the sheet that states it, @gen/design). */
export { OPEN_LENGTH_MINUTES };

/** meta.difficulty: the creator's (or the prompt's) answer when there is one, else the brief's, else the axes'. */
export function decidedDifficulty(axes: Axes, written: unknown): Difficulty {
  if (isDecided(axes, "difficulty")) return axes.difficulty;
  return (DIFFICULTIES.includes(str(written)) ? written : axes.difficulty) as Difficulty;
}

/** meta.minutes: the brief's figure held inside the range of the length the creator chose. */
export function decidedMinutes(axes: Axes, written: number, open: boolean): number {
  if (!isDecided(axes, "length")) return written;
  const range = open ? OPEN_LENGTH_MINUTES[axes.length] : axisById("length").options.find((o) => o.id === axes.length)?.implies.minutes;
  if (!range) return written;
  return Math.min(range[1], Math.max(range[0], written || range[1]));
}

/** spec.meta.minutes from the brief's figure: what compile writes and the plan shows (#117). */
export function specMinutes(axes: Axes, written: unknown, open: boolean): number {
  return decidedMinutes(axes, clamp(num(written, 0) || (axes.implies?.minutes?.[1] ?? 12), 2, 60), open);
}

/** spec.meta.camera for an open world whose creator chose one; nothing otherwise (absent means overhead). */
export function decidedCamera(axes: Axes, open: boolean): { camera?: CameraMode } {
  return open && axes.camera && Object.hasOwn(CAMERA_MODES, axes.camera) ? { camera: axes.camera } : {};
}

/** The brief_open section with spec.open.size set to the creator's answer, when there is one. */
export function decidedSize<T extends Record<string, unknown>>(axes: Axes, briefOpen: T): T {
  return axes.size && (SIZES as readonly string[]).includes(axes.size) ? { ...briefOpen, size: axes.size } : briefOpen;
}

/** Axes for a game without intake (tests, decompiled fixtures). */
export function defaultAxes(view: View, over: Partial<AxisChoice> = {}): Axes {
  const choice = {} as AxisChoice;
  for (const a of ONBOARDING_AXES) choice[a.id] = over[a.id] ?? a.fallback;
  choice.view = view;
  return axesFromChoice(choice, {});
}

export { GENRES };

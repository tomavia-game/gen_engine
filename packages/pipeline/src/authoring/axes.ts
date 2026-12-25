import {
  FEATURE_OPTIONS, GENRES, OPEN_LENGTH_MINUTES, ONBOARDING_AXES, axisById, defaultFeatures, designSheet, featuresFor, impliedBy, isArtFamily, isGenreId, isOpenGenre, namedSandbox, pickOnboardingQuestions, recipeFor, sheetFamily,
  type AxisId, type GenreId, type Implies, type OnboardingAxis, type SheetId, type SheetQuestion,
} from "@gen/design";
import {
  ANY_FEEL_MODEL_IDS, CAMERA_MODES, OPEN_FEATURES, PLAN_LIMITS, TEXT_VOICES, flatFeelView, isHudKit,
  type AnyFeelModel, type ArtFamily, type CameraMode, type HudKitId, type OnboardingQuestion, type OpenFeature, type TextDensity, type TextVoice, type View,
} from "@gen/spec";
import type { IntakeOut } from "./intake";
import { clamp, clip, num, slug, str } from "../util/text";
import { preferenceLines } from "../prompts/preferences";
import type { PaceSnapshot } from "../providers/pace";

export type AxisChoice = Record<AxisId, string>;

export interface Axes {
  view: View;
  genre: GenreId;
  secondaryGenre: GenreId | "";
  combat: string;
  structure: string;
  progression: string;
  narrative: string;
  mood: string;
  length: string;
  difficulty: "relaxed" | "standard" | "tough";
  tone: string;
  tags: string[];
  references: { name: string; feel: string }[];
  implies: Implies;
  camera?: CameraMode;
  handling?: AnyFeelModel;
  size?: "S" | "M" | "L";
  features?: OpenFeature[];
  hud?: HudKitId;
  look?: ArtFamily;
  notes?: string;
  mature?: boolean;
  decided?: SheetId[];
  solitary?: boolean;
  facts?: string;
  makes?: string;
  reads?: string;
  animals?: string[];
  permadeath?: boolean;
  text?: { voice?: TextVoice; density?: Exclude<TextDensity, "full"> };
}

export interface IntakeState {
  v: 2 | 3;
  axes: Axes;
  choice: AxisChoice;
  summary: string;
  questions: OnboardingQuestion[];
  questionAxis: Record<string, SheetId>;
  known?: Partial<AxisChoice>;
  unsupported?: { asked: string; missing: string; closest: string[] };
  solitary?: true;
  fromWords?: boolean;
  pace?: PaceSnapshot;
  slowRegional?: boolean;
}

export const AXIS_IDS = ONBOARDING_AXES.map((a) => a.id);
export const optionIds = (axis: AxisId): string[] => axisById(axis).options.map((o) => o.id);

function validOption(axis: AxisId, v: unknown): string {
  const s = slug(v, "");
  return optionIds(axis).includes(s) ? s : "";
}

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

export const OPEN_WORLD_WORDS = /\bopen[- ]?world\b|\bsandbox\b|\bfree[- ]?roam(ing)?\b/i;
const CITY_WORDS = /\b(city|cities|cars?|getaway|gangs?|police|cops?|sheriff|heists?|crime|criminal|cartel|smuggl\w+|mob|mafia|syndicate)\b/i;
const DRIVE_WORDS = /\bdriv(e|er|ing)\b/i;
const WILDERNESS_WORDS = /\b(wildlife|safari|savannah?|national park|nature reserve|wilderness)\b/i;
const SURVIVAL_WORDS = /\b(surviv\w+|craft\w*|mining|mine (ore|rock|stone|iron)|gather\w*|chop\w*|build (a|an|your|my) (shelter|camp|base|home|house|fort|cabin))\b/i;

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
const CITY_DOES: readonly RegExp[] = [
  /\b(city|town|streets?|districts?|harbou?r|docks?)\b/i,
  /\b(jobs|missions|errands|work|contracts) (from|for)\b/i,
  /\b(police|cops?|sheriff|patrols?|posse|bounty|wanted)\b/i,
  /\bbuy (back )?(the|my|a|an) (\w+ )?(stable|warehouse|garage|house|shop|bar|saloon|safehouse|hideout|business|property)\b/i,
  /\b(gangs?|crews?|factions?|cartels?|mob|mafia|syndicate)\b/i,
];
const count = (res: readonly RegExp[], text: string) => res.filter((re) => re.test(text)).length;

export function openFamilyFromWords(prompt: string): "survival_sandbox" | "city_sandbox" | undefined {
  if (count(SURVIVAL_DOES, prompt) >= 3) return "survival_sandbox";
  const takesVehicles = /\b(steal|hijack|drive|driving|ride|riding|take any)\b/i.test(prompt) && VEHICLE_NOUNS.test(prompt);
  if (takesVehicles && count(CITY_DOES, prompt) >= 2) return "city_sandbox";
  return undefined;
}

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

const TOP_VIEW_WORDS = /\btop[- ]?down\b|\bfrom above\b|\btop[- ]view\b|\boverhead (view|camera)\b|\bbird'?s[- ]eye\b/i;
const SIDE_VIEW_WORDS = /\bside[- ]?scroll(ing|er|ers)?\b|\bside[- ]view\b|\bfrom the side\b|\bplatform(er|ers|ing)\b/i;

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

export function openOnlyWhenAsked(prompt: string, o: Partial<IntakeOut>, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  if (namedSandbox(prompt)) return choiceFromPrompt(prompt, read);
  const { known, choice } = read;
  const guessedOpen = isOpenGenre(choice.genre) || choice.structure === "open_world";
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

export const PEACEFUL_WORDS = /\b(cosy|cozy|peaceful|relax(ing|ed)?|calm|chill|gentle|wholesome|soothing|meditative|non[- ]?violent|no (combat|fighting|violence|enemies|monsters)|without (combat|fighting|violence)|for (a|my) (child|kid|toddler|little one))\b/i;

const EASY_WORDS = /\b(easy|beginners?|first game|relax(ing|ed)?|cosy|cozy|gentle|chill|for (a |my )?(child|children|kids?|toddler|little one|son|daughter|niece|nephew|grand(son|daughter|kids?)))\b/i;
const HARD_WORDS = /\b(hardcore|brutal(ly)?|punishing|unforgiving|challenging|difficult|(very |really |super |extremely )?hard (game|platformer|fights?|bosses|levels?|jumps?|mode|challenge))\b/i;

export function difficultyFromPrompt(prompt: string, read: { known: Partial<AxisChoice>; choice: AxisChoice }): { known: Partial<AxisChoice>; choice: AxisChoice } {
  if (read.known.difficulty) return read;
  const easy = EASY_WORDS.test(prompt);
  const hard = HARD_WORDS.test(prompt);
  if (easy === hard) return read;
  return { known: read.known, choice: { ...read.choice, difficulty: easy ? "relaxed" : "tough" } };
}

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

export interface SheetOptions {
  cameras?: readonly string[];
  features?: readonly string[];
  animals?: boolean;
  offerOpen?: boolean;
}

export function sheetFromIntake(o: Partial<IntakeOut>, known: Partial<AxisChoice>, choice: AxisChoice, opts: SheetOptions = {}): { questions: OnboardingQuestion[]; questionAxis: Record<string, SheetId> } {
  const tailored = questionsFromIntake(o, known, choice);
  const upFront = Object.values(tailored.questionAxis);
  const sheet = designSheet({ known, choice, secondaryGenre: str(o.secondaryGenre), upFront, cameras: opts.cameras, features: opts.features, ...(opts.offerOpen ? { offerOpen: true } : {}), ...(opts.animals ? { animals: true } : {}) });
  const questions: OnboardingQuestion[] = [];
  const questionAxis: Record<string, SheetId> = {};
  for (const s of sheet) {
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

export interface PickedAnswer {
  question: string;
  kind: "one" | "many";
  picked: { label: string; hint?: string }[];
}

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

function axisAnswer(axis: AxisId, opt: { id: string; label: string; hint?: string }): PickedAnswer {
  const a = axisById(axis);
  const o = a.options.find((x) => x.id === opt.id);
  return { question: a.question, kind: "one", picked: [o ? { label: o.label, hint: o.desc } : { label: opt.label, ...(opt.hint ? { hint: opt.hint } : {}) }] };
}
const isAxis = (id: string): id is AxisId => (AXIS_IDS as string[]).includes(id);

export function manyIds(q: Pick<OnboardingQuestion, "options" | "max">, answer: string): string[] {
  const valid = new Set(q.options.map((o) => o.id));
  const ids = [...new Set(answer.split(",").map((s) => s.trim()).filter((s) => valid.has(s)))];
  return ids.slice(0, q.max ?? ids.length);
}

export function designChoices(state: IntakeState, answers: Record<string, string>, notes?: string): DesignChoices {
  const choice = { ...state.choice };
  const picked: PickedAnswer[] = [];
  let camera: CameraMode | undefined;
  let handling: AnyFeelModel | undefined;
  let size: DesignChoices["size"];
  let features: OpenFeature[] | undefined;
  let hud: HudKitId | undefined;
  let look: ArtFamily | undefined;
  let voice: TextVoice | undefined;
  let words: "lean" | "bare" | undefined;
  let text = "";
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
    if (target === "voice" || target === "words") {
      if (typeof ans !== "string" || ans !== opt.id || ans === q.default) continue;
      if (target === "voice" && (TEXT_VOICES as readonly string[]).includes(opt.id)) voice = opt.id as TextVoice;
      else if (target === "words" && (opt.id === "lean" || opt.id === "bare")) words = opt.id;
      else continue;
      decided.add(target);
      picked.push({ question: q.text, kind: "one", picked: [{ label: opt.label, ...(opt.hint ? { hint: opt.hint } : {}) }] });
      continue;
    }
    if (isAxis(target)) choice[target] = opt.id;
    else if (target === "camera" && Object.hasOwn(CAMERA_MODES, opt.id)) camera = opt.id as CameraMode;
    else if (target === "size" && (SIZES as readonly string[]).includes(opt.id)) size = opt.id as DesignChoices["size"];
    else if (target === "handling") {
      const model = ANY_FEEL_MODEL_IDS.find((m) => m === opt.id);
      if (!model) continue;
      handling = model;
    } else {
      if (target === "hud" && isHudKit(opt.id)) hud = opt.id;
      if (target === "look" && isArtFamily(opt.id)) (look = opt.id), decided.add(target);
      continue;
    }
    decided.add(target);
    picked.push(target === "difficulty" ? axisAnswer("difficulty", opt) : { question: q.text, kind: "one", picked: [{ label: opt.label, ...(opt.hint ? { hint: opt.hint } : {}) }] });
  }
  const asksStructure = Object.values(state.questionAxis).includes("structure");
  if (!asksStructure && choice.structure === "open_world" && !isOpenGenre(choice.genre) && isOpenGenre(state.choice.genre)) {
    choice.structure = axisById("structure").fallback;
  }
  const note = clip((notes ?? text).replace(/\s+/g, " ").trim(), PLAN_LIMITS.notesChars, { longest: true });
  const base = state.axes;
  const axes = axesFromChoice(choice, { toneWords: base.tone, secondaryGenre: base.secondaryGenre, tags: base.tags, references: base.references });
  const family = sheetFamily(choice, base.secondaryGenre);
  const open = !!family;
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
    ...(handling && flatFeelView(handling) === (open ? null : axes.view) ? { handling } : {}),
    ...(open && size ? { size } : {}),
    ...(open && features ? { features } : {}),
    ...(hud ? { hud } : {}),
    ...(look ? { look } : {}),
    ...(note ? { notes: note } : {}),
    ...(voice || words ? { text: { ...(voice ? { voice } : {}), ...(words ? { density: words } : {}) } } : {}),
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

export function applyAnswers(state: IntakeState, answers: Record<string, string>, notes?: string): { axes: Axes; preferences: string[]; choices: DesignChoices } {
  const choices = designChoices(state, answers, notes);
  return { axes: choices.axes, preferences: preferenceLines(choices), choices };
}

export function isIntakeState(x: unknown): x is IntakeState {
  const v = (x as IntakeState | null)?.v;
  return !!x && typeof x === "object" && (v === 2 || v === 3) && !!(x as IntakeState).axes && !!(x as IntakeState).choice;
}

type Difficulty = Axes["difficulty"];
const DIFFICULTIES: readonly string[] = ["relaxed", "standard", "tough"];
const isDecided = (axes: Axes, id: SheetId) => !!axes.decided?.includes(id);

export { OPEN_LENGTH_MINUTES };

export function decidedDifficulty(axes: Axes, written: unknown): Difficulty {
  if (isDecided(axes, "difficulty")) return axes.difficulty;
  return (DIFFICULTIES.includes(str(written)) ? written : axes.difficulty) as Difficulty;
}

export function decidedMinutes(axes: Axes, written: number, open: boolean): number {
  if (!isDecided(axes, "length")) return written;
  const range = open ? OPEN_LENGTH_MINUTES[axes.length] : axisById("length").options.find((o) => o.id === axes.length)?.implies.minutes;
  if (!range) return written;
  return Math.min(range[1], Math.max(range[0], written || range[1]));
}

export function specMinutes(axes: Axes, written: unknown, open: boolean): number {
  return decidedMinutes(axes, clamp(num(written, 0) || (axes.implies?.minutes?.[1] ?? 12), 2, 60), open);
}

export function decidedCamera(axes: Axes, open: boolean): { camera?: CameraMode } {
  return open && axes.camera && Object.hasOwn(CAMERA_MODES, axes.camera) ? { camera: axes.camera } : {};
}

export function decidedSize<T extends Record<string, unknown>>(axes: Axes, briefOpen: T): T {
  return axes.size && (SIZES as readonly string[]).includes(axes.size) ? { ...briefOpen, size: axes.size } : briefOpen;
}

export function defaultAxes(view: View, over: Partial<AxisChoice> = {}): Axes {
  const choice = {} as AxisChoice;
  for (const a of ONBOARDING_AXES) choice[a.id] = over[a.id] ?? a.fallback;
  choice.view = view;
  return axesFromChoice(choice, {});
}

export { GENRES };

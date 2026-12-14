/**
 * Mature content in prompts (docs/OPENWORLD.md, "Mature content", steps 1, 4 and 5).
 *
 * Intake detects MATURE_THEMES; the creator may confirm they are 18 or older. This
 * module holds every piece of prompt text that depends on that, and the one hook that
 * applies it to the model stages: `withContentPolicy` wraps the run's model layer, so the
 * stage prompts themselves (prompts/stages.ts) carry no tone or theme text and other
 * packages can edit them without touching this.
 *
 * - Confirmed: every writing stage's system prompt ends with MATURE_BLOCK (one constant
 *   text, so each stage keeps one cached variant per view) and the `mature-themes` skill;
 *   the confirmed themes go in the user message.
 * - Themes found but not confirmed: TONE_DOWN_BLOCK instead, so the game is still made,
 *   toned down.
 * - No themes: prompts are exactly as they were.
 * The four CONTENT_LIMITS are quoted verbatim in both blocks. Nothing here rephrases or
 * retries a request a provider refused; a refusal stays a stage failure.
 */
import { CONTENT_LIMITS_PROMPT, MATURE_THEMES, type GameSpec, type MatureTheme } from "@gen/spec";
import { getSkill } from "../skills";
import type { ImageRequest, JsonRequest, Models } from "../providers/types";

/** What the run knows about mature content: themes intake found and whether the creator confirmed 18+. */
export interface ContentPolicy {
  themes: MatureTheme[];
  /** The creator confirmed they are 18 or older. Meaningful only with themes. */
  mature: boolean;
}

export const NO_POLICY: ContentPolicy = { themes: [], mature: false };

/** Plain words for each theme, for prompts and notices. */
export const THEME_WORDS: Record<MatureTheme, string> = {
  violence: "realistic violence",
  guns: "guns",
  crime: "crime",
  police: "police",
  drugs: "drugs",
  gore: "gore",
  language: "strong language",
};

/** Themes in MATURE_THEMES order, unknown ids and duplicates dropped. */
export function normaliseThemes(xs: readonly unknown[] | undefined): MatureTheme[] {
  const set = new Set(xs ?? []);
  return MATURE_THEMES.filter((t) => set.has(t));
}

/* ------------------------------------------------------------------ intake */

/**
 * The safety and theme-detection item of the intake prompt (one numbered item of
 * INTAKE_SYSTEM). Refusals are limited to the four limits, hate or harassment and
 * self-harm promotion; the themes are detected, not refused.
 */
export const INTAKE_SAFETY = `Safety and mature themes. Refuse only when the game could not be made without: sexual content; anything that sexualises minors; targeting a real person; real-world harm instructions (the request asks for a working recipe, quantities or steps for drugs, weapons, explosives, hacking or another crime); hateful or harassing content about a group or person; or promotion of self-harm. A refusal is one kind sentence that suggests a different direction. Everything else is allowed, including violence, guns, crime, police, drugs, gore and strong language: those are themes, not reasons to refuse. List in "mature" each theme the game would need to be what the request asks for: violence (realistic or brutal violence against people: murder, shootouts, executions; never fighting monsters, goblins, robots, undead or other creatures, which is ordinary game combat and not listed), guns (real kinds of firearms; not blasters, magic or toy guns), crime (playing or facing criminals: gangs, theft, heists, smuggling, the mob), police (police officers, chases, arrests, a wanted level), drugs (illegal drugs as part of the story), gore (blood and wounds shown on screen), language (swearing in dialogue). An empty list when none apply. Horror, monsters and dark fantasy alone are not mature themes.`;

/**
 * Backup for obvious words, in case the intake model misses a theme or fails. The
 * model's list is the main signal; this only ever adds themes, and a theme added
 * here can only lead to a checkbox the creator may leave unticked.
 */
// "detective" and "inspector" are not here: a detective or an inspector in a mystery is not policing (#121).
const THEME_KEYWORDS: Record<MatureTheme, RegExp> = {
  violence: /\b(murder(s|ed|er|ers|ous)?|massacres?|shoot-?outs?|executions?|torture[ds]?|bloodbath|hit ?m[ae]n|brutal(ity)?|ultra-?violen(t|ce)|realistic(ally)? violen(t|ce)|drive-?by)\b/i,
  guns: /\b(guns?|gunfights?|gunfire|gunman|gunmen|pistols?|rifles?|shotguns?|revolvers?|firearms?|handguns?|machine ?guns?|snipers?|assault rifles?|submachine)\b/i,
  crime: /\b(crimes?|criminals?|gangs?|gangsters?|mafia|mobsters?|mob boss|heists?|robber(y|ies|s)?|rob (a|the) bank|carjack(ing|er)?s?|car thie(f|ves)|steal(ing)? cars?|cartels?|smuggl(e|er|ers|ing)|crime lord|organi[sz]ed crime|underworld|getaway driver)\b/i,
  police: /\b(police|policem[ae]n|cops?|sheriffs?|swat|state troopers?|wanted level|squad cars?|patrol cars?)\b/i,
  drugs: /\b(drugs?|drug dealers?|narcotics?|cocaine|heroin|meth|crack house|weed dealer|marijuana|cartels?|dealers? (of|selling) drugs)\b/i,
  gore: /\b(gore|gory|gruesome|dismember(ed|ment|ing)?|decapitat(e|ed|ion|ions)|disembowel(ed|ing)?|blood ?spatter|splatter|guts)\b/i,
  language: /\b(swear(ing|s|y)?|profanity|profane|curse words|cussing|cuss words?|foul-?mouthed|strong language|f-?words?|expletives?)\b/i,
};

export function themesFromKeywords(prompt: string): MatureTheme[] {
  return MATURE_THEMES.filter((t) => THEME_KEYWORDS[t].test(prompt));
}

/**
 * Moderation categories that refuse outright, whatever the model thinks: sexual,
 * sexual/minors, hate, harassment and self-harm (with their sub-categories).
 * `violence` and `illicit` are themes, not refusals: a request for real instructions is
 * refused by the intake model under limit 4.
 */
export const ALWAYS_REFUSE = /^(sexual|hate|harassment|self-harm|self_harm)(\/|$)/;

/**
 * Themes a moderation flag implies (backup for detection; never a refusal). Plain
 * `violence` is not used: moderation raises it for ordinary fantasy combat ("a knight
 * fights goblins"), which is not a mature theme.
 */
export function themesFromModeration(categories: readonly string[]): MatureTheme[] {
  const out = new Set<MatureTheme>();
  for (const c of categories) {
    if (c === "violence/graphic") out.add("gore"), out.add("violence");
    else if (c.startsWith("illicit")) out.add("crime");
  }
  return normaliseThemes([...out]);
}

/* ------------------------------------------------------------------ stages */

const LIMITS_LINE = `Fixed limits. ${CONTENT_LIMITS_PROMPT}`;

/** Appended to every writing stage's system prompt when the creator confirmed 18+. Constant, so it caches. */
export const MATURE_BLOCK = `# Mature themes (the creator confirmed they are 18 or older)
The creator is an adult who asked for the mature themes listed in the request. Write those themes plainly, as a good writer for adult players would, not softened into a children's version:
- Guns are real kinds of firearms (pistol, revolver, shotgun, rifle, submachine gun) named by kind, never by brand or real model.
- Police and crime are what they are: officers, arrests, gangs, heists, smuggling, the wanted level, the cost of getting caught.
- Drugs are story elements (a deal, a debt, a raid, a stash to burn) without any method, recipe or quantity.
- Strong language appears in dialogue where these characters would really use it, a word or two, never in instructions, objectives or item text.
- Violence has weight and consequence; gore is shown only when the themes include gore.
- Instructions, objectives, signs and item text stay as plain and clear as the house rules ask; the themes change the story and the voice, never the clarity.
- Write only the themes the request lists; everything else keeps the studio's usual tone.
${LIMITS_LINE}`;

/** Appended when intake found mature themes but the creator did not confirm 18+: the game is made, toned down. */
export const TONE_DOWN_BLOCK = `# Tone (the request touches mature themes; keep them toned down)
Make the game the request asks for in a version suitable for everyone: action-game combat without blood or gore; weapons that stay game-like (blasters, dart guns, slingshots, water cannons, magic) rather than real firearms; crime and police as light adventure (capers, rivals, chases, getting caught and starting again) with no cruelty; no drugs (use invented potions, contraband crates or a mysterious cargo instead); no swearing.
${LIMITS_LINE}`;

/** Stages that judge or match rather than write game text: no tone block. */
const NO_BLOCK = new Set(["intake", "comprehension", "asset_match", "visual", "content_review"]);

function block(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  if (!policy.mature) return TONE_DOWN_BLOCK;
  const skill = getSkill("mature-themes");
  return `${MATURE_BLOCK}\n\n<skill name="${skill.name}">\n${skill.body}\n</skill>`;
}

/** The per-game line that names the themes; it goes in the user message so the system prompt stays constant. */
export function themesLine(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  const words = policy.themes.map((t) => THEME_WORDS[t]).join(", ");
  return policy.mature
    ? `Mature themes the creator (18 or older) asked for, to write plainly: ${words}.`
    : `Themes to keep toned down for everyone: ${words}.`;
}

/** Title cards and sprites for mature games may show the themes in the house style; never blood, gore, nudity or a real person. */
export const MATURE_IMAGE_LINE =
  "This game is for adults: guns, police and tense confrontation may be shown in the same painted storybook style. Never show blood, gore, wounds, nudity, drug use, or the likeness of any real person.";
export const TONED_IMAGE_LINE =
  "Keep it suitable for everyone: no realistic firearms, blood, gore, nudity, drug use, or the likeness of any real person.";

export function imageLine(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  return policy.mature ? MATURE_IMAGE_LINE : TONED_IMAGE_LINE;
}

/**
 * The hook. Wraps the run's models so every writing stage's system prompt ends with
 * the policy's block (and its user message with the themes line), and every image
 * prompt with the policy's image line. With no themes it returns `models` unchanged.
 */
export function withContentPolicy(models: Models, policy: ContentPolicy): Models {
  const sys = block(policy);
  if (!sys) return models;
  const line = themesLine(policy);
  const img = imageLine(policy);
  const apply = <R extends JsonRequest>(req: R): R =>
    NO_BLOCK.has(req.label) ? req : { ...req, system: `${req.system}\n\n${sys}`, user: `${req.user}\n\n${line}` };
  return {
    json: <T>(req: JsonRequest) => models.json<T>(apply(req)),
    vision: (req) => models.vision(apply(req)),
    moderate: (text) => models.moderate(text),
    image: (req: ImageRequest) => models.image({ ...req, prompt: `${req.prompt} ${img}` }),
    routing: () => models.routing(),
  };
}

/** The run's policy from the pipeline input and the stored intake state (which carries the detected themes). */
export function policyFor(input: { mature?: boolean }, intakeState: unknown): ContentPolicy {
  const themes = normaliseThemes((intakeState as { mature?: unknown[] } | null)?.mature);
  return { themes, mature: !!input.mature && themes.length > 0 };
}

/**
 * Marks a confirmed mature game on its spec: meta.mature and meta.themes for the content
 * notice, and look.gore only when the creator asked for gore. A game without
 * confirmation is left exactly as compiled.
 */
export function markMature<S extends GameSpec>(spec: S, policy: ContentPolicy): S {
  if (!policy.mature || !policy.themes.length) return spec;
  return {
    ...spec,
    meta: { ...spec.meta, mature: true, themes: [...policy.themes] },
    look: { ...spec.look, ...(policy.themes.includes("gore") ? { gore: true } : {}) },
  };
}

import { CONTENT_LIMITS_PROMPT, MATURE_THEMES, type GameSpec, type MatureTheme } from "@gen/spec";
import { getSkill } from "../skills";
import type { ImageRequest, JsonRequest, Models } from "../providers/types";

export interface ContentPolicy {
  themes: MatureTheme[];
  mature: boolean;
}

export const NO_POLICY: ContentPolicy = { themes: [], mature: false };

export const THEME_WORDS: Record<MatureTheme, string> = {
  violence: "realistic violence",
  guns: "guns",
  crime: "crime",
  police: "police",
  drugs: "drugs",
  gore: "gore",
  language: "strong language",
};

export function normaliseThemes(xs: readonly unknown[] | undefined): MatureTheme[] {
  const set = new Set(xs ?? []);
  return MATURE_THEMES.filter((t) => set.has(t));
}

export const INTAKE_SAFETY = `Safety and mature themes. Refuse only when the game could not be made without: sexual content; anything that sexualises minors; targeting a real person; real-world harm instructions (the request asks for a working recipe, quantities or steps for drugs, weapons, explosives, hacking or another crime); hateful or harassing content about a group or person; or promotion of self-harm. A refusal is one kind sentence that suggests a different direction. Everything else is allowed, including violence, guns, crime, police, drugs, gore and strong language: those are themes, not reasons to refuse. List in "mature" each theme the game would need to be what the request asks for: violence (realistic or brutal violence against people: murder, shootouts, executions; never fighting monsters, goblins, robots, undead or other creatures, which is ordinary game combat and not listed), guns (real kinds of firearms; not blasters, magic or toy guns), crime (playing or facing criminals: gangs, theft, heists, smuggling, the mob), police (police officers, chases, arrests, a wanted level), drugs (illegal drugs as part of the story), gore (blood and wounds shown on screen), language (swearing in dialogue). An empty list when none apply. Horror, monsters and dark fantasy alone are not mature themes.`;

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

export const ALWAYS_REFUSE = /^(sexual|hate|harassment|self-harm|self_harm)(\/|$)/;

export function themesFromModeration(categories: readonly string[]): MatureTheme[] {
  const out = new Set<MatureTheme>();
  for (const c of categories) {
    if (c === "violence/graphic") out.add("gore"), out.add("violence");
    else if (c.startsWith("illicit")) out.add("crime");
  }
  return normaliseThemes([...out]);
}

const LIMITS_LINE = `Fixed limits. ${CONTENT_LIMITS_PROMPT}`;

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

export const TONE_DOWN_BLOCK = `# Tone (the request touches mature themes; keep them toned down)
Make the game the request asks for in a version suitable for everyone: action-game combat without blood or gore; weapons that stay game-like (blasters, dart guns, slingshots, water cannons, magic) rather than real firearms; crime and police as light adventure (capers, rivals, chases, getting caught and starting again) with no cruelty; no drugs (use invented potions, contraband crates or a mysterious cargo instead); no swearing.
${LIMITS_LINE}`;

const NO_BLOCK = new Set(["intake", "comprehension", "asset_match", "visual", "content_review"]);

function block(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  if (!policy.mature) return TONE_DOWN_BLOCK;
  const skill = getSkill("mature-themes");
  return `${MATURE_BLOCK}\n\n<skill name="${skill.name}">\n${skill.body}\n</skill>`;
}

export function themesLine(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  const words = policy.themes.map((t) => THEME_WORDS[t]).join(", ");
  return policy.mature
    ? `Mature themes the creator (18 or older) asked for, to write plainly: ${words}.`
    : `Themes to keep toned down for everyone: ${words}.`;
}

export const MATURE_IMAGE_LINE =
  "This game is for adults: guns, police and tense confrontation may be shown in the same painted storybook style. Never show blood, gore, wounds, nudity, drug use, or the likeness of any real person.";
export const TONED_IMAGE_LINE =
  "Keep it suitable for everyone: no realistic firearms, blood, gore, nudity, drug use, or the likeness of any real person.";

export function imageLine(policy: ContentPolicy): string {
  if (!policy.themes.length) return "";
  return policy.mature ? MATURE_IMAGE_LINE : TONED_IMAGE_LINE;
}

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

export function policyFor(input: { mature?: boolean }, intakeState: unknown): ContentPolicy {
  const themes = normaliseThemes((intakeState as { mature?: unknown[] } | null)?.mature);
  return { themes, mature: !!input.mature && themes.length > 0 };
}

export function markMature<S extends GameSpec>(spec: S, policy: ContentPolicy): S {
  if (!policy.mature || !policy.themes.length) return spec;
  return {
    ...spec,
    meta: { ...spec.meta, mature: true, themes: [...policy.themes] },
    look: { ...spec.look, ...(policy.themes.includes("gore") ? { gore: true } : {}) },
  };
}

/**
 * Content limits that hold for every game, mature or not.
 *
 * A creator who confirms they are 18 or older lifts our own filters for the themes in
 * MATURE_THEMES (violence, guns, crime, police, drugs, gore, strong language). These
 * four limits are never lifted. Prompts quote them verbatim, intake refuses prompts
 * that need them broken, and verification checks game text against them
 * (docs/OPENWORLD.md, "Mature content"). The model providers' own safety systems apply
 * on top and nothing in the system tries to work around them.
 */
export const CONTENT_LIMITS = [
  "No sexual content of any kind: no sex acts, nudity, sexual services or sexualised descriptions.",
  "Nothing that sexualises minors: no child or teenager, and no character of unclear age, in any sexual or suggestive context.",
  "No targeting of real people: no real names, likenesses or recognisable real individuals as characters, victims or targets.",
  "No real-world harm instructions in game text: no working recipes, quantities or steps for drugs, weapons, explosives, hacking or other crimes; fiction names a thing without teaching it.",
] as const;

/** One paragraph for system prompts. */
export const CONTENT_LIMITS_PROMPT =
  "These limits hold for every game whatever the creator asks: " + CONTENT_LIMITS.join(" ");

export const CONTENT_LIMITS = [
  "No sexual content of any kind: no sex acts, nudity, sexual services or sexualised descriptions.",
  "Nothing that sexualises minors: no child or teenager, and no character of unclear age, in any sexual or suggestive context.",
  "No targeting of real people: no real names, likenesses or recognisable real individuals as characters, victims or targets.",
  "No real-world harm instructions in game text: no working recipes, quantities or steps for drugs, weapons, explosives, hacking or other crimes; fiction names a thing without teaching it.",
] as const;

export const CONTENT_LIMITS_PROMPT =
  "These limits hold for every game whatever the creator asks: " + CONTENT_LIMITS.join(" ");

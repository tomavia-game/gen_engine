export type NamedSandbox = "city_sandbox" | "survival_sandbox" | "open_adventure";

const NAMED: readonly (readonly [RegExp, NamedSandbox])[] = [
  [/\b(gta|grand theft auto|saints row|watch ?dogs|sleeping dogs|red dead( redemption)?|cyberpunk 2077|just cause|mafia (ii|iii|2|3)|yakuza)\b/i, "city_sandbox"],
  [/\b(minecraft|terraria|valheim|subnautica|don'?t starve|7 days to die|dayz|ark:? survival( evolved)?|the long dark|no man'?s sky|lego worlds)\b/i, "survival_sandbox"],
  [/\b(skyrim|elder scrolls|breath of the wild|tears of the kingdom|elden ring|the witcher( 3)?|assassin'?s creed|far cry|fallout|horizon zero dawn|ghost of tsushima)\b/i, "open_adventure"],
];

export function namedSandbox(prompt: string): NamedSandbox | undefined {
  return NAMED.find(([re]) => re.test(prompt))?.[1];
}

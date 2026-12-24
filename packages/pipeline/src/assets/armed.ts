import type { Asset } from "@gen/spec";

const WEAPONS = /\b(?:bows?(?![- ]ties?\b)|longbows?|crossbows?|quivers?|(?:great|broad|long)?swords?|katanas?|cutlass(?:es)?|machetes?|guns?|pistols?|revolvers?|rifles?|shotguns?|muskets?|spears?|halberds?|daggers?|sabres?|sabers?|rapiers?|tridents?|harpoons?|blades?|armou?r(?:ed)?|chain ?mail|breastplates?)\b/;
const CALLINGS = /\b(?:guards?|bodyguards?|sentry|sentries|knights?|soldiers?|warriors?|fighters?|rangers?|archers?|hunters?|huntress|samurai|ronin|ninjas?|pirates?|mercenar(?:y|ies)|sheriffs?|gunslingers?|bandits?|outlaws?|assassins?|marksm[ae]n|swords(?:man|woman|men)|veterans?|weapons?|armed|armou?rers?|duell?ists?|gladiators?|vikings?|raiders?|militia|divers?)\b/;

const AGES = [/\b(?:old|elder|elderly|aged|grandpa|grandma|grandmother|grandfather|(?:grey|gray|white)[- ](?:hair(?:ed)?|bun|beard|braid))\b/, /\b(?:boy|girl|child|kid|teen(?:age|ager)?)\b/];

const shown = new WeakMap<Asset, boolean>();
export function carriesWeapon(a: Asset): boolean {
  const hit = shown.get(a);
  if (hit !== undefined) return hit;
  const armed = WEAPONS.test(`${a.name} ${a.tags.join(" ")} ${a.desc}`.toLowerCase());
  shown.set(a, armed);
  return armed;
}

export function mustBeUnarmed(need: { key: string; kind: string; text: string; peace?: boolean }): boolean {
  if (need.kind !== "character" || !(need.key.startsWith("npc:") || (need.key === "player" && need.peace))) return false;
  const look = need.text.toLowerCase();
  return !WEAPONS.test(look) && !CALLINGS.test(look);
}

export function unarmed<C extends { asset: Asset }>(need: { key: string; kind: string; text: string; peace?: boolean }, cands: C[]): C[] {
  if (!mustBeUnarmed(need)) return cands;
  const kept = cands.filter((c) => !carriesWeapon(c.asset));
  if (!kept.length || !cands[0] || kept[0] === cands[0]) return kept.length ? kept : cands;
  const age = AGES.find((re) => re.test(need.text.toLowerCase()));
  const same = (c: C) => (age ? +age.test(`${c.asset.tags.join(" ")} ${c.asset.roles.join(" ")} ${c.asset.desc}`.toLowerCase()) : 0);
  return [...kept].sort((a, b) => same(b) - same(a));
}

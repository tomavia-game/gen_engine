import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";

export type Culture = "egyptian" | "east_asian";

const GAME_WORDS: Record<Culture, { sure: RegExp; hint: RegExp }> = {
  egyptian: {
    sure: /\b(egypt\w*|pharaohs?|hieroglyph\w*|anubis|tutankh\w*)\b/g,
    hint: /\b(pyramids?|sphinx\w*|scarabs?|papyrus|mumm(?:y|ies)|obelisks?|nile|sarcophag\w+|ankhs?)\b/g,
  },
  east_asian: {
    sure: /\b(feudal japan|japan(?:ese)?|samurai|shogun\w*|daimyo|ronin|wuxia|imperial china|ancient china|joseon)\b/g,
    hint: /\b(katanas?|kimonos?|torii|ninjas?|geishas?|dojos?|pagodas?|haori|sensei|china|chinese|korean?|tatami|shuriken)\b/g,
  },
};

const EVERYDAY: Partial<Record<Culture, RegExp>> = {
  east_asian: /\b(ramen|udon|soba|onigiri|mochi|miso|dango|takoyaki|izakaya|onsen|bento|yukata|kimonos?|matcha|tatami|futons?|paper lanterns?|rice (?:balls?|crackers?))\b/g,
};
const EVERYDAY_WORDS = 3;

const FIGHTING_ART = /\b(samurai|shogun\w*|ronin|ninjas?|katanas?|shuriken|armou?r\w*|swords?|spears?|bandits?|castles?|shrines?|torii)\b/;

const LATER = /\b(modern|present[- ]day|neon|cyber\w*|sci-?fi|science fiction|futur\w*|space|museums?|skyscrapers?|police|robots?|androids?)\b/;

export const CULTURE_NAME: Record<Culture, string> = { egyptian: "ancient Egypt", east_asian: "Japan and East Asia" };

const ownWords = (spec: GameSpec) => [spec.meta.title, spec.meta.tagline, spec.meta.synopsis, spec.player.look.tags, ...spec.regions.map((r) => r.name)];

export function cultureOf(spec: GameSpec): Culture | undefined {
  return cultureIn(ownWords(spec)) ?? everydayCulture(spec);
}

export const everyday = (spec: GameSpec): boolean => !cultureIn(ownWords(spec)) && !!everydayCulture(spec);

function everydayCulture(spec: GameSpec): Culture | undefined {
  const own = ownWords(spec).join(" ").toLowerCase();
  const all = [own, spec.meta.tone, ...spec.npcs.map((n) => n.look.tags), ...spec.items.map((i) => `${i.name} ${i.look.tags}`), ...spec.regions.flatMap((r) => r.landmarks.map((l) => `${l.name} ${l.tags}`))].join(" ").toLowerCase();
  if (LATER.test(`${own} ${spec.meta.tone}`.toLowerCase())) return undefined;
  return (Object.keys(EVERYDAY) as Culture[]).find((c) => own.match(EVERYDAY[c]!) && new Set(all.match(EVERYDAY[c]!) ?? []).size >= EVERYDAY_WORDS);
}

export function cultureIn(texts: (string | undefined)[]): Culture | undefined {
  const words = texts.join(" ").toLowerCase();
  if (LATER.test(words)) return undefined;
  const score = (c: Culture) => 2 * new Set(words.match(GAME_WORDS[c].sure) ?? []).size + new Set(words.match(GAME_WORDS[c].hint) ?? []).size;
  const egyptian = score("egyptian"), eastAsian = score("east_asian");
  if (Math.max(egyptian, eastAsian) < 2 || egyptian === eastAsian) return undefined;
  return egyptian > eastAsian ? "egyptian" : "east_asian";
}

const ROLE_ORIGIN: Record<string, string> = {
  egyptian: "egyptian", east_asian: "east_asian", frontier: "frontier", western: "frontier", medieval: "european", haunted: "european",
  tropical: "tropical", wasteland: "wasteland", scifi: "scifi", modern: "modern", period: "modern",
};

const ART_WORDS: [string, RegExp][] = [
  ["egyptian", /\b(egypt\w*|pharaohs?|mumm(?:y|ies)|scarabs?|sarcophag\w+|khopesh|anubis|ankhs?|sphinx|obelisks?|hieroglyph\w*)\b/],
  ["east_asian", /\b(japan\w*|samurai|ninjas?|katanas?|shuriken|pagodas?|torii|kimonos?|bonsai|curved roof|paper lantern|rice ball|bamboo|prayer beads|temple priestess|bunny monk)\b/],
  ["frontier", /\b(cowboys?|cowgirls?|sheriff|saloons?|gunslingers?|stagecoach|rodeo|wild west|western|cactus|cacti|saguaro|agave|ox skull)\b/],
  ["european", /\b(half-timbered|timber[- ]framed?|heraldic|jesters?|vikings?|paladins?|maypole|chapels?|church|manor|halberds?|gargoyles?|angels?|jack-o'?-?lanterns?|carved (?:glowing )?pumpkins?|pumpkin lantern)\b/],
];

const TOWN = new Set(["downtown", "suburbs", "space_station", "lab", "factory", "harbor", "city"]);
const TODAY = new Set(["downtown", "suburbs", "space_station", "lab"]);

function setOrigin(a: Asset): string[] {
  if ((a.kind === "prop" || a.kind === "backdrop") && a.biomes.length === 1 && a.biomes[0] === "temple") return ["east_asian"];
  if (a.kind !== "texture" && a.biomes.some((b) => TODAY.has(b)) && a.biomes.every((b) => TOWN.has(b))) return ["modern"];
  return [];
}

export function originsOf(a: Asset): string[] {
  const said = a.roles.map((r) => ROLE_ORIGIN[r]).filter((o): o is string => !!o);
  if (a.kind !== "enemy" && a.roles.includes("snow") && a.roles.includes("humanoid")) said.push("northern");
  if (said.length) return [...new Set(said)];
  const words = `${a.name} ${a.tags.join(" ")} ${a.desc}`.toLowerCase();
  const read = ART_WORDS.filter(([, re]) => re.test(words)).map(([o]) => o);
  return read.length ? read : setOrigin(a);
}

export type Standing = "own" | "neutral" | "foreign";

export function standing(a: Asset, need: { culture?: Culture; daily?: boolean; text: string }): Standing {
  if (!need.culture) return "neutral";
  const origins = originsOf(a);
  if (origins.includes(need.culture)) return need.daily && FIGHTING_ART.test(a.name.toLowerCase()) && !FIGHTING_ART.test(need.text.toLowerCase()) ? "foreign" : "own";
  if (!origins.length || (need.daily && origins.every((o) => o === "modern"))) return "neutral";
  const look = need.text.toLowerCase();
  return ART_WORDS.some(([o, re]) => origins.includes(o) && re.test(look)) ? "neutral" : "foreign";
}

export function askedFor(a: Asset, need: { culture?: Culture; daily?: boolean; text: string }): boolean {
  if (standing(a, need) !== "own") return false;
  const re = ART_WORDS.find(([o]) => o === need.culture)![1];
  const shown = `${a.name} ${a.tags.join(" ")} ${a.desc}`.toLowerCase();
  return (need.text.toLowerCase().match(new RegExp(re, "g")) ?? []).some((w) => shown.includes(w));
}

export function withoutForeign(pool: Asset[], need: { culture?: Culture; daily?: boolean; text: string }): Asset[] {
  if (!need.culture) return pool;
  const kept = pool.filter((a) => standing(a, need) !== "foreign");
  return kept.length ? kept : pool;
}

export function ofSetting(manifest: AssetManifest, need: { culture?: Culture; daily?: boolean; text: string }): AssetManifest {
  if (need.culture) return manifest;
  const look = need.text.toLowerCase();
  const closed: string[] = (Object.keys(GAME_WORDS) as Culture[]).filter((c) => !look.match(GAME_WORDS[c].sure));
  return { ...manifest, assets: manifest.assets.filter((a) => !a.roles.some((r) => closed.includes(r))) };
}

const JUDGED = /^(player|npc|enemy|boss|item|weapon|object|landmark|prop|backdrop):?/;

export function thinArtNote(spec: GameSpec, resolved: ResolvedAssets, manifest: AssetManifest): string | undefined {
  const culture = cultureOf(spec);
  if (!culture || !manifest.assets.length) return undefined;
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const drawn = Object.entries(resolved.slots).filter(([k, s]) => JUDGED.test(k) && byId.has(s.asset)).map(([, s]) => byId.get(s.asset)!);
  const own = drawn.filter((a) => originsOf(a).includes(culture)).length;
  if (!drawn.length || own * 2 >= drawn.length) return undefined;
  return `The art library has few pictures of ${CULTURE_NAME[culture]}, so some people and places use plain stand-ins.`;
}

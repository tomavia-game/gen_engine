import type { Asset, AssetManifest, GameSpec, ResolvedAssets } from "@gen/spec";

export type Culture = "egyptian" | "east_asian" | "african_savanna";

const ANIMALS = "lion(?:s|ess|esses)?|elephants?|giraffes?|rhino(?:s|ceros\\w*)?|zebras?|hippo(?:s|potam\\w+)?|antelopes?|gazelles?|wildebeests?|meerkats?";
const ANIMAL = new RegExp(`\\b(${ANIMALS})\\b`);

const GAME_WORDS: Record<Culture, { sure: RegExp; hint: RegExp }> = {
  egyptian: {
    sure: /\b(egypt\w*|pharaohs?|hieroglyph\w*|anubis|tutankh\w*)\b/g,
    hint: /\b(pyramids?|sphinx\w*|scarabs?|papyrus|mumm(?:y|ies)|obelisks?|nile|sarcophag\w+|ankhs?)\b/g,
  },
  east_asian: {
    sure: /\b(feudal japan|japan(?:ese)?|samurai|shogun\w*|daimyo|ronin|wuxia|imperial china|ancient china|joseon)\b/g,
    hint: /\b(katanas?|kimonos?|torii|ninjas?|geishas?|dojos?|pagodas?|haori|sensei|china|chinese|korean?|tatami|shuriken)\b/g,
  },
  african_savanna: {
    sure: /\b(savannahs?|savannas?|serengeti|maasai mara|kalahari|okavango)\b/g,
    hint: /\b(safaris?|acacias?|baobabs?|water(?:ing)?[- ]?holes?|african?)\b/g,
  },
};

const EVERYDAY: Partial<Record<Culture, RegExp>> = {
  east_asian: /\b(ramen|udon|soba|onigiri|mochi|miso|dango|takoyaki|izakaya|onsen|bento|yukata|kimonos?|matcha|tatami|futons?|paper lanterns?|rice (?:balls?|crackers?))\b/g,
};
const EVERYDAY_WORDS = 3;

const FIGHTING_ART = /\b(samurai|shogun\w*|ronin|ninjas?|katanas?|shuriken|armou?r\w*|swords?|spears?|bandits?|castles?|shrines?|torii)\b/;

const LATER = /\b(modern|present[- ]day|neon|cyber\w*|sci-?fi|science fiction|futur\w*|space|museums?|skyscrapers?|police|robots?|androids?)\b/;
const NOT_WILD = /\b(neon|cyber\w*|sci-?fi|science fiction|futuristic|outer space|androids?|museums?|zoos?|circus\w*|aquariums?)\b/;

export const CULTURE_NAME: Record<Culture, string> = { egyptian: "ancient Egypt", east_asian: "Japan and East Asia", african_savanna: "the African savanna" };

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
  const score = (c: Culture): number => {
    if ((c === "african_savanna" ? NOT_WILD : LATER).test(words)) return 0;
    const n = 2 * new Set(words.match(GAME_WORDS[c].sure) ?? []).size + new Set(words.match(GAME_WORDS[c].hint) ?? []).size;
    return c === "african_savanna" && n && ANIMAL.test(words) ? n + 1 : n;
  };
  const [best, next] = (Object.keys(GAME_WORDS) as Culture[]).map((c) => [c, score(c)] as const).sort((a, b) => b[1] - a[1]);
  return best![1] < 2 || best![1] === next![1] ? undefined : best![0];
}

export const inTheWild = (need: { culture?: Culture }): boolean => need.culture === "african_savanna";

const ROLE_ORIGIN: Record<string, string> = {
  egyptian: "egyptian", east_asian: "east_asian", african_savanna: "african_savanna", frontier: "frontier", western: "frontier", medieval: "european", haunted: "european",
  tropical: "tropical", wasteland: "wasteland", scifi: "scifi", modern: "modern", period: "modern",
};

const ART_WORDS: [string, RegExp][] = [
  ["egyptian", /\b(egypt\w*|pharaohs?|mumm(?:y|ies)|scarabs?|sarcophag\w+|khopesh|anubis|ankhs?|sphinx|obelisks?|hieroglyph\w*)\b/],
  ["east_asian", /\b(japan\w*|samurai|ninjas?|katanas?|shuriken|pagodas?|torii|kimonos?|bonsai|curved roof|paper lantern|rice ball|bamboo|prayer beads|temple priestess|bunny monk)\b/],
  ["frontier", /\b(cowboys?|cowgirls?|sheriff|saloons?|gunslingers?|stagecoach|rodeo|wild west|western|cactus|cacti|saguaro|agave|ox skull)\b/],
  ["european", /\b(half-timbered|timber[- ]framed?|heraldic|jesters?|vikings?|paladins?|maypole|chapels?|church|manor|halberds?|gargoyles?|angels?|jack-o'?-?lanterns?|carved (?:glowing )?pumpkins?|pumpkin lantern)\b/],
];

const SAVANNA_ART = new RegExp(`\\b(savannas?|acacias?|baobabs?|termites?|safaris?|${ANIMALS})\\b`);
const GARDEN = /\b(blossoms?|cherry|roses?|tulips?|sunflowers?|lavender|lil(?:y|ies)|daffodils?|bluebells?|daisy|daisies|hydrangeas?|hedges?|topiary|picket|trellis|garden|birch|pines?|firs?|spruces?|oaks?|elms?|maples?|willows?|apple|orchard|cottages?|castles?|windmills?|maypole|haystacks?|scarecrows?|mushrooms?|toadstools?|ferns?|bluebell|berry|berries|fairy|gnomes?|ivy|snow\w*|frost\w*|ic[ey]|cypress|holly|clover|dandelions?|beehives?|drystone|celtic|runes?|runestones?)\b/;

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
  if (!need.culture || (inTheWild(need) && a.kind === "vehicle")) return "neutral";
  const origins = originsOf(a);
  if (inTheWild(need)) {
    if (origins.includes("african_savanna") || a.roles.includes("savanna")) return "own";
    if (origins.every((o) => o === "modern")) {
      const garden = a.kind === "prop" || a.kind === "backdrop" ? `${a.name} ${a.tags.join(" ")}`.toLowerCase().match(new RegExp(GARDEN, "g")) : null;
      return garden && !garden.some((w) => need.text.toLowerCase().includes(w)) ? "foreign" : "neutral";
    }
  }
  if (origins.includes(need.culture)) return need.daily && FIGHTING_ART.test(a.name.toLowerCase()) && !FIGHTING_ART.test(need.text.toLowerCase()) ? "foreign" : "own";
  if (!origins.length || (need.daily && origins.every((o) => o === "modern"))) return "neutral";
  const look = need.text.toLowerCase();
  return ART_WORDS.some(([o, re]) => origins.includes(o) && re.test(look)) ? "neutral" : "foreign";
}

export function askedFor(a: Asset, need: { culture?: Culture; daily?: boolean; text: string }): boolean {
  if (standing(a, need) !== "own") return false;
  const re = ART_WORDS.find(([o]) => o === need.culture)?.[1] ?? SAVANNA_ART;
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
  const beasts = ANIMAL.test(look) || /\b(leopards?|baboons?)\b/.test(look);
  const closed: string[] = (Object.keys(GAME_WORDS) as Culture[]).filter((c) => !look.match(GAME_WORDS[c].sure));
  return { ...manifest, assets: manifest.assets.filter((a) => !a.roles.some((r) => closed.includes(r)) || (beasts && a.roles.includes("african_savanna") && (a.kind === "creature" || a.kind === "enemy"))) };
}

const JUDGED = /^(player|npc|enemy|boss|item|weapon|object|landmark|prop|backdrop):?/;

const IN_A_BODY = /\b(blood ?(?:cells?|streams?)|antibod(?:y|ies)|germs?|bacteri(?:a|um)|immune system|inside (?:a|the|your|his|her) (?:human )?body|human heart)\b/g;
const PLACE_SHOWN: Record<string, string> = { alien: "an alien forest", volcano: "a volcano", cave: "a cave", crystal_cave: "a crystal cave", jungle: "a jungle", underwater: "the sea floor", swamp: "a swamp" };

function bodyNote(spec: GameSpec): string | undefined {
  const words = ownWords(spec).join(" ").toLowerCase();
  if (new Set(words.match(IN_A_BODY) ?? []).size < 2) return undefined;
  const shown = [...new Set(spec.regions.map((r) => PLACE_SHOWN[r.biome]).filter((p): p is string => !!p))];
  return shown.length ? `The art library has no pictures of the inside of a body, so its places are drawn as ${shown.join(" and ")}.` : undefined;
}

export function thinArtNote(spec: GameSpec, resolved: ResolvedAssets, manifest: AssetManifest): string | undefined {
  const body = manifest.assets.length ? bodyNote(spec) : undefined;
  if (body) return body;
  const culture = cultureOf(spec);
  if (!culture || !manifest.assets.length) return undefined;
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const drawn = Object.entries(resolved.slots).filter(([k, s]) => JUDGED.test(k) && byId.has(s.asset)).map(([, s]) => byId.get(s.asset)!);
  const own = drawn.filter((a) => originsOf(a).includes(culture)).length;
  if (!drawn.length || own * 2 >= drawn.length) return undefined;
  return `The art library has few pictures of ${CULTURE_NAME[culture]}, so some people and places use plain stand-ins.`;
}

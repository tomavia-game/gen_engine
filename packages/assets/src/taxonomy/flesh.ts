/**
 * Art for the fleshing-out round (docs/FLESHOUT.md, work package A2): icons for the item
 * kinds food, seed, armor and note plus open-world collectibles, crops as upright plant
 * blocks, and animals (`spec.creatures`) as single side-view cards.
 *
 * Rows are "name: prompt description" plus comma-separated extra roles. The roles of an
 * item row start with its item kind, which is what `ItemNeed.prefer` asks for; the roles
 * of an animal name the creature kinds it suits (prey, herd, pet, steed, fish).
 */
import type { Row } from "./openworld";

/* ------------------------------------------------------------------- items */

export const FOOD_A: Row[] = [
  ["raw meat: a thick raw red steak of meat with a white bone", "food,meat,raw"],
  ["roast leg: a roasted leg of meat on the bone, golden brown", "food,meat,cooked,roast"],
  ["raw fish: a whole raw silver fish", "food,fish,raw"],
  ["grilled fish: a whole grilled fish with dark char stripes", "food,fish,cooked"],
  ["rye loaf: a round crusty brown loaf of bread with a scored top", "food,bread,baked"],
  ["wheat bundle: a bundle of golden wheat stalks tied with string", "food,grain,wheat,crop"],
  ["milk pail: a wooden pail full of fresh white milk", "food,milk,drink,dairy"],
  ["eggs: three brown eggs in a small straw nest", "food,eggs,egg"],
  ["red berries: a handful of shiny red berries with leaves", "food,fruit,berries"],
  ["vegetables: a bundle of carrots, a leek and a purple turnip", "food,vegetables,carrot,crop"],
  ["potatoes: two brown potatoes", "food,vegetables,potato,crop"],
  ["stew: a wooden bowl of hot meat and vegetable stew with steam", "food,stew,cooked,soup"],
  ["canned food: a tin can of food with a plain paper label, no lettering", "food,canned,tin,modern"],
  ["wrapped sandwich: a sandwich half wrapped in white paper", "food,sandwich,street food,modern"],
  ["soda cup: a paper cup of soda with a lid and a straw", "food,drink,soda,modern"],
  ["water bottle: a clear plastic bottle of water with a blue cap", "food,drink,water,modern"],
];

export const FOOD_B: Row[] = [
  ["hot dog: a hot dog in a bun with a line of mustard", "food,street food,modern"],
  ["noodle box: a paper takeaway box of noodles with chopsticks", "food,noodles,street food,modern"],
  ["coffee cup: a paper coffee cup with a sleeve and a lid", "food,drink,coffee,modern"],
  ["berry pie: a round golden pie with purple berry filling", "food,pie,baked"],
  ["corn cob: a yellow corn cob in its green husk", "food,corn,vegetables,crop"],
  ["star fruit: a glowing pale blue alien fruit shaped like a star", "food,fruit,alien,glowing,scifi"],
  ["jerky: a few strips of dried brown meat jerky", "food,meat,dried"],
  ["mushroom skewer: roasted brown mushrooms on a wooden skewer", "food,mushroom,cooked"],
  ["fried egg: a fried egg in a small black iron pan", "food,egg,cooked"],
  ["cabbage: a round green head of cabbage", "food,vegetables,cabbage,crop"],
  ["roast chicken: a whole golden roast chicken", "food,meat,cooked,chicken"],
  ["orange: a bright orange fruit with a green leaf", "food,fruit,orange"],
];

export const SEEDS: Row[] = [
  ["wheat seed pouch: a small cloth pouch spilling golden grain seeds", "seed,wheat,grain,pouch"],
  ["carrot seed packet: a small paper seed packet with a painted carrot on it, no lettering", "seed,carrot,packet"],
  ["pumpkin seeds: a little pile of pale flat pumpkin seeds", "seed,pumpkin"],
  ["corn seed sack: a tiny burlap sack of yellow corn kernels", "seed,corn,sack"],
  ["seed potato: a brown potato with small green sprouts", "seed,potato,sprout"],
  ["flower seed packet: a small paper seed packet with a painted pink flower on it, no lettering", "seed,flower,packet"],
  ["seed jar: a small glass jar of mixed seeds with a cork", "seed,jar,mixed"],
  ["magic seed: a single large seed glowing soft green", "seed,magic,glowing,fantasy"],
];

export const ARMOUR: Row[] = [
  ["padded vest: a quilted cream cloth padded vest", "armor,vest,padded,cloth,tier1"],
  ["ballistic vest: a dark navy bulletproof vest with pockets and straps, no lettering", "armor,vest,ballistic,kevlar,modern,tier3"],
  ["leather armour: a brown leather chest armour with buckles", "armor,leather,tier2"],
  ["breastplate: a polished steel breastplate with rivets", "armor,metal,steel,plate,tier4"],
  ["iron helmet: a round iron helmet with a nose guard", "armor,helmet,iron,tier2"],
  ["motorbike helmet: a black full-face motorbike helmet with a dark visor, no logos", "armor,helmet,modern,tier2"],
  ["chainmail shirt: a grey chainmail shirt", "armor,chainmail,metal,tier3"],
  ["power plate: a sleek white and blue armoured chest plate with a glowing core", "armor,scifi,glowing,tier5"],
];

export const NOTES: Row[] = [
  ["wax letter: a folded letter in an envelope with a red wax seal", "note,letter,envelope"],
  ["torn page: a torn yellowed paper page with faint scribbled lines", "note,page,paper,torn"],
  ["journal: a small leather-bound journal with a strap", "note,journal,diary,book"],
  ["photograph: an old faded photograph of a little house, with a white border", "note,photograph,photo,picture"],
  ["cassette tape: a small black cassette tape", "note,tape,cassette,recording,modern"],
  ["data chip: a small green data chip with gold contacts", "note,data,chip,scifi,tech"],
  ["map scrap: a torn scrap of an old map with a red cross", "note,map,treasure,clue"],
  ["folded note: a folded paper note", "note,paper,folded,message"],
];

export const COLLECTIBLES_OW: Row[] = [
  ["hidden package: a small brown paper parcel tied with string", "collectible,package,parcel,city"],
  ["vinyl record: a black vinyl record with a plain red centre", "collectible,record,music,modern"],
  ["bronze coin: a worn old bronze coin", "collectible,coin,old,relic"],
  ["lucky dice: a pair of red dice", "collectible,dice,lucky"],
  ["stone idol: a small carved grey stone idol", "collectible,idol,relic,ancient"],
  ["alien relic: a small glowing violet alien triangle relic", "collectible,relic,alien,glowing,scifi"],
  ["brass bird: a small brass bird figurine", "collectible,figurine,bird,brass"],
  ["bottle cap: a shiny red bottle cap", "collectible,cap,modern"],
];

/* ------------------------------------------------------------------- crops */

/** Grown crops: upright plant blocks with roles block, crop, plant and the crop's word. */
export const CROPS: Row[] = [
  ["carrot crop: a row of leafy carrot tops with orange carrot shoulders peeking out of the soil", "crop,carrot,vegetables"],
  ["potato crop: a bushy green potato plant with small white flowers", "crop,potato,vegetables"],
  ["corn crop: a few tall green corn stalks with yellow cobs", "crop,corn,tall"],
  ["pumpkin crop: a big orange pumpkin on a leafy green vine", "crop,pumpkin,vegetables"],
  ["cabbage crop: two round green cabbages with broad leaves", "crop,cabbage,vegetables"],
  ["tomato crop: a tomato plant tied to a stick with red tomatoes", "crop,tomato,vegetables,fruit"],
  ["berry crop: a small leafy bush heavy with purple berries", "crop,berries,fruit"],
  ["seedlings: a few small green seedlings sprouting from a mound of dark soil", "crop,sprout,seedling,young"],
  ["glow crop: a strange alien crop of curling teal stalks with glowing pods", "crop,alien,glowing,scifi"],
];

/* ----------------------------------------------------------------- animals */

export interface AnimalDef {
  name: string;
  subject: string;
  /** Creature kinds it suits, most fitting first. */
  kinds: ("prey" | "herd" | "pet" | "steed" | "fish")[];
  /** Extra roles and tag words (mammal, bird, fish, fantasy, alien...). */
  roles: string[];
  biomes: string[];
  /** Height in tiles when drawn at scale 1. */
  tiles: number;
}

const WOODS = ["forest", "meadow", "autumn_woods", "farm", "village"];
const FARM = ["farm", "meadow", "village"];
const TOWN = ["city", "downtown", "suburbs", "harbor", "village", "farm"];
const WATER = ["forest", "meadow", "swamp", "beach", "farm", "snow", "mountain", "autumn_woods", "harbor"];

const a = (name: string, subject: string, kinds: AnimalDef["kinds"], roles: string, biomes: string[], tiles: number): AnimalDef => ({
  name, subject, kinds, roles: roles.split(",").map((r) => r.trim()).filter(Boolean), biomes, tiles,
});

/** Six animals per sheet, in sheet order. */
export const ANIMAL_SHEETS: { id: string; what: string; animals: AnimalDef[] }[] = [
  {
    id: "flesh_animals_wild", what: "wild animals",
    animals: [
      a("red deer", "a red deer stag with antlers", ["prey"], "mammal,deer,antlers", [...WOODS, "mountain"], 1.6),
      a("wild boar", "a bristly dark brown wild boar with small tusks", ["prey"], "mammal,boar,pig,tusks", ["forest", "autumn_woods", "jungle", "swamp"], 0.9),
      a("brown rabbit", "a brown rabbit with long ears", ["prey", "pet"], "mammal,rabbit,hare,small", ["meadow", "forest", "farm", "autumn_woods"], 0.5),
      a("red fox", "a red fox with a white-tipped bushy tail", ["pet", "prey"], "mammal,fox,canine", ["forest", "meadow", "autumn_woods", "snow", "farm"], 0.7),
      a("wolf pup", "a young grey wolf pup", ["pet", "prey"], "mammal,wolf,canine,young", ["forest", "snow", "mountain"], 0.7),
      a("mountain goat", "a shaggy white mountain goat with curved horns", ["herd", "prey"], "mammal,goat,horns", ["mountain", "snow"], 1.0),
    ],
  },
  {
    id: "flesh_animals_farm", what: "farm animals",
    animals: [
      a("sheep", "a fluffy white woolly sheep", ["herd"], "mammal,sheep,wool,farm", FARM, 0.9),
      a("dairy cow", "a black and white dairy cow", ["herd"], "mammal,cow,cattle,milk,farm", FARM, 1.4),
      a("hen", "a brown hen chicken", ["herd"], "bird,chicken,hen,eggs,farm,small", [...FARM, "suburbs"], 0.5),
      a("pig", "a pink farm pig with a curly tail", ["herd"], "mammal,pig,farm", FARM, 0.8),
      a("white goat", "a white farm goat with short horns and a little beard", ["herd"], "mammal,goat,milk,farm", [...FARM, "mountain"], 0.9),
      a("duck", "a white farm duck with an orange beak", ["herd", "prey"], "bird,duck,eggs,farm,small", [...FARM, "swamp", "beach"], 0.5),
    ],
  },
  {
    id: "flesh_animals_companions", what: "companion and riding animals",
    animals: [
      a("dog", "a friendly brown and white dog", ["pet"], "mammal,dog,canine,companion", TOWN, 0.8),
      a("tabby cat", "an orange tabby cat", ["pet"], "mammal,cat,feline,companion,small", TOWN, 0.6),
      a("brown horse", "a brown horse with a dark mane and a bare back", ["steed"], "mammal,horse,riding", ["meadow", "farm", "village", "desert", "forest", "city"], 1.9),
      a("pony", "a small shaggy brown pony with a bare back", ["steed"], "mammal,pony,horse,riding", ["meadow", "farm", "mountain", "forest", "snow"], 1.4),
      a("donkey", "a grey donkey with long ears and a bare back", ["steed", "herd"], "mammal,donkey,riding", ["desert", "farm", "village", "mountain"], 1.3),
      a("camel", "a tan one-humped camel with a bare back", ["steed", "herd"], "mammal,camel,riding,desert", ["desert", "beach"], 2.0),
    ],
  },
  {
    id: "flesh_animals_water_air", what: "fish and birds",
    animals: [
      a("trout", "a speckled silver and pink river trout swimming", ["fish"], "fish,trout,river", WATER, 0.5),
      a("salmon", "a big silver salmon swimming", ["fish"], "fish,salmon,river", WATER, 0.6),
      a("catfish", "a brown catfish with long whiskers swimming", ["fish"], "fish,catfish,swamp", ["swamp", "jungle", "farm", "sewer"], 0.5),
      a("reef fish", "a bright yellow and blue tropical reef fish swimming", ["fish"], "fish,tropical,reef,sea", ["beach", "underwater", "jungle"], 0.5),
      a("pigeon", "a grey city pigeon standing", ["prey"], "bird,pigeon,city,small", ["city", "downtown", "suburbs", "harbor"], 0.4),
      a("pheasant", "a pheasant with a long tail and a red face standing", ["prey"], "bird,pheasant,game", ["meadow", "farm", "forest", "autumn_woods"], 0.6),
    ],
  },
  {
    id: "flesh_animals_far", what: "wild animals of cold, high and coastal lands",
    animals: [
      a("elk", "a big brown elk with wide flat antlers", ["prey"], "mammal,elk,moose,antlers", ["snow", "forest", "mountain"], 1.9),
      a("reindeer", "a reindeer with pale fur and branching antlers", ["herd", "steed", "prey"], "mammal,reindeer,antlers,cold", ["snow", "mountain"], 1.5),
      a("wild turkey", "a wild turkey with a fanned brown tail", ["prey"], "bird,turkey,game", ["forest", "farm", "autumn_woods", "meadow"], 0.7),
      a("seagull", "a white and grey seagull standing", ["prey"], "bird,seagull,gull,coast", ["beach", "harbor"], 0.5),
      a("crab", "a red shore crab", ["prey"], "crab,shellfish,coast,small", ["beach", "underwater", "harbor"], 0.4),
      a("llama", "a fluffy cream llama", ["herd", "steed"], "mammal,llama,wool,riding", ["mountain", "desert", "farm"], 1.5),
    ],
  },
  {
    id: "flesh_animals_fantasy", what: "fantasy and alien animals",
    animals: [
      a("moon stag", "a pale silver-white stag with softly glowing blue antlers", ["prey", "steed"], "fantasy,deer,antlers,glowing,magic", ["forest", "haunted", "sky_islands", "crystal_cave", "meadow"], 1.6),
      a("alien grazer", "a gentle six-legged purple alien grazing beast with a long neck", ["herd", "prey"], "alien,scifi,grazer", ["alien", "space_station"], 1.5),
      a("puff hopper", "a round fluffy teal alien creature with big ears and short hopping legs", ["pet", "prey"], "alien,scifi,cute,small", ["alien", "space_station", "candyland"], 0.6),
      a("riding lizard", "a large green riding lizard with a frilled neck and a bare back", ["steed"], "fantasy,lizard,reptile,riding", ["jungle", "desert", "swamp", "alien"], 1.6),
      a("crystal beetle", "a big slow beetle with a shell of pale blue crystals", ["herd", "prey"], "fantasy,beetle,crystal,insect", ["crystal_cave", "cave", "mountain"], 0.8),
      a("glow jelly", "a softly glowing pink jellyfish", ["fish"], "fish,jellyfish,glowing,sea,alien", ["underwater", "beach", "alien"], 0.6),
    ],
  },
  {
    id: "flesh_animals_warm", what: "animals of jungles, swamps and towns",
    animals: [
      a("raccoon", "a grey raccoon with a striped tail and a dark eye mask", ["prey", "pet"], "mammal,raccoon,city", ["suburbs", "city", "downtown", "forest"], 0.6),
      a("rat", "a brown rat with a long pink tail", ["prey"], "mammal,rat,rodent,city,sewer,small", ["sewer", "city", "downtown", "harbor", "dungeon"], 0.3),
      a("frog", "a big green frog sitting", ["prey"], "frog,amphibian,swamp,small", ["swamp", "jungle", "meadow"], 0.4),
      a("turtle", "a green turtle with a brown shell walking", ["prey", "herd"], "turtle,reptile,shell", ["beach", "swamp", "jungle", "underwater"], 0.5),
      a("parrot", "a red, yellow and blue parrot perched upright", ["pet", "prey"], "bird,parrot,tropical", ["jungle", "beach", "harbor"], 0.5),
      a("monkey", "a small brown monkey with a long curled tail walking on all fours", ["pet", "prey"], "mammal,monkey,tropical", ["jungle", "temple", "ruins"], 0.7),
    ],
  },
  {
    id: "flesh_animals_cold", what: "animals of snow, desert and night",
    animals: [
      a("penguin", "a black and white penguin standing", ["prey", "pet"], "bird,penguin,cold", ["snow", "beach"], 0.6),
      a("snow hare", "a white snow hare with long ears", ["prey"], "mammal,hare,rabbit,cold,small", ["snow", "mountain"], 0.5),
      a("bear cub", "a round brown bear cub walking on all fours", ["pet", "prey"], "mammal,bear,young", ["forest", "mountain", "snow", "autumn_woods"], 0.8),
      a("owl", "a brown barn owl perched upright", ["pet", "prey"], "bird,owl,night", ["forest", "haunted", "autumn_woods", "farm"], 0.5),
      a("hedgehog", "a small brown hedgehog", ["pet", "prey"], "mammal,hedgehog,small", ["meadow", "forest", "suburbs", "farm"], 0.35),
      a("desert lizard", "a sandy orange desert lizard", ["prey"], "lizard,reptile,desert,small", ["desert", "ruins", "temple", "volcano"], 0.35),
    ],
  },
  {
    id: "flesh_animals_myth", what: "fantasy and science fiction animals",
    animals: [
      a("winged horse", "a white winged horse with feathered wings folded and a bare back", ["steed"], "fantasy,horse,wings,flying,riding,magic", ["sky_islands", "meadow", "castle", "mountain"], 1.9),
      a("fire salamander", "a black and orange salamander with softly glowing ember spots", ["prey", "pet"], "fantasy,salamander,fire,glowing", ["volcano", "cave", "desert"], 0.5),
      a("moss tortoise", "a giant slow tortoise with green moss and tiny ferns growing on its shell", ["herd", "steed"], "fantasy,tortoise,moss", ["forest", "swamp", "jungle", "ruins"], 1.3),
      a("robot dog", "a friendly little robot dog of white panels with a glowing blue eye", ["pet"], "scifi,robot,dog,machine,glowing", ["space_station", "lab", "factory", "downtown", "alien"], 0.7),
      a("hover ray", "a manta ray shaped alien creature floating, teal with glowing spots", ["steed", "prey", "fish"], "alien,scifi,ray,flying,glowing", ["alien", "underwater", "sky_islands"], 1.2),
      a("giant snail", "a giant friendly snail with a spiral orange shell", ["steed", "herd"], "fantasy,snail,slow", ["swamp", "candyland", "forest", "jungle"], 1.2),
    ],
  },
];

/**
 * Item icons by ITEM_KINDS entry, plus held weapons, projectiles and effects.
 * Each entry: "name: prompt description".
 */
import type { ItemKind } from "@gen/spec";

export const ITEMS: Record<ItemKind, string[]> = {
  key: [
    "iron key: an old iron key with a round bow", "gold key: an ornate golden key with a red gem", "silver key: a slim silver key with a crescent bow",
    "skeleton key: a long bone-white skeleton key", "crystal key: a key carved from blue crystal", "boss key: a big heavy dark iron key with a skull bow",
    "wooden key: a carved wooden key tied with string", "ice key: a frosty key made of ice", "flame key: a red key with a flame-shaped bow",
    "leaf key: a green key shaped like a leaf", "star key: a key with a golden star bow", "keycard red: a red plastic keycard with a chip",
    "keycard blue: a blue plastic keycard with a chip", "keycard green: a green plastic keycard with a chip", "candy key: a key made of striped candy",
    "shell key: a key made of pearl and shell", "rune key: a stone key with a glowing rune", "moon key: a pale silver key with a moon bow",
    "gear key: a brass key with a gear bow", "heart key: a pink key with a heart bow", "key ring: a ring with three small keys",
  ],
  consumable: [
    "red potion: a round glass bottle of red potion with a cork", "blue potion: a round glass bottle of blue mana potion", "green potion: a tall bottle of green potion",
    "purple elixir: a fancy bottle of glowing purple elixir", "yellow tonic: a small vial of yellow speed tonic", "antidote: a small bottle of pale antidote with a leaf label",
    "round bomb: a black round bomb with a lit fuse", "smoke bomb: a grey smoke bomb pouch", "fire scroll: a rolled scroll with a flame seal",
    "ice scroll: a rolled scroll with a snowflake seal", "lightning scroll: a rolled scroll with a lightning seal", "teleport feather: a glowing blue feather",
    "magic dust: a small pouch of sparkling dust", "throwing knives: three small throwing knives", "rope coil: a coil of rope",
    "torch stick: an unlit wooden torch", "shield charm: a small charm with a shield emblem", "invisibility cloak scrap: a shimmering cloth scrap",
    "battery cell: a glowing battery cell", "repair kit: a small metal repair kit box", "energy drink: a can of fizzy energy drink",
    "star candy: a sparkling star-shaped candy", "mushroom tonic: a vial with a little mushroom", "revive charm: a golden feather charm",
  ],
  heal: [
    "red heart: a plump red heart", "half heart: a red half heart", "golden heart: a shining golden heart",
    "apple: a shiny red apple", "green apple: a green apple", "bread loaf: a crusty bread loaf",
    "cheese wedge: a wedge of yellow cheese", "roast meat: a roasted meat drumstick", "fish skewer: a grilled fish on a stick",
    "soup bowl: a steaming bowl of soup", "berries: a handful of blueberries", "carrot: a carrot with leaves",
    "honey jar: a jar of honey", "cake slice: a slice of strawberry cake", "rice ball: a rice ball with seaweed",
    "mushroom: a red mushroom", "health pack: a white medical kit with a red cross", "bandage roll: a roll of bandage",
    "milk bottle: a glass bottle of milk", "pear: a ripe pear", "cookie: a chocolate chip cookie",
    "watermelon slice: a slice of watermelon", "pie: a whole cherry pie", "tea cup: a steaming cup of tea",
    "ice cream: an ice cream cone", "peach: a fuzzy peach", "sandwich: a sandwich",
  ],
  // Open-world item kinds: empty until A1 adds them (docs/OPENWORLD-ASSETS.md). Empty lists
  // add no jobs, so existing job ids and library files are unchanged.
  tool: [],
  block: [],
  material: [],
  ammo: [],
  vehicle: [],
  blueprint: [],
  // docs/FLESHOUT.md item kinds: no library icons yet (the art pass adds them).
  food: [],
  seed: [],
  armor: [],
  note: [],
  currency: [
    "gold coin: a shiny gold coin with a star", "silver coin: a silver coin", "copper coin: a copper coin with a hole",
    "coin stack: a stack of gold coins", "coin pouch: a leather pouch of coins", "red gem: a cut red ruby",
    "blue gem: a cut blue sapphire", "green gem: a cut green emerald", "purple gem: a cut purple amethyst",
    "diamond: a sparkling white diamond", "soul orb: a glowing pale blue soul wisp", "pearl: a white pearl",
    "seashell coin: a shell used as money", "gear token: a brass gear token", "credit chip: a glowing blue credit chip",
    "gold bar: a gold bar", "crystal shard: a pink crystal shard", "candy coin: a chocolate coin in gold foil",
    "ticket: a paper ticket stub with a star", "acorn coin: an acorn painted gold", "treasure pile: a small pile of treasure",
  ],
  quest: [
    "sealed letter: a letter with a red wax seal", "old map: a rolled treasure map", "ancient tablet: a small stone tablet with carvings",
    "golden idol: a small golden idol", "crystal orb: a glowing crystal orb", "royal crown: a small royal crown",
    "lost ring: a gold ring with a blue stone", "locket: a heart-shaped locket", "music box: a small wooden music box",
    "magic tome: a thick spellbook with a clasp", "feather quill: a feather quill in an ink pot", "teddy bear: a worn teddy bear",
    "flower bouquet: a bouquet of flowers", "dragon egg: a speckled dragon egg", "star fragment: a glowing fallen star fragment",
    "ancient gear: a large ancient brass gear", "power core: a glowing power core", "photo frame: an old framed picture of a house",
    "seed pouch: a pouch of magic seeds", "moon stone: a pale glowing moon stone", "sun medallion: a golden sun medallion",
    "relic sword hilt: a broken sword hilt", "shell horn: a conch shell horn", "lantern relic: an old brass lantern",
    "royal seal: a golden royal seal stamp", "message bottle: a message in a bottle", "puzzle piece: a carved stone puzzle piece",
    "cog wheel: a toothed cog", "circuit board: a green circuit board", "potion recipe: a recipe scroll",
    "mysterious box: a small box with a question mark", "fossil: an ammonite fossil",
  ],
  ability: [
    "winged boots: brown boots with small white wings", "double jump feather: a big golden feather", "dash boots: red sneakers with speed lines",
    "glider cape: a blue cape with a glider frame", "climbing gloves: leather climbing gloves with claws", "power glove: a big red power glove",
    "fairy wings: a pair of shimmering fairy wings", "iron boots: heavy iron boots", "swim flippers: blue swim flippers",
    "diving mask: a diving mask with a snorkel", "lantern charm: a glowing lantern charm", "magnet charm: a red horseshoe magnet",
    "shield emblem: a round emblem with a shield", "grappling hook: a grappling hook with rope", "rocket pack: a small rocket backpack",
    "spring shoes: shoes with springs", "night goggles: goggles with green lenses", "cloak of shadows: a dark purple cloak",
    "wall claws: a pair of metal climbing claws", "stomp boots: big heavy stomping boots", "sprint anklet: a golden anklet with wings",
  ],
  upgrade: [
    "heart container: a big crystal heart", "strength token: a red token with a fist", "speed token: a blue token with a boot",
    "attack speed token: an orange token with crossed swords", "critical token: a token with a target", "dash token: a token with a lightning bolt",
    "multishot token: a token with three arrows", "pierce token: a token with an arrow through a ring", "area token: a token with a big circle burst",
    "magnet token: a token with a magnet", "regen token: a green token with a leaf", "armor token: a grey token with a helmet",
    "lifesteal token: a dark red token with a drop", "experience token: a gold token with a star", "luck token: a green token with a clover",
    "power crystal: a yellow power crystal", "ancient rune: a glowing blue rune stone", "skill orb: a swirling rainbow orb",
    "stat scroll: a golden scroll with an up arrow", "upgrade chip: a glowing tech chip", "mana crystal: a big blue mana crystal",
    "spirit flame: a blue flame in a dish", "golden acorn: a golden acorn", "level up star: a big golden star",
  ],
  weapon: [
    "short sword: a short steel sword", "long sword: a long sword with a blue hilt", "wooden sword: a wooden practice sword",
    "battle axe: a double-headed battle axe", "war hammer: a heavy war hammer", "spear: a long spear",
    "dagger: a curved dagger", "short bow: a short wooden bow", "crossbow: a small crossbow",
    "magic staff: a wooden staff with a blue orb", "magic wand: a slim wand with a star tip", "boomerang: a wooden boomerang",
    "slingshot: a wooden slingshot", "ray gun: a retro ray gun", "throwing star: a steel throwing star",
    "flail: a spiked flail", "katana: a katana in a sheath", "trident: a golden trident",
    "pickaxe: a pickaxe", "frying pan: a frying pan", "laser sword: a glowing laser sword hilt",
  ],
  collectible: [
    "gold star: a shining gold star", "silver star: a silver star", "feather: a colourful feather",
    "butterfly: a blue butterfly", "seashell: a spiral seashell", "pinecone: a pinecone",
    "four leaf clover: a four-leaf clover", "music note: a golden music note", "trading card: a card with a dragon picture",
    "figurine: a small knight figurine", "stamp: a postage stamp with a mountain", "marble: a glass marble",
    "rubber duck: a yellow rubber duck", "medal: a gold medal with a ribbon", "trophy: a small gold trophy",
    "gem fragment: a small gem fragment", "spirit orb: a small glowing white orb", "lost kitten: a small grey kitten",
    "bug jar: a jar with a beetle", "fossil tooth: a fossil tooth", "golden leaf: a golden leaf",
    "snowflake crystal: a snowflake crystal", "candy wrapper: a shiny candy", "cog collectible: a shiny small cog",
    "comet shard: a glowing comet shard", "flower pressing: a pressed flower card", "postcard: a postcard",
    "moon shard: a crescent moon shard", "egg: a painted egg", "fairy in a jar: a fairy glowing in a jar",
  ],
};

/** Held weapons, drawn upright with the grip at the bottom (vertical) or pointing right (horizontal). */
export const WEAPONS_VERTICAL: string[] = [
  "steel shortsword: a short steel sword with a brown leather grip", "knight longsword: a long sword with a cross guard and blue grip", "wooden sword: a wooden practice sword",
  "flame sword: a sword with a burning red blade", "ice sword: a sword with a pale blue ice blade", "crystal blade: a sword with a purple crystal blade",
  "katana: a katana with a black wrapped grip", "pirate cutlass: a curved cutlass with a gold guard", "greatsword: a huge broad greatsword",
  "laser sword: a laser sword with a glowing cyan blade", "scimitar: a curved desert scimitar", "dagger: a short dagger",
  "battle axe: a battle axe with a long handle", "woodcutter axe: a woodcutter's axe", "war hammer: a heavy war hammer",
  "mallet: a big wooden mallet", "mace: a spiked mace", "spear: a long spear with a leaf blade",
  "trident: a golden trident", "halberd: a halberd", "oak staff: a gnarled oak staff with a green gem",
  "crystal staff: a staff topped with a floating blue crystal", "skull staff: a dark staff with a skull", "fire staff: a staff with a burning orb",
  "star wand: a slim wand with a golden star tip", "bone wand: a bone wand", "candy cane staff: a candy cane staff",
  "lantern on pole: a lantern hanging from a short pole", "shovel: a shovel", "pickaxe: a miner's pickaxe",
  "frying pan: a frying pan", "wrench: a big wrench", "longbow: a tall wooden longbow",
  "short bow: a short recurve bow", "crystal bow: a bow made of crystal", "umbrella: a closed umbrella",
];

export const WEAPONS_HORIZONTAL: string[] = [
  "ray gun: a retro silver ray gun with a red fin", "blaster: a chunky white sci-fi blaster", "flintlock pistol: a flintlock pistol",
  "musket: a long musket", "crossbow: a wooden crossbow", "bubble gun: a toy bubble gun",
  "water pistol: a water pistol", "cannon arm: a small hand cannon", "slingshot: a slingshot",
];

export const PROJECTILES: string[] = [
  "wooden arrow: a wooden arrow with red fletching flying right", "fire arrow: an arrow with a burning tip flying right", "ice arrow: an ice arrow flying right",
  "crossbow bolt: a short crossbow bolt flying right", "bullet: a small brass bullet flying right", "laser bolt: a glowing red laser bolt flying right",
  "plasma shot: a glowing green plasma ball", "fireball: a fireball with a trail flying right", "ice shard: a sharp ice shard flying right",
  "poison glob: a glob of green poison", "lightning orb: a crackling yellow electric orb", "arcane orb: a swirling purple arcane orb",
  "water bubble: a water bubble", "rock: a thrown rock", "black bomb: a round black bomb with a lit fuse",
  "seed bullet: a seed projectile", "magic star: a spinning magic star", "shuriken: a spinning shuriken",
  "boomerang: a spinning boomerang", "snowball: a snowball", "ink blob: a blob of black ink",
  "bone: a spinning bone", "coconut: a coconut", "energy wave: a crescent energy wave flying right",
  "dark orb: a dark purple shadow orb", "spore cloud ball: a puff of spores", "candy shot: a round candy projectile",
  "missile: a small missile flying right",
];

export const EFFECTS: string[] = [
  "slash arc: a white curved sword slash arc", "fire slash: an orange flame slash arc", "ice slash: a pale blue frost slash arc",
  "impact burst: a white star-shaped impact burst", "hit spark: a small yellow hit spark", "explosion: a big orange cartoon explosion",
  "small explosion: a small puff explosion", "smoke puff: a grey smoke puff", "dust cloud: a brown dust cloud",
  "heal sparkle: green healing sparkles with a plus", "level up burst: a golden ring burst with stars", "magic circle: a glowing blue magic circle seen at an angle",
  "lightning strike: a jagged lightning bolt", "poison cloud: a green poison cloud", "ice burst: an ice crystal burst",
  "fire burst: a burst of flames", "shockwave ring: a ground shockwave ring", "water splash: a water splash",
  "leaf swirl: a swirl of green leaves", "shadow burst: a dark purple burst", "sparkle: a golden sparkle twinkle",
  "warning mark: a red exclamation warning mark", "target marker: a red target circle on the ground", "shield bubble: a transparent blue shield bubble",
];

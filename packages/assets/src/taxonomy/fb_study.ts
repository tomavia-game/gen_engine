/**
 * Feedback round, stream I: the art study round A's games showed missing on the world side
 * (docs/study/2026-12-14, issues #58, #59, #60, #88, #89): a hotel interior, the inside of a clock,
 * a 1930s street, a pushable bookcase, thrown darts and a sickle, a period hero. The roles and
 * biomes are the ones the resolver's rules look for (packages/pipeline/src/assets: THEME_RULES in
 * slots.ts, eraOf in setting.ts, the object-by-name rule in offline.ts).
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import { blockSheet, type BiomeRow } from "./fb_survival";
import type { CharacterDef } from "./characters";
import { heldSheet } from "./fb_regional";
import type { AnimalDef } from "./flesh";
import { animalSheet, iconSheet } from "./jobs_flesh";
import type { HeldRow } from "./fb_regional_data";
import type { Job } from "./jobs";
import { modernCharacterJob, propSheet, type Uid } from "./jobs_ow";
import type { Row } from "./openworld";

/** A hotel or manor indoors: drawn from the `library` set by the theme rule, so these carry that biome (and `castle`, which such games name). */
const HOTEL: Row[] = [
  ["hotel reception desk: a long polished dark wood reception desk with a brass desk bell, a green lamp and a rack of room keys behind it", "structure,furniture,hotel,desk,reception"],
  ["hotel wall safe: a heavy square iron safe with a round brass dial and a lever handle standing on four short feet", "structure,hotel,safe,vault"],
  ["hotel fireplace: a carved stone fireplace with a wooden mantel, a small fire burning and a brass fender", "structure,light,hotel,fireplace,hearth"],
  ["grandfather clock: a tall dark wood grandfather clock with a round white face without numerals and a swinging brass pendulum", "tall,hotel,clock"],
  ["luggage cart: a brass hotel luggage cart with a red carpet base loaded with two leather suitcases and a hat box", "small,hotel,luggage,cart"],
  ["lobby armchair: a plump red velvet wing armchair with brass studs and a small round side table", "furniture,hotel,armchair,seat"],
  ["potted palm: a tall potted palm in a blue and white ceramic pot", "bush,hotel,plant,palm"],
  ["guest room door: a white panelled guest room door with a brass handle and a small brass plaque without writing", "structure,hotel,doorway"],  // not role `door`: a door object needs open and closed frames
  ["dining table: a round dining table with a white tablecloth, two plates, a candlestick and two chairs", "furniture,hotel,table,dining"],
  ["hat stand: a wooden hat and coat stand holding an overcoat, a scarf and a bowler hat", "small,hotel,stand,coat"],
];

/** The inside of a clock or a great machine: drawn from the `factory` set by the theme rule. */
const CLOCKWORK: Row[] = [
  ["giant clock face: a huge round clock face seen from behind, a ring of brass with pale glass panels and two great iron hands, without numerals", "structure,landmark,clock,brass,face"],
  ["great pendulum: a tall brass pendulum with a heavy round bob hanging from an iron bracket", "tall,clock,pendulum,brass"],
  ["chime bell frame: a sturdy wooden frame holding three bronze bells of different sizes with rope pulls", "structure,landmark,clock,bell,bells,chime"],
  ["escapement wheel: a huge brass toothed escapement wheel standing upright on an iron axle stand", "tall,clock,gear,wheel,brass"],
  ["coiled mainspring: a great coiled steel mainspring in an open brass drum", "small,clock,spring,brass"],
  ["standing bell: a single bronze bell hanging in a small wooden stand, knee high", "small,clock,bell"],  // found by its name for a pylon called a bell; not role `pylon`, which would make it every pylon
];

/** A street of the 1920s and 1930s (role `period`): what a period city draws in place of vending machines and parking meters. */
const PERIOD_STREET: Row[] = [
  ["gas street lamp: a tall cast-iron gas street lamp with a glowing glass lantern head", "light,period,lamp,street"],
  ["pillar post box: a round cast-iron pillar post box painted dark red, without writing", "small,period,post,box"],
  ["newspaper stand: a small wooden newspaper kiosk with a striped awning and stacks of folded papers without writing", "structure,period,newsstand,kiosk"],
  // (A police call box was drawn and dropped at review: a real object of the period, but it reads as the emblem of an existing television series.)
  ["street clock: a cast-iron street clock on a fluted post with a round white face without numerals", "tall,period,clock,street"],
  ["handcart of crates: a two-wheeled wooden handcart stacked with wooden crates and a sack", "container,period,cart,crates"],
  ["iron bench: a cast-iron park bench with wooden slats", "furniture,period,bench,seat"],
  ["hanging shop sign: a wrought-iron bracket with a hanging wooden shop sign painted with a picture of a boot, without writing", "sign,period,shop"],
  ["milk churns: three tall steel milk churns standing together by a wooden crate of bottles", "container,period,milk,churns"],
];

/** Single things games named and nothing drew. */
const NAMED: Row[] = [
  ["heavy bookcase: a sturdy square wooden bookcase as wide as it is tall, packed with old books, standing on small iron rollers", "object,push_block,bookcase,books,wood"],
  ["stone circle: a small ring of seven weathered standing stones, one carved with a crescent moon", "structure,landmark,stone,circle,standing"],
];

const THROWN: HeldRow[] = [
  ["throwing dart: one large steel throwing dart with a thick brass barrel, its sharp point at the top and red feather flights at the bottom", "ranged,thrown,dart,darts"],
  ["throwing sickle: a short curved farm sickle with a worn wooden handle", "ranged,thrown,sickle,blade,harvest"],
  ["shepherd crook: a long wooden shepherd's crook with a curled hook at the top", "melee,crook,staff,shepherd"],
  ["boat hook: a long wooden pole with a brass hook and spike at the tip", "melee,ranged,thrown,hook,boat,pole"],
  ["throwing spear: a short light throwing spear with a leaf-shaped iron head and a leather grip", "ranged,thrown,spear,javelin"],
];

/** id | name | subject | themes | roles: adult-proportioned like the modern cast. */
const PERIOD_CAST: [CharacterDef, boolean][] = [
  [{ id: "chr_fb_period_wheelman", name: "Period Wheelman", subject: "an adult man getaway driver of the 1930s in a grey flat cap, a brown waistcoat over rolled shirt sleeves, leather driving gloves and a short wooden club", themes: ["period", "1930s", "noir", "driver", "city"], roles: ["humanoid", "hero", "period", "melee"] }, false],
  [{ id: "chr_fb_period_reporter", name: "Period Reporter", subject: "an adult woman newspaper reporter of the 1930s in a belted tan trench coat and a dark green beret, a satchel at her hip and a rolled umbrella held like a baton", themes: ["period", "1930s", "noir", "reporter", "city"], roles: ["humanoid", "hero", "period", "melee"] }, false],
  [{ id: "chr_fb_yard_watchman", name: "Yard Watchman", subject: "an old adult man night watchman of the 1930s in a long dark coat and a peaked cap, carrying a lit oil lantern and a ring of keys", themes: ["period", "1930s", "noir", "watchman", "guard", "harbor"], roles: ["humanoid", "npc", "civilian", "period"] }, true],
];

/** Round B of the study: adult-proportioned people its city, hotel, frontier and racing games name. `true` = NPC poses. */
const ROUND_B_CAST: [CharacterDef, boolean][] = [
  [{ id: "chr_fb_noblewoman", name: "Lady in an Evening Gown", subject: "an elegant adult woman in her fifties with grey hair pinned up, a long dark blue evening gown, a pearl necklace and a fur stole", themes: ["hotel", "manor", "lady", "noble", "guest", "mystery"], roles: ["humanoid", "npc", "civilian", "period"] }, true],
  [{ id: "chr_fb_retired_colonel", name: "Retired Colonel", subject: "a stout adult man in his sixties with a white walrus moustache, a tweed jacket, a monocle and a walking stick", themes: ["hotel", "manor", "colonel", "guest", "mystery"], roles: ["humanoid", "npc", "civilian", "period"] }, true],
  [{ id: "chr_fb_bookkeeper", name: "Bookkeeper", subject: "a thin adult man bookkeeper in a grey waistcoat with sleeve garters, round glasses and a green eyeshade, holding a ledger under one arm", themes: ["city", "fixer", "accountant", "clerk", "debt", "collector", "noir"], roles: ["humanoid", "npc", "civilian", "period"] }, true],
  [{ id: "chr_fb_police_sergeant", name: "Police Sergeant", subject: "a broad adult man police sergeant in a dark blue uniform with a peaked cap and sergeant stripes, hands behind his back", themes: ["city", "police", "law", "officer", "captain", "chief"], roles: ["humanoid", "npc", "law", "police", "modern"] }, true],
  [{ id: "chr_fb_security_chief", name: "Security Chief", subject: "a stern adult woman security chief in a dark grey uniform with an orange shoulder stripe, a headset and a tablet held in her far hand in every pose", themes: ["scifi", "station", "security", "chief", "corporate", "guard"], roles: ["humanoid", "npc", "scifi"] }, true],
  [{ id: "chr_fb_rail_boss", name: "Rail Boss", subject: "a heavy adult man railway boss of the old west in a black frock coat, a gold watch chain, a bowler hat and a stern scowl", themes: ["frontier", "western", "railroad", "boss", "tycoon"], roles: ["humanoid", "npc", "frontier"] }, true],
  [{ id: "chr_fb_rival_driver", name: "Rival Driver", subject: "a cocky adult man racing driver in a red and white racing jacket and jeans, a helmet under one arm", themes: ["racing", "driver", "racer", "rival", "street"], roles: ["humanoid", "npc", "civilian", "modern"] }, true],
  [{ id: "chr_fb_race_mechanic", name: "Race Mechanic", subject: "an adult woman race mechanic with short dark hair in oil-stained blue overalls, a wrench in one hand and a rag in her pocket", themes: ["racing", "mechanic", "garage", "driver"], roles: ["humanoid", "npc", "civilian", "modern", "merchant"] }, true],
  [{ id: "chr_fb_ferry_mechanic", name: "Ferry Mechanic", subject: "an adult woman ferry mechanic in a yellow rain jacket over grey overalls, a tool belt and a heavy pipe wrench held ready", themes: ["harbor", "port", "mechanic", "survivor", "outbreak", "ferry"], roles: ["humanoid", "hero", "modern", "melee"] }, false],
  [{ id: "chr_fb_frontier_drifter", name: "Frontier Drifter", subject: "a lean adult man drifter of the old west in a dusty grey flat-brimmed hat, a long dark green duster coat and worn boots, a revolver held low", themes: ["frontier", "western", "drifter", "outlaw", "gunslinger"], roles: ["humanoid", "hero", "frontier", "ranged"] }, false],
];

/** Round B's job records: a heroine for snow worlds (the snow heroes were men or children). */
const RECUR_CAST: [CharacterDef, boolean][] = [
  [{ id: "chr_fb_parka_heroine", name: "Parka Heroine", subject: "an adult woman polar explorer in a red parka with a fur-trimmed hood, snow goggles pushed up on her forehead, orange gloves and an ice axe held ready", themes: ["snow", "arctic", "explorer", "survivor", "parka", "expedition"], roles: ["humanoid", "hero", "snow", "melee"] }, false],
];

/**
 * Gathering blocks of cold places (issues #194, #195: Last Light Ice's Frost Moss was the Tall Pale Grass, so an
 * ice shelf grew warm grass tufts, and its Driftwood Pile a grove of dead trees). Plants carry `plant`, the piles
 * `tree` (the role tree blocks look for) and not `tall`, so decor never draws them.
 */
const COLD_BLOCKS: BiomeRow[] = [
  ["frost moss: a low round cushion of pale grey-green moss dusted with white frost", "plant,moss,frost,tundra", ["snow", "mountain"]],
  ["lichen tuft: a small flat grey stone covered in pale green and orange lichen with a rim of snow", "plant,lichen,tundra,stone", ["snow", "mountain"]],
  ["arctic willow: a low creeping shrub with tiny grey-green leaves frosted white, hugging the snow", "plant,bush,willow,tundra", ["snow", "mountain"]],
  ["snowy berry shrub: a low dark shrub with small red berries and caps of snow on its twigs", "plant,bush,berries,food", ["snow", "mountain"]],
  ["driftwood pile: a low stack of pale grey bleached driftwood logs and branches half covered in snow", "tree,driftwood,log,wood,pile", ["snow", "beach", "mountain"]],
  ["wreck timbers: broken dark ship timbers and a snapped mast stump sticking out of ice, with a rusty iron band", "tree,wreck,timber,wood,ship", ["snow", "beach"]],
];

/**
 * Round C: a horse to buy was shown by car keys (Dust and Iron's Swift Mustang), because the only vehicle icons were
 * keys. One token per way of travelling that has no key. First role = the item kind; the second names the vehicle kind.
 */
const TRAVEL_ICONS: Row[] = [
  ["horseshoe token: a worn steel horseshoe hung on a loop of red braided cord", "key,mount,vehicle,horse,horseshoe"],
  ["wagon wheel token: a small wooden spoked wagon wheel with an iron rim", "key,cart,vehicle,wagon,wheel"],
  ["ship's wheel token: a small wooden ship's steering wheel with brass caps on its spokes", "key,boat,vehicle,ship,helm"],
  ["hover key card: a teal key card with a glowing cyan chevron and a metal clip", "key,hover,vehicle,card,future"],
];

/** Round B's job records: icons several games asked for. First role = the item kind. */
const RECUR_ICONS: Row[] = [
  ["fishing rod: a bent wooden fishing rod with an orange line, a small reel and a steel hook", "tool,fishing,rod,hook"],
  ["snow block: a white cube of packed snow with pale blue shaded sides", "material,snow,block,cube"],
  ["jack-o'-lantern: a small orange carved pumpkin with a grinning face lit from inside by a candle", "collectible,pumpkin,lantern,carved"],
  ["liquor crate: a small closed wooden crate with straw poking from the slats and rope handles", "quest,crate,wooden,cargo"],
  ["handheld radio: an orange handheld two-way radio with a short antenna, a round speaker grille and one green light", "quest,radio,handheld,antenna"],
  ["copper ore: a rough chunk of rock with green and orange copper veins", "material,ore,copper,rock"],
  ["ship scrap: a twisted piece of rusty riveted ship plating", "material,scrap,metal,wreck"],
  ["coil module: a teal coil of wire around a small metal core with two brass terminals", "ability,coil,wire,module"],
];

/** Item icons the study's games named and the library drew as something else. First role = the item kind. */
const ROUND_B_ICONS: Row[] = [
  ["account ledger: a thick red leather account ledger with brass corners and a ribbon marker", "quest,ledger,book,accounts"],
  ["crate of bottles: an open wooden crate packed with brown glass bottles in straw", "quest,crate,bottles,liquor,cargo"],
  ["brass knuckles: a set of plain brass knuckles", "weapon,knuckles,brass,melee"],
  ["hand bell: a small brass hand bell with a turned wooden handle", "ability,bell,brass"],
  ["wind chime: a bamboo wind chime with five hanging tubes and a small feather", "collectible,chime,wind,bamboo"],
  ["mug of cocoa: a steaming white mug of hot cocoa with a marshmallow", "heal,cocoa,mug,drink"],
  ["hip flask: a dented silver hip flask with a screw cap", "collectible,flask,silver"],
  ["vehicle key token: a chunky ignition key on a round orange tag", "key,vehicle,ignition,bike"],
  ["spiral shell: a tall pointed spiral sea shell striped cream and orange", "ability,shell,spiral,sea"],
  ["conch shell: a large pink conch shell with a flared lip", "ability,shell,conch,sea"],
  ["nautilus shell: a round striped nautilus shell with a pearly opening", "ability,shell,nautilus,sea"],
  ["soup ladle: a long steel soup ladle with a wooden handle", "weapon,ladle,kitchen,utensil"],
  ["wire whisk: a steel balloon whisk with a red handle", "ability,whisk,kitchen,utensil"],
  ["rolling pin: a wooden rolling pin dusted with flour", "upgrade,rolling,pin,kitchen,utensil"],
  ["pearl necklace: a long string of white pearls with a gold clasp", "quest,necklace,pearls,jewel"],
  ["lantern oil: a small brass can of lantern oil with a thin spout", "consumable,oil,lantern,fuel"],
];

const ROUND_B_ANIMALS: AnimalDef[] = [
  { name: "lamb", subject: "a small fluffy white lamb with a pink nose", kinds: ["herd", "pet"], roles: ["mammal", "sheep", "lamb", "young"], biomes: ["farm", "meadow", "mountain", "sky_islands", "village"], tiles: 0.5 },
  { name: "quail", subject: "a plump brown quail with a small curled head plume", kinds: ["prey"], roles: ["bird", "quail", "ground"], biomes: ["meadow", "mountain", "sky_islands", "desert", "farm"], tiles: 0.4 },
  { name: "pine marten", subject: "a slim brown pine marten with a cream throat and a bushy tail", kinds: ["prey", "pet"], roles: ["mammal", "marten", "weasel", "stoat"], biomes: ["forest", "mountain", "sky_islands", "snow", "autumn_woods"], tiles: 0.5 },
  { name: "fennec fox", subject: "a small sandy fennec fox with very large ears", kinds: ["pet", "prey"], roles: ["mammal", "fox", "fennec", "canine"], biomes: ["desert", "ruins"], tiles: 0.5 },
  { name: "hermit crab", subject: "a small orange hermit crab in a spiral shell", kinds: ["prey", "pet"], roles: ["crab", "hermit", "shell"], biomes: ["beach", "underwater", "cave"], tiles: 0.4 },
  { name: "jackal", subject: "a lean sandy-grey jackal with big pointed ears", kinds: ["prey"], roles: ["mammal", "jackal", "canine"], biomes: ["desert", "ruins", "mountain"], tiles: 0.7 },
];

/** Set pieces for a desert oasis and for a port city under siege. */
const OASIS: Row[] = [
  ["date palm: a tall date palm with a rough trunk and hanging clusters of brown dates", "tall,tree,block,palm,date,oasis"],
  ["clay oven: a round mud-brick bread oven with a small fire glowing inside", "station,block,oven,clay,cooking"],
  ["mud-brick wall: a short section of sun-baked mud-brick wall with a rounded top", "structure,wall,mud,brick"],
  ["stone well: a round desert well of pale stone with a wooden beam, a rope and a clay jar", "structure,station,well,water"],
];
const SIEGE: Row[] = [
  ["sandbag barricade: a low curved wall of stacked sandbags with a plank across the top", "structure,barricade,sandbags,outbreak"],
  ["boarded doorway: a doorway nailed shut with crossed wooden planks and a chain", "structure,barricade,boarded,outbreak"],
  ["supply stack: a stack of taped cardboard boxes, a water drum and a first aid case", "container,supplies,outbreak"],
  ["oil drum fire: a rusty oil drum with a fire burning inside it, glowing", "light,drum,fire,outbreak"],
];

export function fbStudyJobs(uid: Uid): Job[] {
  const jobs: Job[] = [];
  const sheet = (id: string, rows: Row[], cols: number, nrows: number, what: string, roles: string[], biomes: string[], tiles: (r: Row) => number, tagWords: string[]) =>
    jobs.push(propSheet(uid, id, "fb_study_props", rows, cols, nrows, "1536x1024", what, { roles, biomes, tiles, tagWords }, "Each stands on the ground, drawn complete. No lettering, no numbers, no logos."));
  const tall = (r: Row) => (/tall|structure/.test(r[1]) ? 2.4 : 1.3);
  sheet("fb_study_hotel_1", HOTEL.slice(0, 6), 3, 2, "pieces of a grand old hotel lobby", ["hotel", "interior"], ["library", "castle"], tall, ["hotel", "interior", "lobby", "manor"]);
  sheet("fb_study_hotel_2", HOTEL.slice(6), 2, 2, "pieces of a grand old hotel", ["hotel", "interior"], ["library", "castle"], tall, ["hotel", "interior", "manor"]);
  sheet("fb_study_clockwork", CLOCKWORK, 3, 2, "parts of the inside of a giant clock", ["clockwork"], ["factory", "castle"], (r) => (/landmark/.test(r[1]) ? 4 : /tall/.test(r[1]) ? 3 : 1.3), ["clockwork", "clock", "brass", "machine"]);
  sheet("fb_study_period_street_1", PERIOD_STREET.slice(0, 4), 2, 2, "street furniture of the 1930s", ["period"], ["city", "downtown", "harbor"], tall, ["period", "1930s", "street", "vintage"]);
  sheet("fb_study_period_street_2", PERIOD_STREET.slice(4), 2, 2, "street furniture of the 1930s", ["period"], ["city", "downtown", "harbor"], tall, ["period", "1930s", "street", "vintage"]);
  sheet("fb_study_named", NAMED, 2, 1, "game set pieces", [], ["library", "castle", "farm", "meadow"], (r) => (/push_block/.test(r[1]) ? 1 : 3), ["named", "object"]);
  jobs.push({ ...heldSheet(uid, "fb_study_thrown", THROWN, true, "thrown and held tools, each the object alone"), group: "fb_study_weapons" });
  for (const [c, npc] of PERIOD_CAST) {
    const job = modernCharacterJob({ ...c, id: uid(c.id) }, npc);
    jobs.push({ ...job, id: `fb_study_${c.id.replace("chr_fb_", "")}`, group: "fb_study_cast" });
  }
  // Round B of the study, appended after everything above.
  for (const [c, npc] of ROUND_B_CAST) {
    const job = modernCharacterJob({ ...c, id: uid(c.id) }, npc);
    jobs.push({ ...job, id: `fb_roundb_${c.id.replace("chr_fb_", "")}`, group: "fb_roundb_cast" });
  }
  jobs.push({ ...iconSheet(uid, "fb_roundb_icons", ROUND_B_ICONS, 4), group: "fb_roundb_items" });
  jobs.push({ ...animalSheet(uid, { id: "fb_roundb_animals", what: "small animals", animals: ROUND_B_ANIMALS }), group: "fb_roundb_animals" });
  jobs.push({ ...propSheet(uid, "fb_roundb_oasis", "fb_roundb_props", OASIS, 2, 2, "1536x1024", "pieces of a desert oasis camp", { roles: [], biomes: ["desert", "beach"], tiles: tall, tagWords: ["desert", "oasis", "camp"] }, "Each stands on the ground, drawn complete. No lettering, no logos.") });
  // Recurring kinds from round B's job records, appended after everything above.
  for (const [c, npc] of RECUR_CAST) {
    const job = modernCharacterJob({ ...c, id: uid(c.id) }, npc);
    jobs.push({ ...job, id: `fb_recur_${c.id.replace("chr_fb_", "")}`, group: "fb_recur_cast" });
  }
  jobs.push({ ...iconSheet(uid, "fb_recur_icons", RECUR_ICONS, 4), group: "fb_recur_items" });
  jobs.push(blockSheet(uid, "fb_blocks_cold", "fb_blocks_cold", COLD_BLOCKS, 3, 2, "plants and wood to gather on snow and sea ice", {
    base: ["block"], tagWords: ["block", "harvest", "cold", "snow"], tiles: (r) => (/moss|lichen/.test(r[0]) ? 0.6 : /willow|shrub/.test(r[0]) ? 0.8 : 1),
    extra: "Each drawn complete, low to the ground, seen from the front and a little above. No ground beyond a thin shadow, no lettering.",
  }));  jobs.push({ ...iconSheet(uid, "fb_travel_icons", TRAVEL_ICONS, 2), group: "fb_travel_items" });

  jobs.push({ ...propSheet(uid, "fb_roundb_siege", "fb_roundb_props", SIEGE, 2, 2, "1536x1024", "street barricades and supplies", { roles: ["modern"], biomes: ["downtown", "harbor", "city", "suburbs"], tiles: tall, tagWords: ["barricade", "siege", "street", "survival"] }, "Each stands on the ground, drawn complete. No lettering, no logos.") });
  return jobs;
}

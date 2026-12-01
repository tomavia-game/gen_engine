/**
 * Open-world items, blocks, props and textures (docs/OPENWORLD-ASSETS.md, lists
 * 3 and 5 to 9). Entries are "name: prompt description" as elsewhere; the
 * second element of each pair is the asset's extra roles (comma separated).
 *
 * Guns, police and criminals are ordinary game art in the painted storybook
 * style: plain shapes, no brand marks, nothing graphic.
 */

/** An entry and its extra roles. */
export type Row = [entry: string, roles: string];

/* ----------------------------------------------------------- held weapons */

/** Held guns, side view pointing right, pivot at the grip. */
export const GUNS_A: Row[] = [
  ["pistol: a small dark grey handgun", "gun,ranged_shot,pistol"],
  ["revolver: an old-fashioned six-shooter with a wooden handle", "gun,ranged_shot,revolver"],
  ["machine pistol: a compact boxy handgun with a long clip", "gun,ranged_auto,smg"],
  ["shotgun: a long-barrelled shotgun with a wooden stock", "gun,ranged_shot,ranged_spray,shotgun"],
  ["assault rifle: a dark grey rifle with a curved clip", "gun,ranged_auto,rifle"],
  ["sniper rifle: a long rifle with a telescope sight and a wooden stock", "gun,ranged_shot,rifle,sniper"],
];
export const GUNS_B: Row[] = [
  ["rocket launcher: a green shoulder tube with a handle and a sight", "gun,ranged_shot,explosive,launcher"],
  ["flamethrower: a stubby nozzle wand with a hose and a red tank", "gun,ranged_spray,fire"],
  ["taser: a chunky yellow and black stun device", "gun,ranged_shot,electric,police"],
];
/** Held melee weapons of the street, upright with the grip at the bottom. */
export const STREET_MELEE: Row[] = [
  ["baseball bat: a wooden baseball bat with tape on the grip", "melee_swing,bat,blunt"],
  ["crowbar: a red steel crowbar with a hooked end", "melee_swing,crowbar,blunt,tool"],
  ["police baton: a black police baton with a side handle", "melee_swing,baton,blunt,police"],
];

/* ------------------------------------------------------------------ icons */

/** Inventory icons of the twelve weapons above. */
export const GUN_ICONS: Row[] = [
  ["pistol icon: a small dark grey handgun", "weapon,gun,ranged_shot,pistol"],
  ["revolver icon: a revolver with a wooden grip", "weapon,gun,ranged_shot,revolver"],
  ["machine pistol icon: a compact boxy handgun", "weapon,gun,ranged_auto,smg"],
  ["shotgun icon: a long shotgun with a wooden stock", "weapon,gun,ranged_shot,shotgun"],
  ["assault rifle icon: a dark grey rifle", "weapon,gun,ranged_auto,rifle"],
  ["sniper rifle icon: a long rifle with a scope", "weapon,gun,ranged_shot,sniper,rifle"],
  ["rocket launcher icon: a green shoulder tube", "weapon,gun,explosive,launcher"],
  ["flamethrower icon: a flamethrower with a red fuel tank", "weapon,gun,ranged_spray,fire"],
  ["taser icon: a yellow and black stun device", "weapon,gun,electric"],
  ["baseball bat icon: a wooden baseball bat", "weapon,melee_swing,bat"],
  ["crowbar icon: a red crowbar", "weapon,melee_swing,crowbar"],
  ["baton icon: a black police baton", "weapon,melee_swing,baton,police"],
];

export const AMMO_MONEY: Row[] = [
  ["pistol ammo: a small cardboard box of brass pistol bullets", "ammo,pistol"],
  ["machine pistol magazine: a long black magazine full of bullets", "ammo,smg,magazine"],
  ["shotgun shells: a few red shotgun shells with brass ends", "ammo,shotgun,shells"],
  ["rifle magazine: a curved dark grey rifle magazine", "ammo,rifle,magazine"],
  ["sniper rounds: three long brass rifle rounds", "ammo,sniper,rifle"],
  ["rockets: two small green rockets with fins", "ammo,rocket,explosive"],
  ["fuel canister: a small red fuel canister with a nozzle", "ammo,fuel,fire"],
  ["firebomb: a glass bottle with a rag stuffed in its neck", "ammo,thrown_bomb,fire,bottle"],
  ["banknote roll: a roll of green paper banknotes with a rubber band", "currency,money,cash,notes"],
  ["banknote stack: a neat stack of green paper banknotes", "currency,money,cash,notes"],
  ["credit chip: a small glowing blue credit chip", "currency,money,scifi,chip"],
  ["gold bar: a shiny gold bar", "currency,money,gold,treasure"],
  ["car keys red: car keys on a red key ring with a fob", "vehicle,keys,car"],
  ["car keys plain: car keys on a plain steel ring", "vehicle,keys,car"],
  ["keycard: a white plastic keycard with a chip", "key,keycard,access"],
  ["wrench: a big steel wrench", "tool,wrench,quest,repair"],
];

export const STREET_ICONS: Row[] = [
  ["jerrycan: a red metal jerrycan of fuel", "consumable,fuel,vehicle"],
  ["repair kit: an orange toolbox repair kit", "consumable,repair,vehicle"],
  ["spray can: a spray paint can with a blue cap", "consumable,paint,respray"],
  ["parking ticket: a small folded paper ticket", "quest,ticket,paper"],
  ["siren light: a red and blue police siren light", "quest,police,siren"],
  ["tyre: a black rubber car tyre", "quest,material,tyre,vehicle"],
  ["steering wheel: a black steering wheel", "quest,vehicle,wheel"],
  ["cash satchel: a canvas satchel stuffed with banknotes", "currency,money,cash,bag"],
  ["phone: a smartphone with a dark screen", "quest,phone,modern"],
  ["city map: a folded paper city map", "quest,map,paper"],
  ["lockpick: a small set of steel lockpicks on a ring", "key,lockpick,crime"],
  ["badge: a gold police badge in a leather wallet", "quest,collectible,police,badge"],
];

/** Effects; the first and third entries are projectiles (they fly right). */
export const OW_EFFECTS: Row[] = [
  ["bullet tracer: a short bright yellow bullet tracer streak flying right", "projectile,bullet,tracer,gun"],
  ["pellet spread: a small fan of yellow shotgun pellets flying right", "projectile,pellet,shotgun,gun"],
  ["rocket: a small rocket with an orange flame trail flying right", "projectile,rocket,explosive,fire"],
  ["flame burst: a gush of orange and yellow flame", "effect,fire,flame"],
  ["muzzle flash: a bright yellow star-shaped muzzle flash", "effect,muzzle,gun,flash"],
  ["tyre smoke: a soft puff of pale grey tyre smoke", "effect,smoke,vehicle,drift"],
  ["siren glow: a soft round red and blue flashing light glow", "effect,siren,police,light"],
  ["spark shower: a shower of small orange metal sparks", "effect,sparks,metal,impact"],
  ["paint splash: a stylised splash of flat red paint like a paint ball hit, cartoonish and clean", "effect,splash,mature,hit"],
];

/* ------------------------------------------------------- tools, materials */

export const TOOL_TIERS = [
  { tier: 1, word: "wooden", desc: "with a carved wooden head" },
  { tier: 2, word: "stone", desc: "with a chipped grey stone head lashed with cord" },
  { tier: 3, word: "iron", desc: "with a plain iron head" },
  { tier: 4, word: "crystal", desc: "with a pale blue crystal head" },
  { tier: 5, word: "sunsteel", desc: "with a golden sunsteel head glowing faintly orange" },
] as const;
export const TOOL_KINDS_ART = ["axe", "pick", "shovel", "sword"] as const;
export const TOOL_NOUN: Record<(typeof TOOL_KINDS_ART)[number], string> = { axe: "axe", pick: "pickaxe", shovel: "shovel", sword: "sword" };

export const MATERIALS: Row[] = [
  ["log: a short round log with bark", "material,wood,log"],
  ["plank: a stack of three wooden planks", "material,wood,plank,block"],
  ["stick: two thin wooden sticks", "material,wood,stick"],
  ["fibre bundle: a bundle of pale grass fibre tied with a twist", "material,fibre,fiber,grass"],
  ["stone chunk: a rough grey stone chunk", "material,stone,rock"],
  ["coal: a lump of black coal", "material,coal,fuel"],
  ["iron ore: a rust-red ore chunk with grey flecks", "material,ore,iron"],
  ["iron ingot: a grey iron ingot bar", "material,ingot,iron,metal"],
  ["copper ingot: an orange copper ingot bar", "material,ingot,copper,metal"],
  ["gold ingot: a shiny gold ingot bar", "material,ingot,gold,metal"],
  ["crystal shard: a pale blue crystal shard", "material,crystal,gem"],
  ["sunstone: a glowing orange sunstone crystal", "material,sunstone,crystal,glowing"],
  ["clay ball: a ball of wet orange-brown clay", "material,clay"],
  ["brick: a single red clay brick", "material,brick,block"],
  ["glass pane: a small square pane of pale blue glass", "material,glass,block"],
  ["rope: a coil of brown rope", "material,rope"],
  ["cloth: a folded bolt of cream cloth", "material,cloth,fabric"],
  ["leather: a folded piece of brown leather", "material,leather,hide"],
  ["bone: a white bone", "material,bone"],
  ["seed pouch: a small cloth pouch spilling seeds", "material,seeds,farming"],
  ["sunkey: a key of dark iron set with a blazing orange sunstone", "key,quest,sunstone,iron"],
  ["blueprint scroll: a rolled blue blueprint scroll tied with string", "blueprint,scroll,recipe"],
  ["gear: a brass gear cog", "material,gear,metal"],
  ["oil flask: a small glass flask of amber oil", "material,oil,fuel"],
];

/* ------------------------------------------------------------------ blocks */

/** Block textures seen from above: id word, subject, block kind roles. */
export const BLOCK_TEXTURES: [string, string, string][] = [
  ["stone", "solid grey stone with fine cracks", "rock,stone"],
  ["cobblestone", "rounded grey cobblestones set in mortar", "built,cobblestone,stone"],
  ["dirt", "loose brown dirt with tiny pebbles", "soil,dirt"],
  ["sand", "fine pale golden sand with soft ripples", "soil,sand"],
  ["clay", "smooth orange-brown clay with faint cracks", "soil,clay"],
  ["snow", "packed white snow with soft blue shadows", "soil,snow"],
  ["planks", "wooden planks laid side by side with nail heads", "built,wood,planks"],
  ["log bark", "rough brown tree bark with deep grooves", "built,wood,log,bark"],
  ["brick", "red clay bricks in a running bond with pale mortar", "built,brick"],
  ["glass", "pale blue-green glass panes in thin frames with soft white glints", "built,glass,window"],
  ["iron plate", "riveted grey iron plates", "built,iron,metal"],
  ["coal ore", "grey stone with black coal lumps", "ore,coal,stone"],
  ["iron ore", "dark grey stone with rust-red iron veins", "ore,iron,stone"],
  ["copper ore", "grey stone with green and orange copper flecks", "ore,copper,stone"],
  ["gold ore", "grey stone with shiny gold nuggets", "ore,gold,stone"],
  ["crystal ore", "grey stone with clusters of pale blue crystals", "ore,crystal,gem"],
  ["sunstone ore", "black basalt with glowing orange crystal veins", "ore,sunstone,glowing,basalt"],
  ["ashstone", "black glassy volcanic ashstone with faint red glints", "seal,rock,ashstone,obsidian"],
  ["root seal stone", "grey carved stone blocks laced with thick old roots", "seal,rock,roots,ancient"],
  ["mossy stone", "grey stone covered in soft green moss", "rock,stone,moss"],
];

/** Plants a player harvests (upright props). */
export const PLANTS: Row[] = [
  ["tall pale grass: a clump of tall pale yellow-green grass", "plant,bush,grass,fibre"],
  ["berry bush: a round green bush with clusters of red berries", "plant,bush,berries,food"],
  ["cotton plant: a small plant with white fluffy cotton bolls", "plant,bush,cotton,fibre"],
  ["wheat crop: a small patch of golden ripe wheat", "plant,small,wheat,crop,farming"],
  ["mushroom cluster: a cluster of brown and red capped mushrooms", "plant,small,mushroom,food"],
  ["reeds: a clump of green reeds with brown cattail heads", "plant,water,reeds"],
];

/** Crafting stations and placeables (upright props). Roles name the block kind and, for objects, the object type. */
export const STATIONS_A: Row[] = [
  ["workbench: a sturdy wooden workbench with a saw and a hammer on it", "station,workbench,crafting"],
  ["anvil: a dark iron anvil on a tree stump", "station,anvil,smithing"],
  ["sawhorse: a wooden sawhorse with a plank and a hand saw", "station,sawhorse,woodworking"],
  ["alchemy table: a wooden table with glass flasks, a mortar and coloured potions", "station,alchemy,potions"],
  ["loom: a wooden weaving loom with cream threads", "station,loom,weaving"],
  ["quilt bed: a simple wooden bed with a patchwork quilt and a pillow", "built,object,bed,furniture"],
];
export const STATIONS_B: Row[] = [
  ["storage crate: a big wooden storage crate with iron corners and a lid", "built,object,storage,container"],
  ["lantern post: a standing wooden post with a glowing iron lantern on top", "light,lantern,torch"],
  ["plank door: a sturdy wooden plank door in a simple frame", "built,object,door"],
];
/** Lit stations: off and on. */
export const STATIONS_LIT: { name: string; off: string; on: string; roles: string }[] = [
  { name: "furnace", off: "a squat round stone furnace with a dark empty mouth", on: "the same stone furnace with bright orange fire glowing in its mouth", roles: "station,furnace,smelting" },
  { name: "forge", off: "a stone blacksmith forge with cold coals and a bellows", on: "the same forge with glowing orange coals and a few sparks", roles: "station,forge,smithing" },
  { name: "cooking pot", off: "an iron cooking pot on a tripod over unlit logs", on: "the same cooking pot steaming over a small crackling campfire", roles: "station,cooking,food" },
];

/* ------------------------------------------------------ points of interest */

/** Set pieces drawn two per image: [entry, poi kinds and roles]. */
export const POIS: Row[] = [
  ["garage: a small auto repair garage with a roll-up door and a wrench-shaped sign", "garage,shop"],
  ["clinic: a small white clinic building with a green cross sign and glass doors", "clinic"],
  ["police station: a brick police station with blue lamps either side of the door", "station,law,police"],
  ["pawn shop: a narrow pawn shop with barred windows and a striped awning", "armory,shop"],
  ["diner: a chrome roadside diner with a glowing neon sign shaped like a coffee cup", "hangout,shop,food"],
  ["gas station: a small gas station with two fuel pumps under a flat canopy", "shop,garage,fuel"],
  ["safehouse walk-up: a narrow brick walk-up building with a fire escape and a green door", "safehouse,home"],
  ["race start arch: a tall metal arch over a road with a chequered banner and lights", "race_start,race"],
  ["crane pier: a wooden pier with a yellow dock crane and stacked shipping containers", "dock,harbor"],
  ["lighthouse: a red and white striped lighthouse on a rocky base", "tower,landmark,harbor"],
  ["tent camp: a camp of canvas tents around a stone fire ring", "camp"],
  ["cave mouth: a dark cave mouth in a rock face shored up with old timbers", "cave"],
  ["ruined watchtower: a crumbling stone watchtower with ivy", "ruin,tower"],
  ["black spire gate: a great sealed door at the foot of a black stone spire with glowing orange cracks", "lair,gate"],
  ["workshop shed: a wooden workshop shed with an open side, tools on the wall and a workbench", "workshop"],
  ["log cabin: a cosy log cabin home with a stone chimney and a porch", "home,safehouse"],
];

/** Generic looks of the open-world object types that have no other art (roles `object` plus the type). */
export const OW_OBJECTS: Row[] = [
  ["safehouse door: a sturdy green front door with a brass knocker, a little glowing lamp above it and a doormat", "object,safehouse,door"],
  ["garage bay: a wide roll-up garage door in a brick frame with a glowing wrench-shaped lamp above it", "object,garage"],
  ["race gate: an upright ring-shaped race checkpoint gate of orange and white chequered padding on two feet", "object,race_gate,race"],
];

/** Modern interior furniture (3 x 3): entry, decor category plus roles. */
export const MODERN_FURNITURE: Row[] = [
  ["sofa: a comfy green three-seat sofa with cushions", "furniture,sofa"],
  ["television: a television on a low wooden stand", "furniture,television"],
  ["shop counter: a shop counter with a cash till", "furniture,counter,shop"],
  ["gun rack: a wall rack of rifles and pistols on pegs", "wall,rack,armory"],
  ["tool wall: a pegboard wall with spanners, hammers and a saw", "wall,tools,garage"],
  ["hospital bed: a white hospital bed with rails and a drip stand", "furniture,bed,clinic"],
  ["office desk: an office desk with a computer screen and a chair", "furniture,desk,office"],
  ["lockers: a row of three grey metal lockers", "furniture,lockers,station"],
  ["fridge: a tall white fridge", "furniture,fridge,kitchen"],
];

/* ---------------------------------------------------------------- textures */

/** Street textures per biome: road (top), marking (strip), sidewalk (top), facade (front, one storey), roof (top). */
export const STREET_TEX: Record<"downtown" | "suburbs" | "harbor" | "city", { road: string; marking: string; sidewalk: string; facade: string; roof: string }> = {
  downtown: {
    road: "smooth dark grey asphalt with a fine grain and faint tyre wear",
    marking: "a single row of evenly spaced short white painted road dashes",
    sidewalk: "light grey square concrete paving slabs with thin joints",
    facade: "a modern office building wall: one storey of two tall blue-tinted glass windows between pale concrete columns, with a thin concrete ledge along the bottom",
    roof: "a flat grey gravel rooftop with fine pebbles",
  },
  suburbs: {
    road: "slightly worn mid grey asphalt with tiny cracks",
    marking: "a single row of evenly spaced short yellow painted road dashes",
    sidewalk: "pale concrete sidewalk slabs with grass-lined joints",
    facade: "a pastel blue wooden clapboard house wall: one storey with two white-framed windows and a white trim board along the bottom",
    roof: "brown roof shingles in neat overlapping rows",
  },
  harbor: {
    road: "patched dark asphalt with faint oil stains",
    marking: "a single row of evenly spaced short faded yellow painted road dashes",
    sidewalk: "weathered grey concrete quay slabs with rusty iron edges",
    facade: "a rusty red corrugated metal warehouse wall: one storey with one small square window and a steel ledge along the bottom",
    roof: "grey corrugated metal roof sheets in rows",
  },
  city: {
    road: "grey cobblestone street of small rounded stones",
    marking: "a single row of evenly spaced short worn white painted dashes",
    sidewalk: "pale square flagstone pavement",
    facade: "a red brick townhouse wall: one storey with two tall white-framed windows and a stone ledge along the bottom",
    roof: "red clay roof tiles in neat rows",
  },
};

/** Alternate facades: subject, style roles, biomes. */
export const FACADES: [string, string, string, string[]][] = [
  ["glass office", "a glass office tower wall: one storey of wide teal glass panels in thin steel frames with a steel ledge along the bottom", "office,glass,modern", ["downtown"]],
  ["brick apartments", "a brown brick apartment wall: one storey with two windows with small balconies and a stone ledge along the bottom", "apartments,brick,residential", ["downtown", "city"]],
  ["shop fronts", "a row of two small shop fronts: big display windows under striped awnings, no lettering, a step along the bottom", "shops,awning,commercial", ["city", "downtown"]],
  ["warehouse metal", "a grey-green corrugated metal warehouse wall: one storey with a high strip of small windows and a concrete plinth along the bottom", "warehouse,industrial,metal", ["harbor", "factory"]],
  ["stucco house", "a warm cream stucco house wall: one storey with two arched windows with terracotta sills and a plinth along the bottom", "stucco,house,residential", ["suburbs", "beach", "desert"]],
  ["timber frame", "a timber-framed cottage wall: dark wooden beams over cream plaster, one storey with two small leaded windows", "timber,fantasy,medieval", ["village", "castle", "farm"]],
];

/** Natural road surfaces for the wilds and fantasy towns: subject, roles, biomes. */
export const NATURAL_ROADS: [string, string, string, string[]][] = [
  ["dirt road", "a packed brown dirt road with two faint wheel ruts and small pebbles", "dirt,natural,rural", ["forest", "meadow", "farm", "autumn_woods", "jungle", "swamp", "village", "desert", "beach"]],
  ["cobbled lane", "a lane of uneven grey and brown cobbles", "cobbles,natural,fantasy", ["village", "castle", "ruins", "temple", "haunted"]],
  ["gravel track", "a grey gravel track of small loose stones", "gravel,natural,rocky", ["mountain", "snow", "cave", "volcano", "crystal_cave", "desert"]],
  ["plank boardwalk", "weathered wooden boardwalk planks laid crosswise", "planks,boardwalk,wood", ["swamp", "beach", "harbor", "underwater"]],
];

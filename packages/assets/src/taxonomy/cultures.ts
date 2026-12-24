import type { AnimName, AssetKind } from "@gen/spec";
import type { PivotMode } from "../process";
import { BOSS_POSES, ENEMY_POSES, backdropPrompt, posePrompt, sheetPrompt, statePrompt } from "../style";
import type { CharacterDef } from "./characters";
import { characterJob, type Entry, type Job } from "./jobs";
import { ANIM_BOSS, ANIM_ENEMY, FLARE, SUN, textureJob, type Uid } from "./jobs_ow";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";

interface CultureDef {
  code: string;
  role: string;
  words: string[];
  people: string;
}

const EGYPT: CultureDef = { code: "egy", role: "egyptian", words: ["egypt", "egyptian"], people: "ancient Egyptian" };
const JAPAN: CultureDef = { code: "jpn", role: "east_asian", words: ["japan", "japanese"], people: "feudal Japanese" };

const EVERYDAY_JAPAN: CultureDef = { ...JAPAN, people: "everyday Japanese village" };
const ANYWHERE: CultureDef = { code: "", role: "", words: [], people: "storybook" };

const SAVANNA: CultureDef = { code: "sav", role: "african_savanna", words: ["savanna", "african"], people: "sunny African savanna" };

type PropRow = [entry: string, roles: string, tiles: number, biomes: string];

const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const sentence = (d: string) => `${d.charAt(0).toUpperCase()}${d.slice(1)}.`;

const HALL = "desert";
const TOMB = "desert,crypt";

const EGYPT_HALLS: PropRow[][] = [
  [
    ["painted column hall: the front of a sandstone temple hall, four fat round columns painted with red, blue and green bands and lotus-bud tops under a flat stone roof beam with a winged sun disc, a dark doorway in the middle", "structure,building,temple,hall", 5, HALL],
    ["sun gate: a tall sandstone gateway with sloping sides and two closed golden doors carved with sun rays, a round gold sun above the lintel", "structure,building,temple,gate", 5, HALL],
  ],
  [
    ["glyph wall: a wide free-standing sandstone wall section covered in rows of simple painted picture carvings, a sun, a bird, wavy water lines, an eye and a reed boat", "structure,wall_piece,temple,wall,hieroglyph", 3.2, TOMB],
    ["resting sphinx: a sandstone sphinx lying on a low plinth, a calm human face with a blue and gold striped headcloth and a lion body with its front paws stretched out", "structure,temple,sphinx,statue", 3.6, HALL],
  ],
  [
    ["pyramid door: a huge carved sandstone door set into the sloping block face of a pyramid, a gold sun above it, blue painted trim and two small stone steps", "structure,building,entrance,pyramid", 5, HALL],
    ["small pyramid: a complete small sandstone pyramid of stepped blocks with a pale capstone and a dark square entrance at the foot", "structure,building,pyramid", 5, HALL],
  ],
  [
    ["sun disc: a big round polished gold disc with rays engraved round its rim, standing upright on a sandstone altar block", "structure,altar,temple,disc", 2.4, HALL],
    ["wall painting: a wide sandstone wall panel with a half-finished painting of a blue river, two reed boats and papyrus plants, one corner still bare stone, paint pots at its foot", "structure,temple,painting", 2.8, TOMB],
    ["lamp shrine: a small open stone shrine carved with lotus flowers, a lit clay oil lamp burning on its altar", "structure,light_piece,shrine,altar_piece,lamp", 2.8, TOMB],
    ["cat tomb: a painted stone tomb chest with a sitting golden cat statue with green eyes on top", "structure,tomb,cat_statue", 2.8, TOMB],
  ],
];

const EGYPT_TALL: PropRow[] = [
  ["lotus column: a tall round sandstone column painted with red, blue and green bands and an open lotus flower top", "tall,pillar,temple,column", 3.6, TOMB],
  ["papyrus column: a tall column carved like a bundle of papyrus stems, ochre and green with a closed bud top", "tall,pillar,temple,column", 3.6, TOMB],
  ["obelisk: a tall slim four-sided pale stone obelisk with a small gold pyramid tip and a few simple carved pictures of birds, suns and waves", "tall,pillar,obelisk", 4, HALL],
  ["standing king statue: a tall sandstone statue of a standing king with a striped headcloth, a pleated kilt and folded arms on a square base", "tall,pillar,temple,statue", 3.6, TOMB],
  ["date palm pair: two tall date palms growing from one clump with hanging bunches of dates", "tall,tree,palm", 4, HALL],
];

const EGYPT_GROUND: PropRow[] = [
  ["papyrus clump: a thick clump of green papyrus reeds with feathery round heads", "bush,foliage,reeds", 1.4, HALL],
  ["potted lotus: a wide painted clay bowl of blue and white lotus flowers with round green leaves", "bush,foliage,temple,lotus", 1.1, HALL],
  ["sandstone blocks: two cut sandstone building blocks with a third resting on top", "rock,blocks", 1.2, HALL],
  ["fallen column drum: a broken round piece of a painted column lying on its side", "rock,temple,column_piece", 1.1, TOMB],
  ["fallen stone head: a big worn stone head of a king with a striped headcloth, half sunk and tilted", "rock,temple,statue_piece", 1.4, TOMB],
  ["tall clay jars: three tall brown clay storage jars with pointed bases in a wooden rack", "container,jars,clay", 1.1, TOMB],
  ["painted jars: a pair of round white clay jars painted with blue lotus petals and lids", "container,jars,temple", 1, TOMB],
  ["scroll basket: a woven reed basket holding rolled papyrus scrolls", "container,temple,scrolls,papyrus", 0.9, TOMB],
  ["broken pottery: a few painted pottery shards and a small oil jug on the ground", "small,detail,pottery", 0.6, TOMB],
];

const EGYPT_INTERIOR: PropRow[] = [
  ["scribe table: a low wooden writing table with an open blank papyrus sheet, reed pens and red and black ink cakes", "furniture,temple,table,papyrus", 1.1, HALL],
  ["lion-foot chair: a wooden chair with carved lion feet, gold trim and a blue cushion", "furniture,temple,chair", 1.3, HALL],
  ["painted wall panel: a flat square wall panel painted with a border of blue and gold lotus flowers round a red sun", "wall,temple,panel", 1.6, TOMB],
  ["woven reed hanging: a flat wall hanging of woven reeds with a zigzag band in red and blue", "wall,temple,mat", 1.6, HALL],
  ["bronze fire stand: a bronze three-legged stand with a wide bowl of glowing coals and low orange flames", "light,temple,brazier", 1.8, TOMB],
  ["tall oil lamp: a slim lotus-shaped limestone lamp stand with a small warm flame", "light,temple,lamp", 1.7, TOMB],
  ["lotus pool: a small rectangular stone-edged pool of blue water with floating lotus flowers and leaves", "water,temple,pool", 1.2, HALL],
  ["picture tablet: a rounded-top standing stone tablet with a simple carved sun, a bird and wavy water lines", "sign,temple,tablet,stone", 1.4, TOMB],
];

const VILLAGE = "temple,village";
const CASTLE = "temple,castle";
const HOME = "temple,village,castle";
const PASS = "autumn_woods,mountain,forest";

const JAPAN_PLACES: PropRow[][] = [
  [
    ["thatched house: an old Japanese farmhouse with a steep thick thatched roof, dark timber walls, white paper sliding doors and a raised wooden porch", "structure,building,village,house", 3.4, VILLAGE],
    ["tiled house: a small Japanese town house with a grey curved tile roof, white plaster and dark timber walls, a slatted wooden window and a plain indigo cloth over the doorway", "structure,building,village,house", 3.2, VILLAGE],
  ],
  [
    ["open forge: a Japanese village smithy, an open-fronted timber shed with a tiled roof, a glowing clay forge, an anvil block, a water trough and hanging tools", "structure,building,village,forge,smithy", 4.6, VILLAGE],
    ["stone cellar: a low Japanese storehouse with thick white plaster walls on a fitted stone base, a grey tile roof and a heavy half-open dark cellar door with steps leading down", "structure,building,castle,cellar,storehouse", 4.2, HOME],
  ],
  [
    ["torii shrine: a red wooden torii gate in front of a tiny wooden shrine with a mossy roof, two small stone fox statues and a straw rope", "structure,building,village,shrine,torii", 4.4, HOME],
    ["tea stall: a small open Japanese roadside tea stall with a straw roof, a red cloth bench, a steaming kettle and a paper lantern", "structure,building,village,stall,tea", 3.6, VILLAGE],
  ],
  [
    ["castle gate: a massive closed Japanese castle gate of black timber with iron studs and bands under a grey tile roof, set between short fitted stone walls", "structure,building,castle,gate", 5, CASTLE],
    ["castle keep: a three-storey Japanese castle keep with white walls, dark timber and layered grey curved tile roofs on a sloping fitted stone base", "structure,building,castle,keep,tower", 5, CASTLE],
  ],
  [
    ["gravel courtyard: a small raked gravel garden courtyard with three dark rocks, a bare red maple and a low bamboo fence behind", "structure,castle,courtyard,garden", 3.4, CASTLE],
    ["castle wall: a section of Japanese castle wall, white plaster with a small tile roof along the top on a base of fitted grey stones", "structure,castle,wall_piece", 3, CASTLE],
  ],
];

const JAPAN_BRIDGES: PropRow[] = [
  ["plank bridge: a narrow wooden plank bridge with thin posts and red rope rails, seen from the side", "structure,bridge,plank,rope", 1.8, PASS],
  ["arched bridge: a high arched timber footbridge with mossy posts and railings, seen from the side", "structure,bridge,arched,timber", 2.4, PASS],
  ["rope bridge: a long sagging rope and plank bridge hung between two pairs of thick wooden posts, seen from the side", "structure,bridge,rope,plank", 2, PASS],
];

const JAPAN_TREES: PropRow[] = [
  ["japanese red maple: a graceful red maple tree with a slim twisting trunk and layered crimson leaves", "tall,tree,village,maple", 4, `${VILLAGE},${PASS}`],
  ["black pine: an old Japanese pine with a leaning crooked trunk and flat cloud-like pads of dark green needles", "tall,tree,village,pine", 4, `${VILLAGE},${PASS}`],
  ["bamboo grove: a tight clump of tall green bamboo stems with narrow leaves", "tall,tree,village,bamboo", 4, `${VILLAGE},${PASS}`],
  ["lantern post: a tall wooden post with a hanging white paper lantern glowing softly", "light,village,lantern,post", 2.6, `${VILLAGE},${PASS}`],
];

const JAPAN_HALL: PropRow[] = [
  ["cypress pillar: a tall square dark timber pillar with black iron fittings on a round stone foot", "tall,pillar,castle,timber", 3.4, CASTLE],
  ["armour stand: a suit of black lacquered Japanese armour with red cords and a plain helmet on a wooden stand", "tall,castle,armour_stand", 2.2, CASTLE],
  ["spear rack: an upright wooden rack holding four long spears with leather blade covers", "tall,castle,rack", 2.6, CASTLE],
  ["tall candle stand: a slim black iron candle stand with one thick lit candle and a paper wind shade", "light,castle,candle,stand", 2, CASTLE],
  ["maple banner: a tall narrow dark blue cloth banner with one white maple leaf crest on a bamboo pole in a wooden foot", "tall,castle,banner", 3.2, CASTLE],
];

const JAPAN_GROUND: PropRow[] = [
  ["azalea bush: a round clipped azalea bush with pink flowers", "bush,foliage,village,azalea", 1.2, `${VILLAGE},${PASS}`],
  ["maple sapling: a small young maple bush with bright red leaves", "bush,foliage,village,maple", 1.4, `${VILLAGE},${PASS}`],
  ["garden rocks: three mossy grey garden rocks of different heights", "rock,village,stones", 1.2, `${HOME},${PASS}`],
  ["maple leaf drift: a low scattered heap of fallen red and gold maple leaves", "small,detail,village,leaves", 0.5, `${HOME},${PASS}`],
  ["straw rice bales: three round straw rice bales tied with rope and stacked in a small pile", "container,village,rice,bales", 1.2, HOME],
  ["straw-wrapped barrels: two wooden barrels wrapped in woven straw and rope, plain and unmarked", "container,castle,barrels", 1.2, HOME],
  ["bucket and ladle: a small wooden water bucket with a bamboo ladle resting on it", "small,detail,village,bucket", 0.7, HOME],
  ["stone garden lantern: a grey stone garden lantern with a wide curved cap and a warm light glowing inside", "light,village,lantern,stone", 1.8, `${HOME},${PASS}`],
  ["paper floor lantern: a square floor lantern of white paper in a black wooden frame glowing softly", "light,castle,lantern,paper", 1.3, HOME],
];

const JAPAN_INTERIOR: PropRow[] = [
  ["low tea table: a low dark lacquered table with a clay teapot, two cups and a flat cushion on each side", "furniture,castle,table,tea", 0.9, HOME],
  ["folding screen: a wide six-panel gold folding screen painted with a pine branch and cranes", "furniture,castle,screen", 1.8, HOME],
  ["tatami seat: a raised square of two green straw tatami mats with a dark red cushion and an armrest", "furniture,castle,tatami,seat", 0.9, HOME],
  ["sunken hearth: a square wooden floor hearth with glowing embers and an iron kettle hanging from a bamboo hook", "furniture,village,hearth,kettle", 1.7, HOME],
  ["hanging scroll: a tall narrow hanging wall scroll with an ink painting of a misty mountain and a pine, no writing", "wall,castle,scroll,picture", 1.7, HOME],
  ["wall sword rack: a dark wooden wall rack holding two sheathed curved swords, one above the other", "wall,castle,rack", 1.2, HOME],
  ["village well: a round stone well with a small wooden roof, a rope and a wooden bucket", "water,village,well", 2, HOME],
  ["picture signboard: a small wooden signboard with a little roof on a post, painted with a simple red torii gate picture, no writing", "sign,village,board", 1.5, `${HOME},${PASS}`],
];

const LIT = /flame|glow|\blit\b|lantern|ember|candle/;

function propEntry(uid: Uid, c: CultureDef, [entry, r, tiles, biomes]: PropRow): Entry {
  const { name, desc } = splitEntry(entry);
  const own = csv(r).filter((x) => x !== "wall_piece" && !x.endsWith("_piece"));
  const roles = own.filter((x) => !["village", "castle", "temple"].includes(x));
  const lit = roles.includes("light") || LIT.test(desc);
  const large = roles.some((x) => ["structure", "boat", "stage"].includes(x));
  const solid = large ? { w: 0.85, h: 0.5 } : roles.includes("tall") ? { w: 0.3, h: 0.15 } : /rock|container|furniture|throne/.test(r) ? { w: 0.8, h: 0.55 } : undefined;
  return {
    id: uid(["prop", c.code, slug(name)].filter(Boolean).join("_")), kind: "prop", name: title(name), desc: sentence(desc),
    tags: makeTags([[...words(name)], c.words, own.filter((x) => !x.includes("_")), colorsIn(desc), words(desc).slice(0, 5)]),
    biomes: [...new Set(csv(biomes))], roles: [...new Set([...roles, c.role])].filter(Boolean), tiles, facing: "front",
    ...(lit ? { light: { r: roles.includes("light") ? 3 : 2, color: "#ffd27a" } } : {}),
    ...(solid ? { solid } : {}), maxSize: large ? 640 : 448,
  };
}

const PLAIN = "Every carving is a simple picture; no letters, no writing, no numbers, no logos. No people.";
const LARGE = "Each is a set piece drawn complete and no wider than two fifths of the image, seen from the front with a slight downward tilt, with a broad empty transparent gap between them and an empty margin at every image edge.";

const jobId = (c: CultureDef, id: string): string => ["cul", c.code || "any", id].join("_");

function props(uid: Uid, c: CultureDef, id: string, rows: PropRow[], cols: number, nrows: number, extra = ""): Job {
  return {
    id: jobId(c, id), group: jobId(c, "props"), slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({ what: `${c.people} game set pieces`, cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc), extra: `${extra} ${PLAIN}`.trim() }),
    entries: rows.map((x) => propEntry(uid, c, x)),
  };
}

interface Stateful {
  type: string;
  name: string;
  states: [AnimName, AnimName];
  a: string;
  b: string;
  tiles: number;
  light?: string;
  pivot?: PivotMode;
}

const EGYPT_DOORS: Stateful[] = [
  { type: "door", name: "sandstone sun door", states: ["closed", "open"], tiles: 2, a: "a closed door of pale carved sandstone in a sandstone frame with a gold sun and blue trim", b: "the same sandstone frame with the stone door slid up out of sight, showing a dark passage" },
  { type: "door", name: "black jackal door", states: ["closed", "open"], tiles: 2, a: "a closed door of polished black stone with a gold jackal head carved on it, in a black and gold frame", b: "the same black and gold frame with the door slid up out of sight, showing a dark passage" },
  { type: "door", name: "golden sun gate door", states: ["closed", "open"], tiles: 2.2, a: "a closed tall double door of gold with sun rays carved across both leaves in a sandstone frame", b: "the same frame with both golden leaves swung wide open and warm light inside" },
  { type: "chest", name: "scarab chest", states: ["closed", "open"], tiles: 1, a: "a closed small wooden chest with gold bands and a blue scarab beetle on the lid", b: "the same wooden scarab chest with its lid wide open and gold shining inside" },
];
const EGYPT_THINGS: Stateful[] = [
  { type: "chest", name: "jackal chest", states: ["closed", "open"], tiles: 1, a: "a closed dark stone chest with a black and gold jackal head on the lid", b: "the same dark stone chest with its lid tipped open and gold shining inside" },
  { type: "torch", name: "bronze tomb torch", states: ["off", "on"], tiles: 1.6, light: "#ffb050", a: "an unlit torch in a tall bronze floor holder shaped like a lotus stem", b: "the same bronze holder with the torch burning bright orange" },
  { type: "switch", name: "carved stone lever", states: ["off", "on"], tiles: 1, a: "a stone lever on a carved sandstone block with a painted wave picture, tilted left", b: "the same lever on the same block tilted right, the wave picture shining blue" },
  { type: "checkpoint", name: "sun shrine checkpoint", states: ["off", "on"], tiles: 1.8, light: "#ffd070", a: "a small sandstone pillar shrine holding a dull grey sun disc", b: "the same small pillar shrine with its sun disc shining gold" },
];
const JAPAN_THINGS: Stateful[] = [
  { type: "chest", name: "lacquered chest", states: ["closed", "open"], tiles: 1, a: "a closed dark lacquered Japanese wooden chest with iron bands and a red cord", b: "the same lacquered chest with its lid open and gold coins inside" },
  { type: "door", name: "castle gate door", states: ["closed", "open"], tiles: 2.2, a: "a closed black timber double gate with iron studs and one plain round red disc crest in a dark timber frame with a small tile roof", b: "the same frame with both black gate leaves swung wide open, showing a dark passage" },
  { type: "checkpoint", name: "stone lantern checkpoint", states: ["off", "on"], tiles: 1.8, light: "#ffd070", a: "an unlit grey stone garden lantern with a curved cap and a dark window", b: "the same grey stone lantern lit, warm golden light in its window" },
  { type: "switch", name: "timber gate lever", states: ["off", "on"], tiles: 1, a: "a dark timber lever with a red cord on a fitted stone block, tilted left", b: "the same lever on the same block tilted right" },
];

function objects(c: CultureDef, id: string, rows: Stateful[], biomes: string[]): Job {
  return {
    id: `cul_${c.code}_${id}`, group: `cul_${c.code}_objects`, slice: false, type: "states", model: SUN, size: "1536x1024", quality: "medium", cols: rows.length, rows: 2,
    prompt: `${statePrompt({ what: `${c.people} game objects`, items: rows.map((o) => ({ a: o.a, b: o.b })) })} ${PLAIN}`,
    entries: rows.map((o): Entry => ({
      id: `obj_${o.type}_${c.code}_${slug(o.name)}`, kind: "prop", name: title(o.name), desc: sentence(o.a),
      tags: makeTags([[...words(o.name)], c.words, [o.type, "object", "interactive"], colorsIn(o.a), words(o.a).slice(0, 5), o.states]),
      biomes, roles: ["object", o.type, c.role], tiles: o.tiles, facing: "front", states: o.states, pivot: o.pivot ?? "bottom",
      ...(o.light ? { light: { r: 3, color: o.light } } : {}), ...(/door|chest/.test(o.type) ? { solid: { w: 0.9, h: 0.8 } } : {}),
    })),
  };
}

const EGYPT_PEOPLE: [CharacterDef, boolean][] = [
  [{ id: "chr_egy_child_scribe", name: "Child Scribe", subject: "a child scribe of ancient Egypt with warm brown skin, a straight black chin-length bob, a blue headband, a white linen tunic with a blue sash and sandals, holding a reed pen in one hand and a rolled papyrus scroll in the other", themes: ["egyptian", "young", "scribe", "papyrus", "linen"], roles: ["humanoid", "child"] }, false],
  [{ id: "npc_egy_old_scholar", name: "Old Scholar", subject: "an old man scholar of ancient Egypt with brown skin, a short grey beard, a long pleated white linen robe, a wide blue bead collar, a wooden staff and papyrus scrolls under one arm", themes: ["egyptian", "scholar", "teacher", "linen"], roles: ["humanoid"] }, true],
  [{ id: "npc_egy_girl_painter", name: "Girl Painter", subject: "a young girl painter of ancient Egypt with brown skin, short black hair, a plain ochre linen dress, blue paint on her hands and a paintbrush in one hand", themes: ["egyptian", "painter", "apprentice", "ochre"], roles: ["humanoid", "child"] }, true],
  [{ id: "npc_egy_statue_keeper", name: "Sandstone Keeper", subject: "a tall living statue of ancient Egypt cut entirely from one block of pale cracked sandstone, bare stone all over with visible chisel marks, a calm carved king face, a carved headcloth, a flat golden sun disc as a crown, a carved pleated robe, folded arms and softly shining amber eyes", themes: ["egyptian", "statue", "stone", "sun", "keeper"], roles: ["construct"] }, true],
];
const JAPAN_PEOPLE: [CharacterDef, boolean][] = [
  [{ id: "npc_jpn_elder", name: "Village Elder in Indigo", subject: "an elderly man of old Japan with a grey topknot, a thin grey beard, a faded indigo robe, straw sandals and a wooden cane, stooping a little, both dark eyes open and friendly in every pose", themes: ["japanese", "elder", "topknot", "indigo", "village"], roles: ["humanoid"] }, true],
  [{ id: "npc_jpn_smith", name: "Woman Blacksmith", subject: "a broad strong woman blacksmith of old Japan with a cloth tied round her hair, rolled-up sleeves, a soot-stained leather apron over a dark work kimono and a hammer in one hand", themes: ["japanese", "smith", "blacksmith", "forge", "village"], roles: ["humanoid", "merchant"] }, true],
  [{ id: "npc_jpn_kimono_woman", name: "Woman in a Lavender Kimono", subject: "a small older woman of old Japan with grey-streaked hair in a bun, a lavender kimono with a purple sash and a folded paper letter in her hands", themes: ["japanese", "kimono", "lavender", "letter", "village"], roles: ["humanoid"] }, true],
  [{ id: "npc_jpn_young_man", name: "Young Man in a Red Headband", subject: "a lean young man of old Japan with messy black hair, a red headband, a torn brown jacket over grey trousers and a short sheathed sword at his belt", themes: ["japanese", "ragged", "headband", "bandit"], roles: ["humanoid"] }, true],
];

const EVERYDAY_PEOPLE: CharacterDef[] = [
  { id: "npc_jpn_market_woman", name: "Market Woman in a Striped Apron", subject: "a round cheerful grown woman who keeps a market stall in a Japanese fishing village, dark hair under a green headscarf, rosy cheeks, a blue and white striped apron over a plain brown work kimono with rolled sleeves, straw sandals and empty hands, both eyes open and friendly in every pose", themes: ["japanese", "market", "vendor", "stallkeeper", "apron", "headscarf", "village"], roles: ["humanoid", "merchant"] },
  { id: "npc_jpn_noodle_cook", name: "Old Noodle Cook", subject: "an old man who cooks at a Japanese noodle stall, a short grey moustache, a plain white cloth headband, a dark blue apron over a light grey work jacket with rolled sleeves, a small white towel over one shoulder, sandals and empty hands, both eyes open and friendly in every pose", themes: ["japanese", "cook", "noodles", "stallkeeper", "apron", "headband", "village"], roles: ["humanoid", "merchant"] },
];

const EGYPT_BIOMES = ["desert", "ruins", "temple", "crypt"];
const JAPAN_BIOMES = ["temple", "village", "castle", "autumn_woods", "mountain"];

function person(uid: Uid, c: CultureDef, def: CharacterDef, npc: boolean): Job {
  const job = characterJob({ ...def, id: uid(def.id) }, npc);
  const e = job.entries[0]!;
  return {
    ...job, id: `cul_${def.id.replace(/^(chr|npc)_/, "")}`, group: `cul_${c.code}_people`,
    entries: [{ ...e, tags: makeTags([[...words(def.name)], [npc ? "npc" : "hero", "chibi"], c.words, def.themes, def.roles, colorsIn(def.subject), words(def.subject).slice(0, 5)]), biomes: c === EGYPT ? EGYPT_BIOMES : JAPAN_BIOMES, roles: [...e.roles, c.role] }],
  };
}

interface Foe {
  id: string;
  name: string;
  subject: string;
  archetypes: string[];
  roles: string[];
  tiles: number;
}

const EGYPT_FOES: Foe[] = [
  { id: "stone_jackal", name: "Jackal Statue", subject: "a living black stone jackal statue with gold trim, tall pointed ears, a gold collar and faintly shining amber eyes, on four legs", archetypes: ["guard", "charger"], roles: ["construct", "statue"], tiles: 1.4 },
  { id: "wall_mask", name: "Stone Mask", subject: "a plain upright sandstone wall slab with the big carved face of an ancient Egyptian king on it, striped blue and gold headcloth, wide painted eyes and a round open mouth, only the slab and its face, without arms, legs or a body", archetypes: ["turret", "shooter"], roles: ["construct", "statue"], tiles: 1.2 },
  { id: "painted_eye", name: "Painted Eye", subject: "a low rounded sandstone slab with one large painted ancient Egyptian eye on it, thick blue and black outline, a gold rim and a small curled line under the eye, only the slab and its eye, without arms, legs, mouth or a body", archetypes: ["sniper", "turret"], roles: ["construct", "statue"], tiles: 1.2 },
];
const JAPAN_FOES: Foe[] = [
  { id: "bandit_swordsman", name: "Bandit Swordsman", subject: "a ragged unshaven man bandit of old Japan in torn brown robes with a grey headband, straw sandals and a short curved sword", archetypes: ["chaser", "ambusher", "walker"], roles: ["humanoid", "melee"], tiles: 1.4 },
  { id: "bandit_archer", name: "Bandit Longbowman", subject: "a lean man bandit archer of old Japan in a dark green cloak with a cloth over his mouth, a tall longbow and a quiver on his back, crisp clean edges on an empty background", archetypes: ["shooter", "sniper"], roles: ["humanoid", "ranged"], tiles: 1.4 },
  { id: "bandit_spearman", name: "Bandit Spearman", subject: "a man bandit of old Japan in simple grey plate armour over dark robes with a black cone hat, straw sandals and a long spear with a red tassel", archetypes: ["charger", "chaser"], roles: ["humanoid", "melee"], tiles: 1.4 },
  { id: "armoured_captain", name: "Armoured Captain", subject: "a broad man warrior of old Japan in dark red lacquered plate armour with a horned helmet, a red sash and a heavy curved sword held in both hands", archetypes: ["guard", "shielded", "brute"], roles: ["humanoid", "melee"], tiles: 1.6 },
  { id: "shield_guard", name: "Shield Guard", subject: "a stocky man castle guard of old Japan in dark plate armour and a round iron helmet, a large flat wooden standing shield with one plain black disc on it held in front of him and a short spear", archetypes: ["shielded", "guard"], roles: ["humanoid", "melee"], tiles: 1.4 },
  { id: "pot_thrower", name: "Clay Pot Thrower", subject: "a man bandit of old Japan in a patched dark blue work jacket with an orange scarf, soot on his cheeks, a cloth sack on his back and a small round clay pot in his raised hand", archetypes: ["lobber"], roles: ["humanoid", "ranged"], tiles: 1.4 },
];

function foe(uid: Uid, c: CultureDef, f: Foe): Job {
  const human = f.roles.includes("humanoid");
  return {
    id: `cul_${c.code}_${f.id}`, group: `cul_${c.code}_foes`, slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: posePrompt({ subject: `${f.subject}, a game enemy, ${human ? "stern but not scary, plain period clothes" : "eerie but storybook-friendly"}, no lettering`, cols: 3, rows: 2, poses: ENEMY_POSES, scale: human ? undefined : "compact chunky proportions" }),
    anims: ANIM_ENEMY, height: 300,
    entries: [{
      id: uid(`enm_${c.code}_${f.id}`), kind: "enemy", name: f.name, desc: `An enemy, ${f.subject}; suits the ${f.archetypes.join(", ")} archetypes.`,
      tags: makeTags([[...words(f.name)], ["enemy"], c.words, f.archetypes, colorsIn(f.subject), words(f.subject).slice(0, 6)]),
      biomes: c === EGYPT ? EGYPT_BIOMES : c === SAVANNA ? SAVANNA_BIOMES : JAPAN_BIOMES, roles: [...f.roles, ...f.archetypes, c.role], tiles: f.tiles, facing: "right",
    }],
  };
}

const LORD = "a tall man bandit lord of old Japan with a grey beard and a topknot, black lacquered plate armour with a red maple leaf crest on the chest, a long worn dark cloak and a long curved katana held in his right hand";
const LORD_PATTERNS = ["dash_combo", "sweep_melee", "charge", "teleport_strike"];

function lordJob(uid: Uid): Job {
  return {
    id: "cul_jpn_bandit_lord", group: "cul_jpn_foes", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "high", cols: 2, rows: 2,
    prompt: posePrompt({ subject: `${LORD}, a huge imposing boss with a striking silhouette, no lettering`, cols: 2, rows: 2, poses: BOSS_POSES, scale: "massive heavy proportions, menacing but storybook-friendly" }),
    anims: ANIM_BOSS, height: 600,
    entries: [{
      id: uid("bos_jpn_bandit_lord"), kind: "boss", name: "Katana Bandit Lord", desc: `A boss, ${LORD}; suits ${LORD_PATTERNS.join(", ")} attack patterns.`,
      tags: makeTags([[...words("Katana Bandit Lord")], ["boss"], JAPAN.words, ["samurai", "armour", "beard", "cloak"], LORD_PATTERNS, colorsIn(LORD)]),
      biomes: JAPAN_BIOMES, roles: ["boss", "humanoid", "melee", ...LORD_PATTERNS, JAPAN.role], tiles: 3.2, facing: "right",
    }],
  };
}

const EGYPT_ITEMS: [string, string][] = [
  ["golden scarab: a golden scarab beetle amulet with spread shiny wings and tiny blue gem eyes", "collectible,quest,amulet"],
  ["clay oil lamp: a small clay oil lamp with a curved spout, a bronze handle and a warm yellow flame", "ability,light,lamp"],
  ["cat bell: a small gold bell on a red cord with an engraved cat face", "ability,bell"],
  ["blue paint pot: a small clay pot of bright blue paint with a brush resting across it and blue drips", "quest,paint,pot"],
  ["jackal key: a bronze key with a jackal head as its handle and green patina", "key,jackal"],
  ["dates on linen: three brown dates on a small folded linen cloth", "heal,food,dates"],
  ["papyrus scroll: a rolled papyrus scroll tied with a blue ribbon", "quest,note,scroll"],
  ["sun amulet: a round gold sun amulet with short rays on a string of blue beads", "upgrade,collectible,amulet"],
];
const JAPAN_ITEMS: [string, string][] = [
  ["string of square-holed coins: a loop of cord strung with small round copper coins with square holes", "currency,coins,money"],
  ["bridge seal: a red wax seal stamped with a maple leaf on a small wooden tag with a cord", "quest,seal,maple"],
  ["lacquered bracer: a black lacquered forearm guard with a red maple leaf pattern and cords", "ability,bracer,armour"],
  ["corded chest armour: a dark iron chest plate made of rows of small plates joined by red cord", "upgrade,armor,armour"],
  ["small stone lantern: a small carved grey stone lantern with a warm yellow light in its window", "ability,quest,lantern"],
  ["tied paper letter: a folded cream paper letter tied with a thin red string, no writing", "quest,note,letter"],
  ["silk charm bag: a small red silk charm bag with a gold knot, no writing", "upgrade,collectible,charm"],
  ["maple candy: a piece of clear amber candy shaped like a maple leaf", "heal,food,candy"],
];

function icons(uid: Uid, c: CultureDef, rows: [string, string][], id = "icons", cols = 4, nrows = 2): Job {
  return {
    id: jobId(c, id), group: jobId(c, "items"), slice: false, type: "sheet", model: FLARE, size: nrows === 1 ? "1536x1024" : "1024x1024", quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({ what: "game item icons", cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc), view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view. No lettering, no numbers, no logos." }),
    entries: rows.map(([entry, r]): Entry => {
      const { name, desc } = splitEntry(entry);
      const rs = csv(r);
      return {
        id: uid(["itm", c.code, slug(name)].filter(Boolean).join("_")), kind: "item", name: title(name), desc: `${sentence(desc).slice(0, -1)}, an item icon for a ${rs[0]} item.`,
        tags: makeTags([[...words(name)], ["item", "icon"], rs, c.words, colorsIn(desc), words(desc).slice(0, 5)]),
        biomes: [], roles: [...new Set([rs[0]!, "item", ...rs.slice(1), c.role])].filter(Boolean), tiles: 0.6, facing: "none",
        ...(LIT.test(desc) ? { light: { r: 1, color: "#ffd27a" } } : {}),
      };
    }),
  };
}

const EVERYDAY_PLACES: PropRow[] = [
  ["ramen stall: a small open wooden Japanese noodle stall with a plain red cloth awning, a short plain dark blue curtain, two round glowing paper lanterns, a big steaming broth pot behind the counter and three wooden stools in front", "structure,building,village,stall,ramen,noodle", 3.6, VILLAGE],
  ["festival stage: a small low empty wooden festival stage with two steps at the front, a light timber frame above it, plain red and gold cloth hangings and strings of round glowing paper lanterns", "village,stage,festival", 3.4, VILLAGE],
];
const EVERYDAY_LANTERN: Stateful[] = [
  { type: "torch", name: "paper lantern", states: ["off", "on"], tiles: 1.5, light: "#ffb050", a: "an unlit round red paper lantern with a gold tassel, dull and dark, hanging from a short curved arm on a wooden pole with a small wooden foot", b: "the same paper lantern on the same pole and foot, lit from inside and shining warm orange" },
];

const ANY_PLACES: PropRow[] = [
  ["fishing boat: a small whole wooden fishing boat seen from its side, a sound blue painted hull with a white rim, a short mast with a rolled-up pale sail, a folded net inside and a mooring rope tied to a short wooden post beside it, no holes, no water", "boat,fishing", 3, "beach,harbor"],
  ["ice throne: a tall throne cut from clear pale blue ice with sharp icicle points along its high back and a little snow on the arms", "throne,ice", 2, "snow"],
  ["root throne: a throne grown from thick twisted brown tree roots with green moss on the seat, small ferns and two little mushrooms", "throne,roots,moss", 2, "forest,autumn_woods,swamp,jungle"],
  ["coral throne: a throne grown from branching pink and orange coral with a big pale scallop shell as its back and a few pearls", "throne,coral", 2, "underwater"],
];

const ANY_ITEMS: [string, string][][] = [
  [
    ["wicker basket: an empty round woven wicker basket with two small side handles, straw coloured, nothing inside", "ability,quest,container"],
    ["iron stove: a small black cast iron stove on four short legs with a round chimney pipe and a red glow behind its little door, clean and dry", "quest,stove"],
    ["green kelp: a tied bundle of long glossy dark green kelp ribbons", "quest,material,seaweed"],
    ["brown egg: one single plain light brown hen's egg with faint speckles, standing upright, no nest", "quest,egg"],
    ["pair of oars: two long plain wooden oars crossed over each other", "ability,quest,rowing"],
    ["pocket watch: a round silver pocket watch with a short chain, a plain white face with simple tick marks only and two thin hands", "quest,clock"],
    ["spectacles: a pair of round thin gold-rimmed reading spectacles with clear lenses, open", "quest,glasses,eyeglasses"],
    ["animal pelt: a soft folded thick brown fur pelt tied once with a cord, only fur, no head and no paws", "material,quest,fur"],
  ],
  [
    ["yellow sand: a small smooth heap of pale yellow sand", "material,quest"],
    ["ramen bowl: a deep red and black bowl of noodles in clear broth with a halved boiled egg, green onion rings and a sheet of dark seaweed, a pair of chopsticks resting across the rim", "heal,ramen,noodles,soup"],
    ["cooking pot: a round black iron cooking pot with two side handles and its lid on", "quest,ability,kitchen"],
    ["fishing net: a neatly folded brown rope fishing net with four round cork floats", "ability,quest,fishing"],
    ["paper lantern: a round glowing orange paper lantern hanging from the end of a short wooden carrying stick", "ability,quest,light,east_asian"],
  ],
];

const EGYPT_ANIMALS: [string, string, string[], number][] = [
  ["temple cat", "a small slim grey cat with green eyes, a white chest, a thin plain gold collar and a curled tail", ["pet", "cat", "mammal"], 0.8],
  ["sacred ibis", "a white ibis bird with a black head, a long curved black beak and thin black legs", ["prey", "bird", "ibis"], 0.9],
];

function animals(uid: Uid): Job {
  return {
    id: "cul_egy_animals", group: "cul_egy_animals", slice: false, type: "sheet", model: SUN, size: "1024x1024", quality: "medium", cols: 2, rows: 1,
    prompt: sheetPrompt({ what: "animals", cols: 2, rows: 1, items: EGYPT_ANIMALS.map((x) => x[1]), view: "Each a single whole animal from nose to tail, in a plain side view facing right, standing calmly, gentle and storybook-friendly, drawn at a similar size, consistent style.", extra: "No ground, no lettering." }),
    entries: EGYPT_ANIMALS.map(([name, subject, rs, tiles]): Entry => ({
      id: uid(`crt_egy_${slug(name)}`), kind: "creature" as AssetKind, name: title(name), desc: `Animal: ${subject}, side view facing right.`,
      tags: makeTags([[...words(name)], ["animal", "creature"], rs, EGYPT.words, colorsIn(subject), words(subject).slice(0, 5)]),
      biomes: EGYPT_BIOMES, roles: ["animal", "creature", ...rs, EGYPT.role], tiles, facing: "right",
    })),
  };
}

const EGYPT_BACKDROPS: Record<"far" | "mid" | "near", string> = {
  far: "three distant pale pyramids grouped in the middle behind low sand dunes and a thin line of palms, only low dunes at the left and right edges",
  mid: "one sandstone temple gateway with sloping sides in the middle, rows of lotus columns and two obelisks, only a low plain sandstone wall at the left and right edges, crisp clean edges against the empty background",
  near: "two painted sandstone columns near the middle, papyrus reeds and broken stone blocks, only low reeds and stones at the left and right edges",
};

function backdrops(): Job[] {
  return (["far", "mid", "near"] as const).map((depth): Job => ({
    id: `cul_egy_bg_${depth}`, group: "cul_egy_backdrops", slice: false, type: "backdrop", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
    prompt: backdropPrompt(EGYPT_BACKDROPS[depth], depth),
    entries: [{
      id: `bg_egy_${depth}`, kind: "backdrop", name: title(`egyptian ${depth} layer`), desc: `${title(depth)} parallax layer of ancient Egypt: ${EGYPT_BACKDROPS[depth]}.`,
      tags: makeTags([["backdrop", "parallax", depth], EGYPT.words, words(EGYPT_BACKDROPS[depth]).slice(0, 6), ["silhouette"]]),
      biomes: ["desert"], roles: [depth, "backdrop", EGYPT.role], tiles: depth === "far" ? 8 : depth === "mid" ? 7 : 6, facing: "none",
    }],
  }));
}

const CASTLE_TEX: ["floor" | "wall", string, "top" | "front"][] = [
  ["floor", "polished dark brown wooden floor boards laid in long straight rows with thin joints", "top"],
  ["wall", "fitted dark grey castle stones of uneven sizes, closely joined without mortar", "front"],
];

const textures = (): Job[] => CASTLE_TEX.map(([part, subject, view]) => textureJob(`cul_jpn_tex_castle_${part}`, "cul_jpn_textures", {
  id: `tex_jpn_castle_${part}`, kind: "texture", name: title(`japanese castle ${part}`), desc: `Seamless ${part} texture for an old Japanese castle: ${subject}.`,
  tags: makeTags([[part, "texture", "seamless", "castle"], JAPAN.words, colorsIn(subject), words(subject).slice(0, 5)]),
  biomes: ["castle"], roles: [part, "terrain", JAPAN.role], tiles: 1, facing: "none",
}, subject, view));

const SAVANNA_BIOMES = ["meadow", "forest", "farm", "swamp", "mountain", "desert"];
const PLAINS = SAVANNA_BIOMES.join(",");

const SAVANNA_ANIMALS: [name: string, subject: string, roles: string, tiles: number, own?: string][][] = [
  [
    ["lion", "a strong adult male lion with a thick dark golden mane, short tawny fur, a long tail with a dark tuft and a calm closed mouth", "prey,cat,lion,feline", 1.3],
    ["elephant", "a big grown grey African elephant with very large ears, two short pale tusks, a long trunk hanging down and thick round legs", "herd,elephant,tusks", 2.8],
  ],
  [
    ["giraffe", "a very tall giraffe with a very long upright neck, long thin legs, cream fur with brown patches and two small horns", "herd,prey,giraffe", 3.6],
    ["crowned eagle", "a large brown eagle standing upright with folded wings, a small feather crest on its head, a barred cream chest, a hooked yellow beak and strong yellow feet", "prey,bird,eagle", 0.9, "mountain,meadow,forest,desert,sky_islands"],
  ],
  [
    ["white rhino", "a heavy pale grey-white rhinoceros with a long front horn and a shorter one behind it, a wide square mouth, a low head and thick short legs", "herd,prey,rhino,rhinoceros,horns", 1.7],
    ["hippo", "a very round heavy grey-brown hippopotamus with a huge blunt nose, tiny ears, pink cheeks, a closed mouth and very short legs", "herd,hippo,hippopotamus", 1.4],
  ],
  [
    ["zebra", "a zebra with clear black and white stripes over its whole body, a short upright striped mane and a tufted tail", "herd,prey,zebra", 1.5],
    ["gazelle", "a slim gazelle with a tan back, a black side stripe, a white belly, thin long legs and two ringed curved horns", "herd,prey,antelope,gazelle,horns", 1.2],
  ],
  [
    ["lioness", "a sleek adult female lion with no mane, short sandy fur, round ears and a long tail with a dark tuft", "prey,cat,lion,feline", 1.1],
    ["elephant calf", "a small young grey elephant calf with big floppy ears, a short trunk curled up, no tusks and red dust on its back", "herd,pet,elephant,young", 1.1],
  ],
];

const SAVANNA_FOES: Foe[] = [
  { id: "cape_buffalo", name: "Grumpy Buffalo", subject: "a big dark brown African buffalo on four legs with wide curved horns joined over its forehead, heavy shoulders and dusty hooves", archetypes: ["charger", "brute"], roles: ["animal", "quadruped", "buffalo"], tiles: 1.5 },
  { id: "leopard", name: "Spotted Leopard", subject: "a golden leopard with black spots on four legs, a low creeping body, green eyes and a long curved tail", archetypes: ["ambusher", "chaser"], roles: ["animal", "quadruped", "leopard"], tiles: 1.1 },
  { id: "baboon", name: "Cheeky Baboon", subject: "a grey-brown baboon on all fours with a bare pink face, a thick shoulder mane and a long arched tail", archetypes: ["swarm", "chaser", "walker"], roles: ["animal", "quadruped", "monkey", "baboon"], tiles: 1 },
];

const SAVANNA_TALL: PropRow[] = [
  ["baobab tree: a baobab tree with a hugely thick smooth grey-brown bottle-shaped trunk and a few short bare spreading branches with small tufts of green leaves on top", "tall,tree,baobab", 3.5, PLAINS],
  ["umbrella acacia: a flat-topped umbrella acacia tree with a slim forked trunk and a wide thin flat crown of dusty olive leaves", "tall,tree,acacia", 4, PLAINS],
  ["fever tree: a tall slim acacia with smooth yellow-green bark, open forked branches and small light airy flat leaf clouds", "tall,tree,acacia", 3.6, PLAINS],
  ["bare savanna tree: a leafless sun-bleached grey tree with a few crooked branches and one small round woven bird nest hanging from it", "tall,tree,dead", 3, PLAINS],
];

const SAVANNA_GROUND: PropRow[][] = [
  [
    ["tall golden grass: a thick clump of tall dry golden savanna grass with feathery seed heads leaning in the wind", "bush,foliage,grass", 1.18, PLAINS],
    ["thorn bush: a round tangled thorny savanna bush with thin grey twigs and tiny olive leaves", "bush,foliage", 1.2, PLAINS],
    ["dry shrub: a low wide dusty shrub, half green and half straw-coloured", "bush,foliage", 0.85, PLAINS],
    ["termite mound: a tall lumpy red-brown clay termite mound with several rounded points, only dry clay", "rock,mound,termite", 1.4, PLAINS],
    ["golden boulders: a small pile of smooth rounded golden-brown granite boulders with a tuft of dry grass at the foot", "rock,boulder", 1.07, PLAINS],
    ["red rock: one rough flat-topped block of red sandstone", "rock,boulder", 0.9, PLAINS],
    ["dry grass tufts: three small low tufts of short dry yellow grass", "small,grass", 0.5, PLAINS],
    ["fallen seed pods: a few curled brown acacia seed pods and two small round pebbles", "small,pods", 0.4, PLAINS],
    ["fallen acacia branch: a short dry broken branch with two long white thorns and a few dead leaves", "small,branch", 0.5, PLAINS],
  ],
  [
    ["camp lantern: a lit metal storm lantern with a warm yellow flame hanging from a short leaning wooden pole pushed into a small heap of stones", "light,lantern,camp", 1.7, PLAINS],
    ["ring campfire: a small burning campfire of crossed logs inside a ring of round stones", "light,campfire,camp", 1, PLAINS],
    ["safari crates: two stacked wooden camp crates with rope handles and a rolled khaki canvas strapped on top", "container,crate,camp", 1.1, PLAINS],
    ["water cans: two dented green metal water cans with handles standing side by side", "container,can,camp", 0.8, PLAINS],
    ["camp chair: a folding wooden camp chair with a khaki canvas seat and back", "furniture,chair,camp", 1.1, PLAINS],
    ["camp table: a small folding wooden camp table with two blue enamel mugs, a kettle and a pair of binoculars on it", "furniture,table,camp", 1.1, PLAINS],
    ["animal track signpost: a wooden post with one plain arrow board that shows a single carved lion paw print", "sign,signpost", 1.4, PLAINS],
    ["trail cairn: a small neat stack of flat red stones with one white painted stripe", "sign,marker,cairn", 1, PLAINS],
    ["waterside reeds: a clump of tall green and straw-coloured reeds at the edge of a little brown muddy water", "water,reeds", 1.15, PLAINS],
  ],
];

const SAVANNA_PLACES: PropRow[][] = [
  [
    ["round thatched hut: a small round hut with smooth earth-coloured mud walls, a low open wooden doorway and a wide pointed roof of golden dry grass thatch", "structure,building,hut,home", 3.8, PLAINS],
    ["safari camp tent: a big khaki canvas safari tent on wooden poles with its front flaps tied open, a cot and a lantern inside and a small canvas awning in front", "structure,building,tent,camp,safehouse", 3.4, PLAINS],
  ],
  [
    ["lion rock: a broad flat-topped outcrop of big smooth golden granite boulders piled on each other, dry golden grass round its foot, no animals", "structure,outcrop", 3.2, PLAINS],
    ["muddy waterhole: a wide low round pool of brown muddy water with a cracked earth rim, a few stones, hoof prints and short reeds, seen from slightly above, no animals", "structure,pool,waterhole,wallow,pond,mud", 1.8, PLAINS],
  ],
  [
    ["acacia grove: a close group of three tall flat-topped acacia trees of different heights with golden grass between their trunks", "structure,grove,acacia,trees", 4.8, PLAINS],
    ["eagle ledge: a high narrow stack of red rock with a flat jutting shelf at the top and a big round nest of sticks on the shelf, no bird", "structure,ledge,nest", 4, PLAINS],
  ],
  [
    ["camp shop stall: a simple wooden camp stall with a plain khaki and orange striped cloth awning, hanging tin pots, crates of water flasks and rolled blankets on its counter", "structure,building,shop,stall", 3.2, PLAINS],
    ["ranger stilt hut: a small wooden ranger hut on four wooden stilts with a ladder, a grass thatch roof, a railing and a thin radio mast on its roof", "structure,building,hut,post,hangout", 4.2, PLAINS],
  ],
];

const SAVANNA_BLIND: PropRow[] = [
  ["photo blind: a small low wooden wildlife hide of rough planks and woven dry reeds with a flat grass roof and one long narrow viewing slot across its front, empty and dark inside", "hide,blind", 2, PLAINS],
  ["canvas photo blind: a small low hide of olive canvas and leafy netting over a frame of sticks with one round camera opening in its front, empty and dark inside", "hide,blind", 1.8, PLAINS],
];

function savannaAnimals(uid: Uid): Job[] {
  return SAVANNA_ANIMALS.map((rows, i): Job => ({
    id: `cul_sav_animals_${i + 1}`, group: "cul_sav_animals", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: 2, rows: 1,
    prompt: sheetPrompt({ what: "animals", cols: 2, rows: 1, items: rows.map((x) => x[1]), view: "Each a single whole animal from nose to tail with true natural proportions, in a plain side view facing right, standing calmly on all its feet, gentle and storybook-friendly, each filling its own half of the image with a wide empty gap between them.", extra: "No ground, no grass, no lettering." }),
    entries: rows.map(([name, subject, r, tiles, own]): Entry => {
      const rs = csv(r);
      const everywhere = !!own;
      return {
        id: uid(`crt_${slug(name)}`), kind: "creature" as AssetKind, name: title(name), desc: `Animal: ${subject}, side view facing right.`,
        tags: makeTags([[...words(name)], ["animal", "creature"], rs, everywhere ? [] : ["savanna", "african"], colorsIn(subject), words(subject).slice(0, 5)]),
        biomes: own ? csv(own) : ["meadow", "desert", "forest", "swamp"], roles: [...new Set(["animal", "creature", ...rs, ...(everywhere ? [] : ["mammal", SAVANNA.role])])], tiles, facing: "right",
        ...(tiles > 2 ? { maxSize: 640 } : {}),
      };
    }),
  }));
}

const SAVANNA_TEX: [part: "floor" | "path" | "facade", name: string, subject: string, view: "top" | "facade", roles: string[], biomes: string[]][] = [
  ["floor", "savanna dry grass", "short dry golden-yellow savanna grass with small patches of bare light brown earth, evenly spread, no flowers and no green lawn", "top", [], ["meadow", "forest", "farm", "desert"]],
  ["path", "savanna earth track", "packed red-brown dusty earth with a few tiny pebbles and thin dry grass blades", "top", ["road"], SAVANNA_BIOMES],
  ["facade", "savanna mud wall", "a smooth hand-plastered earth-brown mud wall with a thin row of wooden pole ends above and one small square window opening with a simple wooden frame and a rolled reed blind", "facade", ["building", "storey", "hut", "mud"], SAVANNA_BIOMES],
];

const savannaTextures = (): Job[] => SAVANNA_TEX.map(([part, name, subject, view, roles, biomes]) => textureJob(`cul_sav_tex_${part}`, "cul_sav_textures", {
  id: `tex_sav_${part}`, kind: "texture", name: title(name), desc: `Seamless ${part} texture for an African savanna: ${subject}.`,
  tags: makeTags([[part, "texture", "seamless"], SAVANNA.words, colorsIn(subject), words(subject).slice(0, 5)]),
  biomes, roles: [part, "terrain", ...roles, SAVANNA.role], tiles: 1, facing: "none",
}, subject, view));

export function cultureJobs(uid: Uid): Job[] {
  return [
    ...EGYPT_HALLS.map((rows, i) => props(uid, EGYPT, `halls_${i + 1}`, rows, 2, rows.length / 2, LARGE)),
    props(uid, EGYPT, "tall", EGYPT_TALL, 5, 1, "The tall objects fill most of the image height."),
    props(uid, EGYPT, "ground", EGYPT_GROUND, 3, 3),
    props(uid, EGYPT, "interior", EGYPT_INTERIOR, 4, 2),
    objects(EGYPT, "doors", EGYPT_DOORS, ["desert", "crypt", "temple"]),
    objects(EGYPT, "things", EGYPT_THINGS, ["desert", "crypt", "temple"]),
    ...EGYPT_PEOPLE.map(([d, npc]) => person(uid, EGYPT, d, npc)),
    ...EGYPT_FOES.map((f) => foe(uid, EGYPT, f)),
    icons(uid, EGYPT, EGYPT_ITEMS),
    animals(uid),
    ...backdrops(),
    ...JAPAN_PLACES.map((rows, i) => props(uid, JAPAN, `places_${i + 1}`, rows, 2, 1, LARGE)),
    props(uid, JAPAN, "bridges", JAPAN_BRIDGES, 1, 3, "Each bridge is drawn whole, long and low, across most of the image width, with clear space above and below it. No water, no cliffs, no ground."),
    props(uid, JAPAN, "trees", JAPAN_TREES, 4, 1, "The tall objects fill most of the image height."),
    props(uid, JAPAN, "hall", JAPAN_HALL, 5, 1, "The tall objects fill most of the image height."),
    props(uid, JAPAN, "ground", JAPAN_GROUND, 3, 3),
    props(uid, JAPAN, "interior", JAPAN_INTERIOR, 4, 2),
    objects(JAPAN, "things", JAPAN_THINGS, ["temple", "village", "castle", "autumn_woods", "mountain", "forest"]),
    ...JAPAN_PEOPLE.map(([d, npc]) => person(uid, JAPAN, d, npc)),
    ...JAPAN_FOES.map((f) => foe(uid, JAPAN, f)),
    lordJob(uid),
    icons(uid, JAPAN, JAPAN_ITEMS),
    ...textures(),
    props(uid, EVERYDAY_JAPAN, "places_6", EVERYDAY_PLACES, 2, 1, LARGE),
    objects(EVERYDAY_JAPAN, "lantern", EVERYDAY_LANTERN, ["temple", "village", "castle", "autumn_woods", "mountain", "forest"]),
    ...EVERYDAY_PEOPLE.map((d) => person(uid, EVERYDAY_JAPAN, d, true)),
    props(uid, ANYWHERE, "places", ANY_PLACES, 2, 2, "Each is a set piece drawn complete, with a broad empty transparent gap between them and an empty margin at every image edge."),
    ...ANY_ITEMS.map((rows, i) => icons(uid, ANYWHERE, rows, `icons_${i + 1}`, i ? 5 : 4, i ? 1 : 2)),
    ...savannaAnimals(uid),
    ...SAVANNA_FOES.map((f) => foe(uid, SAVANNA, f)),
    props(uid, SAVANNA, "tall", SAVANNA_TALL, 4, 1, "The tall objects fill most of the image height."),
    ...SAVANNA_GROUND.map((rows, i) => props(uid, SAVANNA, `ground_${i + 1}`, rows, 3, 3)),
    ...SAVANNA_PLACES.map((rows, i) => props(uid, SAVANNA, `places_${i + 1}`, rows, 2, 1, LARGE)),
    props(uid, SAVANNA, "blinds", SAVANNA_BLIND, 2, 1, LARGE),
    ...savannaTextures(),
  ];
}

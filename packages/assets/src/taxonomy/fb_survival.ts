import { sheetPrompt, statePrompt } from "../style";
import type { Entry, Job } from "./jobs";
import { SUN, type Uid, rowEntry, textureJob } from "./jobs_ow";
import type { Row } from "./openworld";
import { fbAnimalJobs } from "./fb_survival_animals";
import { fbSpookyJobs } from "./fb_survival_spooky";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";

const roles = (r: string) => r.split(",").map((x) => x.trim()).filter(Boolean);
const cap = (d: string) => `${d.charAt(0).toUpperCase()}${d.slice(1)}`;

export type BiomeRow = [entry: string, roles: string, biomes: string[]];

export function blockSheet(
  uid: Uid, id: string, group: string, rows: BiomeRow[], cols: number, nrows: number, what: string,
  o: { base: string[]; tagWords: string[]; tiles: (r: BiomeRow) => number; extra?: string; size?: Job["size"] },
): Job {
  return {
    id, group, slice: false, type: "sheet", model: SUN, size: o.size ?? "1536x1024", quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({ what, cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc), extra: o.extra ?? "No lettering, no logos, no ground beyond a thin shadow." }),
    entries: rows.map((row) => rowEntry(uid, "prop", [row[0], row[1]], {
      kind: "prop", biomes: row[2], roles: o.base, tiles: o.tiles(row), facing: "front", tagWords: o.tagWords,
      descOf: (d) => `${cap(d)}.`,
      ...(/glow|lantern/.test(row[0]) ? { light: { r: 2, color: "#bfe0ff" } } : {}),
      ...(/station|bed|storage|chest|structure/.test(row[1]) ? { solid: { w: 0.85, h: 0.6 } } : {}),
    })),
  };
}

const BEDS: BiomeRow[] = [
  ["straw bed: a low wooden bed frame with a lumpy straw mattress and a patched green wool blanket", "built,object,bed,furniture,straw", []],
  ["fur bed: a sturdy log bed frame piled with thick grey fur blankets and a small pillow", "built,object,bed,furniture,fur,cabin", []],
  ["camp bedroll: a rolled-out brown canvas bedroll with a red wool blanket and a folded pillow, lying flat on the ground", "built,object,bed,bedroll,camp", []],
  ["rope hammock: a woven cream rope hammock slung between two short wooden posts", "built,object,bed,hammock,rope", []],
  ["cosy cabin bed: a small wooden bed with a red wool blanket and a plump white pillow", "built,object,bed,furniture,cabin,cosy", []],
  ["leaf bed: a low nest bed of dry ferns, leaves and soft moss inside a ring of sticks", "built,object,bed,leaves,primitive", []],
];

const LIT: { name: string; off: string; on: string; roles: string; biomes: string[] }[] = [
  { name: "campfire", off: "a campfire of stacked unlit logs inside a ring of grey stones", on: "the same campfire inside its ring of grey stones, burning with warm orange flames", roles: "station,cooking,campfire,light,camp", biomes: [] },
  { name: "standing brazier", off: "a black iron fire bowl on three tall legs, holding cold dark coals", on: "the same iron fire bowl on three legs, full of glowing coals and bright flames", roles: "light,brazier,fire", biomes: [] },
  { name: "torch post", off: "a tall wooden post with an unlit cloth-wrapped torch head", on: "the same tall wooden post with its torch burning with a bright yellow-orange flame", roles: "light,torch,post,fire", biomes: [] },
];

function litJob(uid: Uid): Job {
  return {
    id: "fb_blocks_lit", group: "fb_blocks", slice: false, type: "states", model: SUN, size: "1536x1024", quality: "medium", cols: LIT.length, rows: 2,
    prompt: statePrompt({ what: "survival camp lights", items: LIT.map((x) => ({ a: x.off, b: x.on })) }),
    entries: LIT.map((x): Entry => ({
      id: uid(`prop_${slug(x.name)}`), kind: "prop", name: title(x.name), desc: `${title(x.name)}, unlit (off) and lit (on): ${x.off}.`,
      tags: makeTags([[...words(x.name)], ["block", "light", "fire"], roles(x.roles), ["off", "on"], colorsIn(x.on)]),
      biomes: x.biomes, roles: [...new Set(["block", ...roles(x.roles)])], tiles: /post/.test(x.name) ? 1.8 : /brazier/.test(x.name) ? 1.4 : 1.1,
      facing: "front", states: ["off", "on"], light: { r: 3, color: "#ffa040" }, ...(/post/.test(x.name) ? {} : { solid: { w: 0.8, h: 0.5 } }),
    })),
  };
}

const PLACEABLES: BiomeRow[] = [
  ["supply chest: an iron-banded wooden supply chest with a heavy latch", "built,object,storage,container", []],
  ["water barrel: a wooden barrel of water with an open top and a tin dipper hanging on its rim", "station,barrel,drink", []],
  ["drying rack: a wooden frame rack with strips of meat and herbs hanging to dry", "station,drying,food,rack", []],
  ["tanning rack: a wooden frame with a stretched brown hide laced into it", "station,tanning,leather,hide,rack", []],
  ["stone well: a round grey stone well with a little wooden roof, a crank and a bucket", "station,well,drink", []],
  ["grindstone: a round sharpening grindstone wheel on a wooden frame with a foot pedal", "station,grindstone,sharpening,smithing", []],
  ["clay kiln: a round domed clay kiln with a small arched opening and a chimney hole", "station,kiln,pottery,clay", []],
  ["spinning wheel: a wooden spinning wheel with a bundle of cream wool", "station,spinning,weaving,wool", []],
  ["smokehouse: a small wooden smoker box on stilts with a thin wisp of smoke", "station,smoker,cooking,food", []],
];

const TEXTURES: [string, string, string][] = [
  ["mud", "dark brown wet swamp mud with small puddles and a few bubbles", "soil,mud,swamp,wet"],
  ["peat", "black-brown fibrous peat with pale thin roots running through it", "soil,peat,bog,fuel"],
  ["ice", "pale blue solid ice with white cracks and frosty bubbles inside", "rock,ice,frozen,cold"],
  ["sandstone", "layered warm tan and orange sandstone with soft horizontal bands", "rock,sandstone,desert,stone"],
  ["coral", "pink and orange coral rock full of small holes and tiny shell bits", "rock,coral,reef,sea"],
  ["moss", "a thick soft carpet of deep green moss with tiny sprigs", "soil,moss,forest"],
  ["volcanic ash", "grey volcanic ash soil with dark cinders and a few glowing orange specks", "soil,ash,volcanic,cinder"],
];

function textureJobs(uid: Uid): Job[] {
  return TEXTURES.map(([name, subject, r]) => {
    const rs = roles(r);
    return textureJob(`fb_block_${slug(name)}`, "fb_blocks", {
      id: uid(`tex_blk_${slug(name)}`), kind: "texture", name: title(`${name} block`), desc: `Block texture, top view, drawn on cubes and tiles: ${subject}.`,
      tags: makeTags([[...words(name)], ["block", "texture", "seamless", "top view"], rs, colorsIn(subject), words(subject).slice(0, 5)]),
      biomes: [], roles: ["block", ...rs], tiles: 1, facing: "none",
      ...(/glowing/.test(subject) ? { light: { r: 1, color: "#ff8040" } } : {}),
    }, subject, "top");
  });
}

const NOT_TREES: BiomeRow[] = [
  ["driftwood log: a pale grey bleached driftwood trunk with a few stubby broken branches, lying on its side", "tree,driftwood,log,wood", ["beach", "swamp"]],
  ["bamboo clump: a tall clump of green bamboo stalks with narrow leaves", "tree,bamboo,jungle", ["jungle", "temple", "swamp"]],
  ["tall cactus: a tall green saguaro cactus with two raised arms and pale spines", "tree,cactus,desert", ["desert", "ruins", "temple"]],
  ["giant mushroom stalk: a giant mushroom as tall as a tree with a thick pale stalk and a wide brown cap", "tree,mushroom,fungus,giant", ["cave", "swamp", "forest", "crystal_cave"]],
  ["bare dead tree: a dry grey dead tree with bare twisted branches and no leaves", "tree,dead,bare,wasteland", ["desert", "volcano", "ruins", "snow", "mountain"]],
  ["crystal pillar: a tall cluster of pale blue and violet crystal columns", "tree,crystal,gem,pillar", ["crystal_cave", "cave", "alien"]],
  ["coral tree: a tall branching pink and orange coral shaped like a small tree", "tree,coral,reef,sea", ["underwater", "beach"]],
  ["acacia tree: a flat-topped acacia tree with a thin crooked trunk and a wide green crown", "tree,acacia,savanna", ["desert"]],
  ["frosted tree: a small leafless tree coated in white frost and icicles", "tree,frost,ice,frozen", ["snow"]],
];

const CROPS: Row[] = [
  ["turnip crop: a row of turnips with purple and white tops and leafy green stems", "crop,turnip,vegetables,root"],
  ["kale crop: a clump of curly dark blue-green kale leaves", "crop,kale,greens,vegetables,cold"],
  ["bean crop: green climbing bean vines with long pods on three thin wooden poles", "crop,beans,vegetables,tall"],
  ["rice crop: green rice plants with drooping grain ears standing in a shallow puddle", "crop,rice,grain,paddy,water"],
  ["melon crop: a big striped green melon lying among broad vine leaves", "crop,melon,fruit,vine"],
  ["herb crop: a small bushy clump of mixed green herbs with tiny white and purple flowers", "crop,herbs,medicine,flowers"],
];

function cropJob(uid: Uid): Job {
  return {
    id: "fb_blocks_crops", group: "fb_blocks", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: sheetPrompt({
      what: "growing farm crops", cols: 3, rows: 2, items: CROPS.map((x) => splitEntry(x[0]).desc),
      extra: "Each a single plant or small cluster of plants with only a thin mound of soil at its base, no fence, no pot, no lettering.",
    }),
    entries: CROPS.map((row): Entry => {
      const { name, desc } = splitEntry(row[0]);
      const rs = roles(row[1]);
      return {
        id: uid(`prop_${slug(name)}`), kind: "prop", name: title(name), desc: `${cap(desc)}; a grown crop block.`,
        tags: makeTags([[...words(name)], ["crop", "plant", "block", "farming"], rs.slice(1), colorsIn(desc), words(desc).slice(0, 4)]),
        biomes: [], roles: [...new Set(["block", "plant", ...rs])], tiles: rs.includes("tall") ? 1.5 : 1, facing: "front",
      };
    }),
  };
}

function blockJobs(uid: Uid): Job[] {
  return [
    blockSheet(uid, "fb_blocks_beds", "fb_blocks", BEDS, 3, 2, "beds and sleeping places for a survival camp", {
      base: ["block"], tagWords: ["bed", "block", "sleep", "furniture"], tiles: (r) => (/hammock/.test(r[0]) ? 1.5 : 1.2),
      extra: "Each seen from the front and a little above, with the head of the bed on the left. No people, no lettering.",
    }),
    litJob(uid),
    blockSheet(uid, "fb_blocks_stations", "fb_blocks", PLACEABLES, 3, 3, "survival camp stations and storage", {
      base: ["block"], tagWords: ["station", "block", "crafting", "camp"], tiles: (r) => (/well|smokehouse/.test(r[0]) ? 1.6 : 1.2),
    }),
    ...textureJobs(uid),
    blockSheet(uid, "fb_blocks_not_trees", "fb_blocks", NOT_TREES, 3, 3, "trees, logs and tall growths of many lands", {
      base: ["block"], tagWords: ["tree", "block", "harvest", "wood"],
      tiles: (r) => (/driftwood/.test(r[0]) ? 0.8 : /crystal|cactus|bamboo|mushroom/.test(r[0]) ? 2.4 : 3),
      extra: "Each drawn complete from base to top, no ground beyond a thin shadow, no lettering.",
    }),
    cropJob(uid),
  ];
}

export function fbSurvivalJobs(uid: Uid): Job[] {
  return [...blockJobs(uid), ...fbAnimalJobs(uid), ...fbSpookyJobs(uid)];
}

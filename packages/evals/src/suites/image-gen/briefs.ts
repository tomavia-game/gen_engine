/**
 * The nine fixed briefs of the image-gen suite, one per library category, each written as a `Job` of
 * the library's own shape (`@gen/assets` taxonomy): the same prompt builders, grid, size and quality
 * the library uses for that kind of job, so `processJobImage` treats the result exactly as it would a
 * library sheet. The subjects are new (none is in the library) and original.
 *
 * Changing a brief changes `inputs.hash`, so results before and after the change are not compared.
 */
import type { AnimName, AssetKind } from "@gen/spec";
import {
  BOSS_POSES, ENEMY_POSES, HERO_POSES, backdropPrompt, dirPrompt, posePrompt, sheetPrompt, texturePrompt,
  type Entry, type ImageQuality, type ImageSize, type Job,
} from "@gen/assets";

export interface Brief {
  id: string;
  label: string;
  /** The library kind the result is compared with (palette reference, game-scale size). */
  kind: AssetKind;
  /** Sprites or frames a usable result has. */
  expected: number;
  job: (model: string) => Job;
}

// The library's animation orders for pose sheets (`taxonomy/jobs.ts`; not exported there).
const ANIM_HERO: AnimName[] = ["idle", "walk", "walk", "jump", "attack", "hurt"];
const ANIM_ENEMY: AnimName[] = ["idle", "walk", "walk", "tell", "attack", "hurt"];
const ANIM_BOSS: AnimName[] = ["idle", "tell", "attack", "hurt"];

const entry = (e: Partial<Entry> & Pick<Entry, "id" | "kind" | "name">): Entry => ({
  desc: e.name, tags: [], biomes: [], roles: [], tiles: 1, facing: "none", ...e,
});

const base = (id: string, model: string, type: Job["type"], size: ImageSize, quality: ImageQuality, cols: number, rows: number) =>
  ({ id: `eval_${id}`, group: "evals", slice: false, type, model, size, quality, cols, rows });

const HERO = "a young lamplighter girl with a long brass lighting pole, a soot-smudged green wool coat, a red knitted scarf and a tall black stovepipe hat";
const ENEMY = "a clockwork crab whose shell is a dented copper teapot with steam puffing from its spout, brass pincers and round rivet eyes";
const BOSS = "a giant moss-covered stone tortoise carrying a crumbling bell tower on its shell, glowing amber eyes and ivy hanging from its jaw";
const VEHICLE = "small three-wheeled delivery scooter painted mint green with cream trim, a round chrome headlamp and a wicker cargo box on the back";
const PROPS = [
  "a clump of blue-green sea lavender with tiny purple flowers",
  "a round cushion of orange moss dotted with small white flowers",
  "a tangle of pale driftwood roots with a sprouting fern",
  "a barnacle-covered grey boulder",
  "a flat slate stone holding a small tide pool with a pink starfish",
  "a stack of three mossy round pebbles",
  "a small cluster of glowing teal toadstools",
  "a broken wicker crab trap",
  "a coiled length of wet hemp rope",
];
const TEXTURE = "cracked sun-baked terracotta clay tiles with small tufts of dry grass in the joints";
const EFFECTS = [
  "a swirling ring of green leaves bursting outward",
  "a splash of glowing blue ink droplets",
  "a star-shaped burst of golden sparks",
  "a puff of lavender smoke with three small curls",
  "a crackling arc of white and violet lightning",
  "a spinning burst of pink blossom petals",
  "a rising ring of orange embers",
  "a frosty burst of icy shards around a snowflake",
  "a shimmering bubble of clear water with a highlight",
];
const ITEMS = [
  "a round loaf of seeded rye bread", "a small glass bottle of red healing tonic with a cork", "an ornate silver key with a blue gem", "a stack of three square copper coins with holes",
  "a folded paper map tied with string", "a green apple with one leaf", "a brass compass with a cracked lid", "a small leather pouch of seeds",
  "a jar of golden honey with a wooden dipper", "a white feather quill", "a blue crystal shard glowing softly", "a wooden fishing float painted red and white",
  "a wedge of yellow cheese", "a tin lantern with a candle", "a rolled parchment scroll with a wax seal", "a carved wooden whistle",
];
const BACKDROP = "rolling hills of terraced tea gardens with small round-roofed drying huts and a few windswept cypress trees";

export const BRIEFS: Brief[] = [
  {
    id: "character", label: "Hero pose sheet", kind: "character", expected: 6,
    job: (model) => ({
      ...base("character", model, "poses", "1536x1024", "medium", 3, 2),
      prompt: posePrompt({ subject: HERO, cols: 3, rows: 2, poses: HERO_POSES }),
      anims: ANIM_HERO, height: 320,
      entries: [entry({ id: "eval_chr_lamplighter", kind: "character", name: "Lamplighter", desc: `Playable hero: ${HERO}.`, roles: ["hero"], tiles: 1.5, facing: "right" })],
    }),
  },
  {
    id: "enemy", label: "Enemy pose sheet", kind: "enemy", expected: 6,
    job: (model) => ({
      ...base("enemy", model, "poses", "1536x1024", "medium", 3, 2),
      prompt: posePrompt({ subject: `${ENEMY}, a workshop-themed game enemy, cute but menacing`, cols: 3, rows: 2, poses: ENEMY_POSES, scale: "compact chunky proportions" }),
      anims: ANIM_ENEMY, height: Math.round(Math.min(320, 160 + 1.1 * 90)),
      entries: [entry({ id: "eval_enm_teapot_crab", kind: "enemy", name: "Teapot Crab", desc: `A workshop enemy, ${ENEMY}.`, roles: ["walker"], tiles: 1.1, facing: "right" })],
    }),
  },
  {
    id: "boss", label: "Boss pose sheet", kind: "boss", expected: 4,
    job: (model) => ({
      ...base("boss", model, "poses", "1536x1024", "high", 2, 2),
      prompt: posePrompt({ subject: `${BOSS}, a huge imposing ruins-themed boss monster with a striking silhouette`, cols: 2, rows: 2, poses: BOSS_POSES, scale: "massive heavy proportions, menacing but storybook-friendly" }),
      anims: ANIM_BOSS, height: 600,
      entries: [entry({ id: "eval_boss_bell_tortoise", kind: "boss", name: "Bell Tortoise", desc: `A ruins boss, ${BOSS}.`, roles: ["boss", "giant"], tiles: 3.2, facing: "right" })],
    }),
  },
  {
    id: "vehicle", label: "Vehicle, six directions", kind: "vehicle", expected: 6,
    job: (model) => ({
      ...base("vehicle", model, "dirs", "1536x1024", "high", 3, 2),
      prompt: dirPrompt({ subject: VEHICLE }),
      entries: [entry({ id: "eval_veh_scooter", kind: "vehicle", name: "Delivery Scooter", desc: `A ${VEHICLE}.`, roles: ["vehicle", "bike"], tiles: 2 })],
    }),
  },
  {
    id: "props", label: "Prop sheet", kind: "prop", expected: PROPS.length,
    job: (model) => ({
      ...base("props", model, "sheet", "1024x1024", "medium", 3, 3),
      prompt: sheetPrompt({ what: "salt marsh props (a misty tidal salt marsh with giant mushrooms and driftwood)", cols: 3, rows: 3, items: PROPS }),
      entries: PROPS.map((d, i) => entry({ id: `eval_prop_marsh_${i + 1}`, kind: "prop", name: `Marsh prop ${i + 1}`, desc: d, roles: [i < 3 ? "bush" : i < 6 ? "rock" : "small"], tiles: i < 3 ? 1.3 : i < 6 ? 1.2 : 0.6, facing: "front", maxSize: 448 })),
    }),
  },
  {
    id: "texture", label: "Seamless texture", kind: "texture", expected: 1,
    job: (model) => ({
      ...base("texture", model, "texture", "1024x1024", "medium", 1, 1),
      prompt: texturePrompt(TEXTURE, "top"),
      entries: [entry({ id: "eval_tex_terracotta", kind: "texture", name: "Terracotta floor", desc: `Seamless floor texture: ${TEXTURE}.`, roles: ["floor", "terrain"] })],
    }),
  },
  {
    id: "effects", label: "Effect sheet", kind: "effect", expected: EFFECTS.length,
    job: (model) => ({
      ...base("effects", model, "sheet", "1024x1024", "medium", 3, 3),
      prompt: sheetPrompt({ what: "game visual effects", cols: 3, rows: 3, items: EFFECTS, view: "Each a bold stylised effect drawing with soft painted edges, consistent style." }),
      entries: EFFECTS.map((d, i) => entry({ id: `eval_fx_${i + 1}`, kind: "effect", name: `Effect ${i + 1}`, desc: d, roles: ["effect"], tiles: 1.2 })),
    }),
  },
  {
    id: "items", label: "Item icon sheet", kind: "item", expected: ITEMS.length,
    job: (model) => ({
      ...base("items", model, "sheet", "1024x1024", "medium", 4, 4),
      prompt: sheetPrompt({ what: "game item icons", cols: 4, rows: 4, items: ITEMS, view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view." }),
      entries: ITEMS.map((d, i) => entry({ id: `eval_itm_${i + 1}`, kind: "item", name: `Item ${i + 1}`, desc: d, roles: ["item"], tiles: 0.6 })),
    }),
  },
  {
    id: "backdrop", label: "Parallax backdrop", kind: "backdrop", expected: 1,
    job: (model) => ({
      ...base("backdrop", model, "backdrop", "1536x1024", "medium", 1, 1),
      prompt: backdropPrompt(BACKDROP, "mid"),
      entries: [entry({ id: "eval_bg_tea_hills", kind: "backdrop", name: "Tea hills mid layer", desc: `Mid parallax layer: ${BACKDROP}.`, roles: ["mid", "backdrop"], tiles: 7 })],
    }),
  },
];

/** What a run hashes for a brief: everything the request carries apart from the model. */
export const briefInput = (b: Brief): string => {
  const j = b.job("<model>");
  return `type ${j.type}; size ${j.size}; quality ${j.quality}; grid ${j.cols}x${j.rows}; transparent ${j.type !== "texture"}\n${j.prompt}`;
};

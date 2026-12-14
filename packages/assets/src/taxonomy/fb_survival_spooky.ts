/**
 * Feedback round, stream I: a dark forest for the `haunted` biome (`fb_spooky`).
 *
 * docs/STATUS.md: "no spooky forest set"; "a haunted forest can come out as a sunny meadow". The haunted
 * set made so far is a graveyard and a haunted house (pumpkins, tombstones, a chapel, a windmill) with
 * two trees; its mid backdrop is a warm brown daylight scene. This adds what a dark forest needs: black,
 * pale and moss-hung trees, giant pale mushrooms, thorn thickets, cobwebbed stumps, will-o-wisp lights, a
 * crooked signpost, two forest set pieces, a leaf-litter floor, a forest trail and a darker mid backdrop.
 *
 * Entries follow `propEntry` in jobs.ts (decor category as the first role, `tree` or `pillar` for tall
 * things, the biome word and category in the tags), so world slots `prop:haunted:<category>` take them as
 * alternates. Biomes are `haunted`, plus `swamp` where a piece suits a bog; never `forest` or `meadow`,
 * whose sunny sets would otherwise draw black trees.
 *
 * Ids of the floor and mid backdrop sort before the old ones (`tex_haunted_dark_floor` before
 * `tex_haunted_floor`, `bg_haunted_dark_mid` before `bg_haunted_mid`): their text scores tie, and the
 * resolver breaks ties by id, so the darker pictures become the first pick of a haunted region.
 */
import type { DecorCategory } from "@gen/spec";
import { backdropPrompt, sheetPrompt, texturePrompt } from "../style";
import type { Entry, Job } from "./jobs";
import { FLARE, SUN, type Uid } from "./jobs_ow";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";

/** As in jobs.ts (not exported there). */
const CAT_WORDS: Partial<Record<DecorCategory, string[]>> = {
  tall: ["tall", "scenery"], bush: ["bush", "foliage"], rock: ["obstacle", "solid"], small: ["detail", "ground"], structure: ["building", "landmark", "large"],
  light: ["light", "glowing"], hanging: ["hanging", "ceiling"], sign: ["sign", "marker"],
};
const CAT_TILES: Partial<Record<DecorCategory, number>> = { tall: 4, bush: 1.3, rock: 1.2, small: 0.6, structure: 5, light: 2, hanging: 2.5, sign: 1.3 };
const CAT_SOLID: Partial<Record<DecorCategory, { w: number; h: number }>> = { tall: { w: 0.2, h: 0.15 }, rock: { w: 0.85, h: 0.6 }, structure: { w: 0.9, h: 0.5 } };
const ROLE_EXTRA: Partial<Record<DecorCategory, string[]>> = { bush: ["foliage"], rock: ["rock"], small: ["detail"], structure: ["building"], light: ["light"], hanging: ["hanging"], sign: ["sign"] };

const MOOD = "eerie";
const THEME = ["spooky", "dark forest"];
const WISP = "#a8d8ff";

/** [category, "name: description", biomes]. */
type SpookyRow = [cat: DecorCategory, entry: string, biomes: string[]];
const H = ["haunted"];
const HS = ["haunted", "swamp"];

function spookyEntry(uid: Uid, [cat, raw, biomes]: SpookyRow): Entry {
  const { name, desc } = splitEntry(raw);
  const isTree = cat === "tall" && !/mushroom/.test(name) && /tree|pine|birch|willow|oak/.test(desc + name);
  const glow = cat === "light";
  return {
    id: uid(`prop_haunted_${slug(name)}`), kind: "prop", name: title(name),
    desc: `${desc.charAt(0).toUpperCase()}${desc.slice(1)}, a ${cat} prop for haunted scenes.`,
    tags: makeTags([[...words(name)], ["haunted", cat], THEME, colorsIn(desc), [MOOD], CAT_WORDS[cat] ?? [], words(desc).slice(0, 4)]),
    biomes, roles: [cat, ...(cat === "tall" ? (isTree ? ["tree"] : ["pillar"]) : (ROLE_EXTRA[cat] ?? []).filter((r) => r !== cat))],
    tiles: (CAT_TILES[cat] ?? 1.2) * (cat === "tall" && !isTree ? 0.85 : 1), facing: "front",
    ...(glow ? { light: { r: 3, color: WISP } } : {}),
    ...(CAT_SOLID[cat] ? { solid: CAT_SOLID[cat] } : {}),
    maxSize: cat === "structure" ? 640 : 448,
  };
}

const WHAT = "dark haunted forest props (a misty night forest, eerie but storybook-friendly, cool blue-grey and violet shadows)";

function sheet(uid: Uid, id: string, cols: number, rows: number, size: Job["size"], items: SpookyRow[], extra?: string): Job {
  return {
    id, group: "fb_spooky", slice: false, type: "sheet", model: SUN, size, quality: "medium", cols, rows,
    prompt: sheetPrompt({ what: WHAT, cols, rows, items: items.map(([, e]) => splitEntry(e).desc), extra }),
    entries: items.map((r) => spookyEntry(uid, r)),
  };
}

const TALL_A: SpookyRow[] = [
  ["tall", "moss-hung tree: a tall crooked dark tree draped in long strands of pale grey hanging moss", HS],
  ["tall", "black pine: a tall crooked black pine with drooping dark needles", H],
  ["tall", "ghost birch: a tall pale white birch with bare thin branches and dark knots like watching eyes", H],
  ["hanging", "hanging moss: long ragged strands of pale grey moss hanging down from a dark branch", H],
];
const TALL_B: SpookyRow[] = [
  ["tall", "hollow-faced black tree: a gnarled black tree whose trunk has a hollow shaped like a gaping face with two faint glowing eyes", H],
  ["tall", "weeping black willow: a tall black willow with long drooping grey-green fronds", H],
  ["tall", "giant pale mushroom: a giant pale white mushroom as tall as a tree with a drooping grey cap", H],
  ["hanging", "cobweb strands: a big torn cobweb hanging down in grey strands with dew drops", H],
];
const GROUND: SpookyRow[] = [
  ["bush", "thorn thicket: a dense black thicket of long curved thorns", H],
  ["bush", "ghost ferns: a clump of pale silver-white ferns with drooping fronds", HS],
  ["bush", "black bramble: a low tangle of black bramble with a few pale berries", HS],
  ["rock", "cobwebbed stump: a rotten dark tree stump wrapped in grey cobwebs", H],
  ["rock", "fallen hollow log: a fallen mossy black log with a hollow end", HS],
  ["rock", "root tangle: a knot of twisted black roots rising out of the ground", HS],
  ["small", "pale toadstools: a small ring of pale white toadstools", HS],
  ["small", "dead leaf pile: a small pile of dry grey and brown dead leaves and twigs", H],
  ["small", "stick charm: a small hanging charm of crossed sticks and twine stuck in the ground", H],
];
const LIGHTS: SpookyRow[] = [
  ["light", "wisp lantern: an old iron lantern holding a floating pale blue wisp light, hung on a crooked branch post", H],
  ["light", "will-o-wisps: three small softly glowing pale blue will-o-wisp lights floating above a mossy stone", HS],
  ["light", "glowing fungus stump: a rotten stump covered in softly glowing blue-green fungus", HS],
  ["sign", "crooked signpost: a crooked old wooden signpost with three blank cracked arrow boards", H],
];
const STRUCTURES: SpookyRow[] = [
  ["structure", "hollow tree hut: a crooked little hut built into the trunk of a giant hollow dead tree, with a round door and a dim window", H],
  ["structure", "forest shrine: a small ruined mossy stone shrine with a cracked arch and a dim candle", H],
];

/** World textures and backdrops of a dark haunted forest, same conventions as `biomeJobs` in jobs.ts. */
function worldJobs(uid: Uid): Job[] {
  const tex = (id: string, part: "floor" | "road", name: string, subject: string): Job => ({
    id, group: "fb_spooky", slice: false, type: "texture", model: FLARE, size: "1024x1024", quality: "medium", cols: 1, rows: 1,
    prompt: texturePrompt(subject, "top"),
    entries: [{
      id: uid(id.replace(/^fb_/, "")), kind: "texture", name: title(name), desc: `Seamless ${part} texture for haunted: ${subject}.`,
      tags: makeTags([[part, "texture", "seamless", "tileable", "haunted"], THEME, colorsIn(subject), words(subject).slice(0, 5), ["top view", MOOD]]),
      biomes: H, roles: part === "road" ? ["road", "terrain", "natural", "trail"] : [part, "terrain"], tiles: 1, facing: "none",
    }],
  });
  const bg = (id: string, depth: "mid" | "near", subject: string): Job => ({
    id, group: "fb_spooky", slice: false, type: "backdrop", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
    prompt: backdropPrompt(subject, depth),
    entries: [{
      id: uid(id.replace(/^fb_/, "")), kind: "backdrop", name: title(`haunted ${depth} layer`), desc: `${title(depth)} parallax layer for haunted: ${subject}.`,
      tags: makeTags([["backdrop", "parallax", depth, "haunted"], THEME, colorsIn(subject), words(subject).slice(0, 5), ["silhouette", MOOD]]),
      biomes: H, roles: [depth, "backdrop"], tiles: depth === "mid" ? 7 : 6, facing: "none",
    }],
  });
  return [
    tex("fb_tex_haunted_dark_floor", "floor", "haunted dark floor", "dark forest floor of black leaf litter, twisted roots and patches of pale grey moss in a cold blue-grey light"),
    tex("fb_tex_road_haunted_trail", "road", "haunted trail", "a forest trail of pale grey trodden earth and many pale pebbles, clearly lighter than dark soil, with a few roots and dead leaves at its edges"),
    bg("fb_bg_haunted_dark_mid", "mid", "a dark misty night forest of tall black crooked trees and hanging moss, cool blue-grey and violet with pale fog between the trunks"),
    bg("fb_bg_haunted_woods_near", "near", "close black tree trunks, thorny branches and tall ferns of a dark haunted forest at night, with a few pale blue wisp lights"),
  ];
}

export function fbSpookyJobs(uid: Uid): Job[] {
  return [
    sheet(uid, "fb_spooky_tall_a", 4, 1, "1536x1024", TALL_A, "The tall objects fill most of the image height; the hanging object hangs down from the top of its cell. No lettering."),
    sheet(uid, "fb_spooky_tall_b", 4, 1, "1536x1024", TALL_B, "The tall objects fill most of the image height; the hanging object hangs down from the top of its cell. No lettering."),
    sheet(uid, "fb_spooky_ground", 3, 3, "1024x1024", GROUND, "No lettering."),
    sheet(uid, "fb_spooky_lights", 4, 1, "1536x1024", LIGHTS, "Sign boards are blank, no lettering or symbols."),
    sheet(uid, "fb_spooky_structures", 2, 1, "1536x1024", STRUCTURES, "Each is a large set piece drawn complete, filling most of its half of the image. No lettering."),
    ...worldJobs(uid),
  ];
}

/**
 * Generation jobs for the fleshing-out art (docs/FLESHOUT.md, A2): item icons for food,
 * seeds, armour, notes and collectibles, crop blocks, and animals. Built after every
 * open-world job, so no older id changes.
 *
 * Animals are kind `creature`: one side view per file, facing right, pivot at the feet,
 * so the 3D renderer can show the whole image as an upright card (it mirrors the card
 * when the animal heads left) and the 2D renderer as a sprite.
 */
import { sheetPrompt } from "../style";
import { ANIMAL_SHEETS, ARMOUR, COLLECTIBLES_OW, CROPS, FOOD_A, FOOD_B, NOTES, SEEDS, type AnimalDef } from "./flesh";
import type { Entry, Job } from "./jobs";
import { FLARE, SUN, type Uid } from "./jobs_ow";
import type { Row } from "./openworld";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";

const roles = (r: string) => r.split(",").map((x) => x.trim()).filter(Boolean);
const cap = (d: string) => `${d.charAt(0).toUpperCase()}${d.slice(1)}`;

export function itemEntry(uid: Uid, row: Row): Entry {
  const { name, desc } = splitEntry(row[0]);
  const rs = roles(row[1]);
  const kind = rs[0]!;
  return {
    id: uid(`itm_${slug(name)}`), kind: "item", name: title(name), desc: `${cap(desc)}, an item icon for a ${kind} item.`,
    tags: makeTags([[...words(name)], ["item", "icon", kind], rs.slice(1), colorsIn(desc), words(desc).slice(0, 5), ["inventory", "pickup"]]),
    biomes: [], roles: [...new Set([kind, "item", ...rs.slice(1).filter((r) => !r.includes(" "))])], tiles: 0.6, facing: "none",
    ...(/glow/.test(row[0]) ? { light: { r: 1, color: "#b0f0ff" } } : {}),
  };
}

export function iconSheet(uid: Uid, id: string, rows: Row[], cols: number): Job {
  const nrows = Math.ceil(rows.length / cols);
  return {
    id, group: "flesh_items", slice: false, type: "sheet", model: FLARE, size: "1024x1024", quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({
      what: "game item icons", cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc),
      view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view. No lettering, no numbers, no logos.",
    }),
    entries: rows.map((r) => itemEntry(uid, r)),
  };
}

function cropSheet(uid: Uid): Job {
  return {
    id: "flesh_crops", group: "flesh_blocks", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 3,
    prompt: sheetPrompt({
      what: "growing farm crops", cols: 3, rows: 3, items: CROPS.map((x) => splitEntry(x[0]).desc),
      extra: "Each a single plant or small cluster of plants with only a thin mound of soil at its base, no fence, no pot, no lettering.",
    }),
    entries: CROPS.map((row): Entry => {
      const { name, desc } = splitEntry(row[0]);
      const rs = roles(row[1]);
      return {
        id: uid(`prop_${slug(name)}`), kind: "prop", name: title(name), desc: `${cap(desc)}; a grown crop block.`,
        tags: makeTags([[...words(name)], ["crop", "plant", "block", "farming"], rs.slice(1), colorsIn(desc), words(desc).slice(0, 4)]),
        biomes: [], roles: [...new Set(["block", "plant", ...rs])], tiles: rs.includes("tall") ? 1.5 : 1, facing: "front",
        ...(rs.includes("glowing") ? { light: { r: 1.5, color: "#80ffe0" } } : {}),
      };
    }),
  };
}

export function animalEntry(uid: Uid, x: AnimalDef): Entry {
  return {
    id: uid(`crt_${slug(x.name)}`), kind: "creature", name: title(x.name),
    desc: `Animal (${x.kinds.join(", ")}): ${x.subject}, side view facing right.`,
    tags: makeTags([[...words(x.name)], ["animal", "creature"], x.kinds, x.roles, colorsIn(x.subject), words(x.subject).slice(0, 5)]),
    biomes: x.biomes, roles: [...new Set(["animal", "creature", ...x.kinds, ...x.roles])], tiles: x.tiles, facing: "right",
    ...(x.roles.includes("glowing") ? { light: { r: 1.5, color: "#b0d8ff" } } : {}),
  };
}

export function animalSheet(uid: Uid, s: (typeof ANIMAL_SHEETS)[number]): Job {
  const fish = s.animals.every((x) => x.kinds.includes("fish") || x.roles.includes("bird"));
  return {
    id: s.id, group: "flesh_animals", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: sheetPrompt({
      what: s.what, cols: 3, rows: 2, items: s.animals.map((x) => x.subject),
      view: `Each a single whole animal from ${fish ? "nose to tail" : "nose to tail and head to hooves or paws"}, in a plain side view facing right, ${fish ? "" : "standing calmly, "}gentle and storybook-friendly, all drawn at a similar size so each fills most of its cell, consistent style.`,
      extra: "No rider, no harness, no ground, no water, no lettering.",
    }),
    entries: s.animals.map((x) => animalEntry(uid, x)),
  };
}

/** Every A2 job, appended after the open-world jobs. */
export function fleshJobs(uid: Uid): Job[] {
  return [
    iconSheet(uid, "flesh_icons_food_a", FOOD_A, 4),
    iconSheet(uid, "flesh_icons_food_b", FOOD_B, 4),
    iconSheet(uid, "flesh_icons_seed_armour", [...SEEDS, ...ARMOUR], 4),
    iconSheet(uid, "flesh_icons_note_collect", [...NOTES, ...COLLECTIBLES_OW], 4),
    cropSheet(uid),
    ...ANIMAL_SHEETS.map((s) => animalSheet(uid, s)),
  ];
}

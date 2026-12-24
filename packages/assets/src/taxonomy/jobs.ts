/**
 * Turns the taxonomy into generation jobs. One job is one image request; it
 * yields one or more library assets whose metadata is fully known up front.
 */
import type { AnimName, Asset, AssetKind, BiomeId } from "@gen/spec";
import { BIOMES, DECOR_CATEGORIES, type DecorCategory } from "@gen/spec";
import type { ImageModel, ImageQuality, ImageSize } from "../client";
import type { PivotMode } from "../process";
import { BOSS_POSES, ENEMY_POSES, FLYER_POSES, HERO_POSES, backdropPrompt, posePrompt, sheetPrompt, statePrompt, stripPrompt, texturePrompt } from "../style";
import { BIOME_ART_A, type BiomeArt } from "./biomes";
import { BIOME_ART_B } from "./biomes_b";
import { BIOME_ART_C } from "./biomes_c";
import { BIOME_ART_D } from "./biomes_d";
import { BIOME_ART_E } from "./biomes_e";
import { BIOME_PATCH } from "./biomes_patch";
import { HEROES, NPCS, type CharacterDef } from "./characters";
import { BOSSES, ENEMIES, THEME_BIOMES } from "./enemies";
import { EFFECTS, ITEMS, PROJECTILES, WEAPONS_HORIZONTAL, WEAPONS_VERTICAL } from "./items";
import { FAMILIES, OBJECTS, type Family } from "./objects";
import { cultureJobs } from "./cultures";
import { feedbackJobs } from "./jobs_fb";
import { fleshJobs } from "./jobs_flesh";
import { openWorldJobs } from "./jobs_ow";
import { colorsIn, makeTags, slug, splitEntry, title, uniqueIds, words } from "./tags";

const BASE = { ...BIOME_ART_A, ...BIOME_ART_B, ...BIOME_ART_C, ...BIOME_ART_D, ...BIOME_ART_E } as Record<BiomeId, BiomeArt>;
export const BIOME_ART: Record<BiomeId, BiomeArt> = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, { ...v, ...BIOME_PATCH[k as BiomeId] }])) as Record<BiomeId, BiomeArt>;

export const SLICE_BIOMES: BiomeId[] = ["forest", "cave", "village", "dungeon", "snow"];

export interface Entry {
  id: string;
  kind: AssetKind;
  name: string;
  desc: string;
  tags: string[];
  biomes: string[];
  roles: string[];
  tiles: number;
  facing: Asset["facing"];
  light?: Asset["light"];
  solid?: Asset["solid"];
  maxSize?: number;
  pivot?: PivotMode;
  /** Stateful objects: the two state animations, first one doubles as idle. */
  states?: [AnimName, AnimName];
  /** Sheet entries: further animation names that reuse the idle frame (a wreck sprite is `wreck` too). */
  alias?: AnimName[];
}

/** `dirs`: one vehicle or mount from six angles (`dirPrompt`), sliced into `frames.dir` and `frames.top`. */
export type JobType = "sheet" | "poses" | "states" | "texture" | "strip" | "backdrop" | "dirs" | "flipbook";

/**
 * `flipbook`: one effect drawn as a sequence, one drawing per cell of the job's grid, read left to
 * right and top row first. The cells become `frames.idle` in order, all the same size.
 */
export interface FlipSpec {
  /** Size of one output frame in pixels. */
  cell: [number, number];
  /** Columns of the output image (frames wrap into rows). */
  cols: number;
  /**
   * How frames are registered on each other. `center`: as drawn, on the centre of each grid cell (an
   * explosion that grows and rises). `bottom`: on the base of each drawing (a fire that stays put).
   * `each`: every drawing centred on its own box (separate pieces that are used one at a time).
   */
  anchor: "center" | "bottom" | "each";
  /** Turn the frames neutral grey so a renderer can tint them (smoke). */
  gray?: boolean;
}

export interface Job {
  id: string;
  group: string;
  slice: boolean;
  type: JobType;
  model: ImageModel;
  size: ImageSize;
  quality: ImageQuality;
  prompt: string;
  /**
   * Texture jobs: `match` makes the edges meet without blending a shifted copy in (facades, whose
   * windows the usual seam repair would ghost into the storey joint).
   */
  seam?: "match";
  /** Flipbook jobs: how the cells become frames. */
  flip?: FlipSpec;
  cols: number;
  rows: number;
  entries: Entry[];
  /** poses: animation per cell. states: the two states. */
  anims?: AnimName[];
  /** Height of the reference pose in the atlas. */
  height?: number;
}

const SUN: ImageModel = "gpt-image-2.6-sunburst";
const FLARE: ImageModel = "gpt-image-2.6-flare";
let uid = uniqueIds();

/* ------------------------------------------------------------- biome props */

const CAT_WORDS: Record<DecorCategory, string[]> = {
  tall: ["tall", "scenery"], bush: ["bush", "foliage"], rock: ["obstacle", "solid"], small: ["detail", "ground"], structure: ["building", "landmark", "large"],
  light: ["light", "glowing"], container: ["container", "breakable"], hanging: ["hanging", "ceiling"], wall: ["wall decoration", "interior"],
  furniture: ["furniture", "interior"], water: ["water", "shore"], sign: ["sign", "marker"],
};
const CAT_TILES: Record<DecorCategory, number> = { tall: 4, bush: 1.3, rock: 1.2, small: 0.6, structure: 5, light: 2, container: 1, hanging: 2.5, wall: 1.5, furniture: 1.2, water: 1, sign: 1.3 };
const CAT_SOLID: Partial<Record<DecorCategory, { w: number; h: number }>> = { tall: { w: 0.2, h: 0.15 }, rock: { w: 0.85, h: 0.6 }, structure: { w: 0.9, h: 0.5 }, container: { w: 0.85, h: 0.8 }, furniture: { w: 0.8, h: 0.5 } };
const ROLE_EXTRA: Record<DecorCategory, string[]> = { tall: ["tree"], bush: ["foliage"], rock: ["rock"], small: ["detail"], structure: ["building"], light: ["light"], container: ["container"], hanging: ["hanging"], wall: ["wall"], furniture: ["furniture"], water: ["water"], sign: ["sign"] };

function propEntry(biome: BiomeId, art: BiomeArt, cat: DecorCategory, raw: string): Entry {
  const { name, desc, color } = splitEntry(raw);
  const biomeWord = biome.replace(/_/g, " ");
  const isTree = cat === "tall" && /tree|pine|palm|oak|birch|willow|cypress|maple|beech|elm|snag/.test(desc + name);
  return {
    id: uid(`prop_${biome}_${slug(name)}`),
    kind: "prop",
    name: title(name),
    desc: `${desc.charAt(0).toUpperCase()}${desc.slice(1)}, a ${cat} prop for ${biomeWord} scenes.`,
    tags: makeTags([[...words(name)], [biomeWord, cat], art.theme, colorsIn(desc), [art.mood], CAT_WORDS[cat], words(desc).slice(0, 4)]),
    biomes: [biome],
    roles: [cat, ...(cat === "tall" ? (isTree ? ["tree"] : ["pillar"]) : ROLE_EXTRA[cat].filter((r) => r !== cat))],
    tiles: CAT_TILES[cat] * (cat === "tall" && !isTree ? 0.85 : 1),
    facing: "front",
    ...(cat === "light" || color ? { light: { r: cat === "light" ? 3 : 2, color: color ?? art.lightColor } } : {}),
    ...(CAT_SOLID[cat] ? { solid: CAT_SOLID[cat] } : {}),
    maxSize: cat === "structure" ? 640 : 448,
  };
}

function biomeJobs(biome: BiomeId): Job[] {
  const art = BIOME_ART[biome];
  const flavour = BIOMES[biome].desc;
  const group = `biome:${biome}`;
  const slice = SLICE_BIOMES.includes(biome);
  const jobs: Job[] = [];
  const what = `${biome.replace(/_/g, " ")} props (${flavour.toLowerCase().replace(/\.$/, "")})`;
  const promptItem = (e: string) => {
    const { desc } = splitEntry(e);
    return desc.length < 30 ? `${desc}, ${biome.replace(/_/g, " ")} style` : desc;
  };
  const sheet = (id: string, cols: number, rows: number, size: ImageSize, items: [DecorCategory, string][], extra?: string) => {
    if (!items.length) return;
    jobs.push({
      id: `${biome}_${id}`, group, slice, type: "sheet", model: SUN, size, quality: "medium", cols, rows,
      prompt: sheetPrompt({ what, cols, rows, items: items.map(([, e]) => promptItem(e)), extra }),
      entries: items.map(([c, e]) => propEntry(biome, art, c, e)),
    });
  };
  const pick = (cat: DecorCategory, from: number, n: number) => (art[cat] as string[]).slice(from, from + n).map((e) => [cat, e] as [DecorCategory, string]);
  sheet("tall", 4, 1, "1536x1024", [...pick("tall", 0, 3), ...pick("hanging", 0, 1)], "The tall objects fill most of the image height; the hanging object hangs down from the top of its cell.");
  sheet("ground", 3, 3, "1024x1024", [...pick("bush", 0, 3), ...pick("rock", 0, 3), ...pick("small", 0, 3)]);
  sheet("clutter", 3, 3, "1024x1024", [...pick("light", 0, 3), ...pick("container", 0, 3), ...pick("sign", 0, 2), ...pick("hanging", 1, 1)]);
  sheet("interior", 3, 2, "1536x1024", [...pick("wall", 0, 2), ...pick("furniture", 0, 2), ...pick("water", 0, 2)]);
  sheet("structures_a", 2, 1, "1536x1024", pick("structure", 0, 2), "Each is a large set piece drawn complete, filling most of its half of the image.");
  sheet("structures_b", 2, 1, "1536x1024", pick("structure", 2, 2), "Each is a large set piece drawn complete, filling most of its half of the image.");

  const bw = biome.replace(/_/g, " ");
  const texParts: ["ground" | "wall" | "floor" | "path", "top" | "side"][] = [["ground", "side"], ["wall", "side"], ["floor", "top"], ["path", "top"]];
  for (const [part, view] of texParts) {
    const subject = art.tex[part];
    jobs.push({
      id: `${biome}_tex_${part}`, group, slice, type: "texture", model: FLARE, size: "1024x1024", quality: "medium", cols: 1, rows: 1,
      prompt: texturePrompt(subject, view),
      entries: [{
        id: `tex_${biome}_${part}`, kind: "texture", name: title(`${bw} ${part}`),
        desc: `Seamless ${part} texture for ${bw}: ${subject}.`,
        tags: makeTags([[part, "texture", "seamless", "tileable", bw], art.theme, colorsIn(subject), words(subject).slice(0, 5), [view === "top" ? "top view" : "side view", art.mood]]),
        biomes: [biome], roles: [part, "terrain"], tiles: 1, facing: "none",
      }],
    });
  }
  jobs.push({
    id: `${biome}_cap`, group, slice, type: "strip", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
    prompt: stripPrompt(art.cap),
    entries: [{ id: `cap_${biome}`, kind: "cap", name: title(`${bw} cap`), desc: `Top-edge strip for ${bw} terrain: ${art.cap}.`, tags: makeTags([["cap", "edge", "strip", "terrain top", bw], art.theme, colorsIn(art.cap), words(art.cap).slice(0, 5)]), biomes: [biome], roles: ["cap"], tiles: 0.5, facing: "none" }],
  });
  jobs.push({
    id: `${biome}_platform`, group, slice, type: "strip", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
    prompt: stripPrompt(art.platform),
    entries: [{ id: `plat_${biome}`, kind: "texture", name: title(`${bw} platform`), desc: `Horizontally tiling platform strip for ${bw}: ${art.platform}.`, tags: makeTags([["platform", "ledge", "strip", bw], art.theme, colorsIn(art.platform), words(art.platform).slice(0, 5), ["side view"]]), biomes: [biome], roles: ["platform"], tiles: 0.75, facing: "none" }],
  });
  for (const depth of ["far", "mid", "near"] as const) {
    const subject = art.backdrop[depth];
    jobs.push({
      id: `${biome}_bg_${depth}`, group, slice, type: "backdrop", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
      prompt: backdropPrompt(subject, depth),
      entries: [{ id: `bg_${biome}_${depth}`, kind: "backdrop", name: title(`${bw} ${depth} layer`), desc: `${title(depth)} parallax layer for ${bw}: ${subject}.`, tags: makeTags([["backdrop", "parallax", depth, bw], art.theme, colorsIn(subject), words(subject).slice(0, 5), ["silhouette", art.mood]]), biomes: [biome], roles: [depth, "backdrop"], tiles: depth === "far" ? 8 : depth === "mid" ? 7 : 6, facing: "none" }],
    });
  }
  return jobs;
}

/* -------------------------------------------------------------- characters */

const NPC_POSES = ["standing idle", "walking with left foot forward", "walking with right foot forward", "hopping happily with both feet off the ground", "talking with one hand raised in a friendly gesture", "startled and leaning back in surprise"];
const ANIM_HERO: AnimName[] = ["idle", "walk", "walk", "jump", "attack", "hurt"];
const ANIM_NPC: AnimName[] = ["idle", "walk", "walk", "jump", "cast", "hurt"];
const ANIM_ENEMY: AnimName[] = ["idle", "walk", "walk", "tell", "attack", "hurt"];
const ANIM_BOSS: AnimName[] = ["idle", "tell", "attack", "hurt"];

export function biomesForThemes(themes: string[]): string[] {
  const out = new Set<string>();
  for (const t of themes) for (const b of THEME_BIOMES[t] ?? (t in BIOMES ? [t] : [])) out.add(b);
  return [...out];
}

export function characterJob(c: CharacterDef, npc: boolean): Job {
  const small = c.roles.includes("animal") || c.roles.includes("child") || c.roles.includes("spirit");
  return {
    id: c.id, group: npc ? "npcs" : "heroes", slice: !!c.slice, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: posePrompt({ subject: c.subject, cols: 3, rows: 2, poses: npc ? NPC_POSES : HERO_POSES }),
    anims: npc ? ANIM_NPC : ANIM_HERO, height: 320,
    entries: [{
      id: c.id, kind: "character", name: c.name,
      desc: `${npc ? "NPC" : "Playable hero"}: ${c.subject}.`,
      tags: makeTags([[...words(c.name)], [npc ? "npc" : "hero", npc ? "villager" : "player"], c.themes, c.roles, colorsIn(c.subject), words(c.subject).slice(0, 6), ["chibi", "character"]]),
      biomes: biomesForThemes(c.themes), roles: [npc ? "npc" : "hero", ...c.roles], tiles: small ? 1.2 : 1.5, facing: "right",
      ...(c.roles.includes("spirit") ? { light: { r: 2, color: "#bfe6ff" } } : {}),
    }],
  };
}

function enemyJobs(): Job[] {
  return ENEMIES.map((e): Job => {
    const flying = e.roles.includes("flying");
    const tiles = e.archetypes.includes("brute") ? 2 : e.archetypes.includes("swarm") ? 0.7 : e.archetypes.includes("spawner") ? 1.5 : 1.1;
    return {
      id: e.id, group: "enemies", slice: !!e.slice, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
      prompt: posePrompt({ subject: `${e.subject}, a ${e.theme}-themed game enemy, cute but menacing`, cols: 3, rows: 2, poses: flying ? FLYER_POSES : ENEMY_POSES, scale: "compact chunky proportions" }),
      anims: ANIM_ENEMY, height: Math.round(Math.min(320, 160 + tiles * 90)),
      entries: [{
        id: e.id, kind: "enemy", name: e.name,
        desc: `A ${e.theme} enemy, ${e.subject}; suits the ${e.archetypes.join(", ")} archetype${e.archetypes.length > 1 ? "s" : ""}.`,
        tags: makeTags([[...words(e.name)], ["enemy", e.theme], e.archetypes, e.roles, colorsIn(e.subject), words(e.subject).slice(0, 5), ["monster"]]),
        biomes: THEME_BIOMES[e.theme] ?? [], roles: [...e.roles, ...e.archetypes], tiles, facing: "right",
        ...(/glow|flame|fire|lantern|magma|ember|laser/.test(e.subject) ? { light: { r: 1.5, color: /green/.test(e.subject) ? "#90ff90" : /blue|ice|frost/.test(e.subject) ? "#a0d8ff" : "#ffa040" } } : {}),
      }],
    };
  });
}

function bossJobs(): Job[] {
  return BOSSES.map((b): Job => ({
    id: b.id, group: "bosses", slice: !!b.slice, type: "poses", model: SUN, size: "1536x1024", quality: "high", cols: 2, rows: 2,
    prompt: posePrompt({ subject: `${b.subject}, a huge imposing ${b.theme}-themed boss monster with a striking silhouette`, cols: 2, rows: 2, poses: BOSS_POSES, scale: "massive heavy proportions, menacing but storybook-friendly" }),
    anims: ANIM_BOSS, height: 600,
    entries: [{
      id: b.id, kind: "boss", name: b.name,
      desc: `A ${b.theme} boss, ${b.subject}; suits ${b.patterns.join(", ")} attack patterns.`,
      tags: makeTags([[...words(b.name)], ["boss", b.theme], b.roles, b.patterns, colorsIn(b.subject), words(b.subject).slice(0, 4), ["giant", "monster"]]),
      biomes: THEME_BIOMES[b.theme] ?? [], roles: ["boss", ...b.roles, ...b.patterns], tiles: b.roles.includes("giant") ? 4 : 3.2, facing: "right",
    }],
  }));
}

/* ------------------------------------------------------------------- items */

function chunk<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

export function grid(n: number, maxCols: number): { cols: number; rows: number } {
  const cols = Math.min(maxCols, n);
  return { cols, rows: Math.ceil(n / cols) };
}

const ITEM_ROLE: Record<string, string> = { key: "key", consumable: "consumable", quest: "quest item", currency: "currency", ability: "ability", upgrade: "upgrade", weapon: "weapon", collectible: "collectible", heal: "healing" };

function itemJobs(): Job[] {
  // Round-robin across kinds so the first sheets (the vertical slice) cover every kind.
  const lists = Object.entries(ITEMS).map(([k, v]) => v.map((e) => ({ kind: k, e })));
  const flat: { kind: string; e: string }[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) flat.push(l[i]);
  return chunk(flat, 16).map((items, si): Job => {
    const { cols, rows } = grid(items.length, 4);
    return {
      id: `items_${String(si + 1).padStart(2, "0")}`, group: "items", slice: si < 4, type: "sheet", model: SUN, size: "1024x1024", quality: "medium", cols, rows,
      prompt: sheetPrompt({ what: "game item icons", cols, rows, items: items.map((x) => splitEntry(x.e).desc), view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view." }),
      entries: items.map(({ kind, e }): Entry => {
        const { name, desc } = splitEntry(e);
        return {
          id: uid(`itm_${slug(name)}`), kind: "item", name: title(name),
          desc: `${desc.charAt(0).toUpperCase()}${desc.slice(1)}, an item icon for a ${kind} item.`,
          tags: makeTags([[...words(name)], ["item", "icon", kind, ITEM_ROLE[kind]], colorsIn(desc), words(desc).slice(0, 5), ["pickup", "inventory"]]),
          biomes: [], roles: [kind, "item"], tiles: 0.6, facing: "none",
          ...(/glow|shining|sparkl|star|flame/.test(desc) ? { light: { r: 1, color: "#fff0b0" } } : {}),
        };
      }),
    };
  });
}

function weaponJobs(): Job[] {
  const v = chunk(WEAPONS_VERTICAL, 6).map((items, si): Job => ({
    id: `weapons_v_${si + 1}`, group: "weapons", slice: si < 2, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: items.length, rows: 1,
    prompt: sheetPrompt({ what: "held weapons and tools", cols: items.length, rows: 1, items: items.map((e) => splitEntry(e).desc), view: "Each drawn perfectly vertical, pointing straight up, with the handle or grip at the bottom, as a held game sprite, consistent scale and style. They fill most of the image height." }),
    entries: items.map((e): Entry => {
      const { name, desc } = splitEntry(e);
      return { id: uid(`wpn_${slug(name)}`), kind: "weapon", name: title(name), desc: `Held weapon sprite: ${desc}, drawn upright with the grip at the bottom.`, tags: makeTags([[...words(name)], ["weapon", "held", "vertical"], colorsIn(desc), words(desc).slice(0, 5), ["equipment", "melee"]]), biomes: [], roles: ["weapon", "vertical", ...(/bow/.test(name) ? ["ranged"] : /staff|wand/.test(name) ? ["magic"] : ["melee"])], tiles: /great|halberd|spear|trident|staff|longbow|pole/.test(name) ? 1.6 : 1, facing: "none", pivot: "grip" as const };
    }),
  }));
  const h: Job = {
    id: "weapons_h_1", group: "weapons", slice: true, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 3,
    prompt: sheetPrompt({ what: "held ranged weapons", cols: 3, rows: 3, items: WEAPONS_HORIZONTAL.map((e) => splitEntry(e).desc), view: "Each drawn horizontally in side view pointing to the right, as a held game sprite, consistent scale and style." }),
    entries: WEAPONS_HORIZONTAL.map((e): Entry => {
      const { name, desc } = splitEntry(e);
      return { id: uid(`wpn_${slug(name)}`), kind: "weapon", name: title(name), desc: `Held ranged weapon sprite: ${desc}, pointing right.`, tags: makeTags([[...words(name)], ["weapon", "held", "ranged", "gun"], colorsIn(desc), words(desc).slice(0, 5), ["equipment", "shooter"]]), biomes: [], roles: ["weapon", "horizontal", "ranged"], tiles: 0.8, facing: "right", pivot: "grip" as const };
    }),
  };
  return [...v, h];
}

function fxJobs(): Job[] {
  const mk = (list: string[], kind: "projectile" | "effect", prefix: string) =>
    chunk(list, 16).map((items, si): Job => {
      const { cols, rows } = grid(items.length, 4);
      return {
        id: `${kind}s_${si + 1}`, group: "fx", slice: si === 0, type: "sheet", model: SUN, size: "1024x1024", quality: "medium", cols, rows,
        prompt: sheetPrompt({ what: kind === "projectile" ? "game projectiles" : "game visual effects", cols, rows, items: items.map((e) => splitEntry(e).desc), view: kind === "projectile" ? "Each a compact projectile seen from the side, moving to the right, consistent style." : "Each a bold stylised effect drawing with soft painted edges, consistent style." }),
        entries: items.map((e): Entry => {
          const { name, desc } = splitEntry(e);
          const element = /fire|flame|explosion/.test(desc) ? "fire" : /ice|frost|snow/.test(desc) ? "ice" : /poison|spore/.test(desc) ? "poison" : /lightning|electric/.test(desc) ? "electric" : /arcane|magic|purple/.test(desc) ? "arcane" : "none";
          return { id: uid(`${prefix}_${slug(name)}`), kind, name: title(name), desc: `${desc.charAt(0).toUpperCase()}${desc.slice(1)}.`, tags: makeTags([[...words(name)], [kind, element === "none" ? "physical" : element], colorsIn(desc), words(desc).slice(0, 5), kind === "projectile" ? ["shot", "bullet", "attack"] : ["vfx", "combat", "burst"]]), biomes: [], roles: [kind, element], tiles: kind === "projectile" ? 0.5 : 1.2, facing: kind === "projectile" ? "right" : "none", ...(element !== "none" || /glow|laser|plasma|spark/.test(desc) ? { light: { r: 1, color: element === "fire" ? "#ff9040" : element === "ice" ? "#a0e0ff" : element === "poison" ? "#90ff70" : element === "electric" ? "#fff070" : "#c090ff" } } : {}) };
        }),
      };
    });
  return [...mk(PROJECTILES, "projectile", "prj"), ...mk(EFFECTS, "effect", "fx")];
}

function objectJobs(): Job[] {
  const jobs: Job[] = [];
  for (const fam of Object.keys(FAMILIES) as Family[]) {
    const F = FAMILIES[fam];
    const entryFor = (o: (typeof OBJECTS)[number], d: string): Entry => ({
      id: `obj_${o.type}_${fam}`, kind: "prop", name: title(`${F.label.split(" ")[0]} ${o.type.replace(/_/g, " ")}`),
      desc: `${title(o.type.replace(/_/g, " "))} object in the ${F.label} family: ${d}.`,
      tags: makeTags([[o.type.replace(/_/g, " "), "object", "interactive"], F.tags, words(o.type), colorsIn(d), words(d).slice(0, 5), o.states ?? []]),
      biomes: F.biomes, roles: ["object", o.type, fam], tiles: o.tiles, facing: "front",
      ...(o.light ? { light: { r: 3, color: o.light } } : {}), ...(o.solid ? { solid: o.solid } : {}),
      pivot: o.type === "saw" ? "center" : "bottom",
    });
    const stateful = OBJECTS.filter((o) => o.states);
    chunk(stateful, 4).forEach((group, si) => {
      jobs.push({
        id: `objects_${fam}_states_${si + 1}`, group: "objects", slice: true, type: "states", model: SUN, size: "1536x1024", quality: "medium", cols: group.length, rows: 2,
        prompt: statePrompt({ what: `${F.label} game objects`, items: group.map((o) => ({ a: (o.desc[fam] as [string, string])[0], b: (o.desc[fam] as [string, string])[1] })) }),
        entries: group.map((o) => ({ ...entryFor(o, (o.desc[fam] as [string, string])[0]), states: o.states })),
      });
    });
    const still = OBJECTS.filter((o) => !o.states);
    const { cols, rows } = grid(still.length, 4);
    jobs.push({
      id: `objects_${fam}_static`, group: "objects", slice: true, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols, rows,
      prompt: sheetPrompt({ what: `${F.label} game objects`, cols, rows, items: still.map((o) => o.desc[fam] as string) }),
      entries: still.map((o) => entryFor(o, o.desc[fam] as string)),
    });
  }
  return jobs;
}

/** Every job in priority order: the vertical slice first, then everything else. */
export function allJobs(): Job[] {
  uid = uniqueIds();
  // Biomes with an art set; the open-world biomes join when A1 (docs/OPENWORLD-ASSETS.md) writes theirs.
  const biomes = (Object.keys(BIOMES) as BiomeId[]).filter((b) => BIOME_ART[b]);
  const jobs = [
    ...biomes.flatMap(biomeJobs),
    ...HEROES.map((c) => characterJob(c, false)),
    ...NPCS.map((c) => characterJob(c, true)),
    ...enemyJobs(),
    ...bossJobs(),
    ...itemJobs(),
    ...weaponJobs(),
    ...fxJobs(),
    ...objectJobs(),
    // Open world last, so older ids never change (docs/OPENWORLD-ASSETS.md).
    ...openWorldJobs(uid),
    // Fleshing-out art (docs/FLESHOUT.md, A2) after that, for the same reason.
    ...fleshJobs(uid),
    ...feedbackJobs(uid),
    ...cultureJobs(uid),
  ];
  return [...jobs.filter((j) => j.slice), ...jobs.filter((j) => !j.slice)];
}

export function categoriesCovered(): Record<string, DecorCategory[]> {
  const out: Record<string, DecorCategory[]> = {};
  for (const b of Object.keys(BIOMES) as BiomeId[]) out[b] = BIOME_ART[b] ? (Object.keys(DECOR_CATEGORIES) as DecorCategory[]).filter((c) => (BIOME_ART[b][c] as string[]).length > 0) : [];
  return out;
}

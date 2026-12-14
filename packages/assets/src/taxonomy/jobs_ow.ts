/**
 * Generation jobs for open-world art (docs/OPENWORLD-ASSETS.md). Built after
 * every older job so that the id de-duplication of the older taxonomy never
 * changes: existing library ids stay exactly as they were.
 */
import type { AnimName } from "@gen/spec";
import { VEHICLE } from "@gen/spec";
import type { ImageModel, ImageSize } from "../client";
import { BOSS_POSES, ENEMY_POSES, FLYER_POSES, HERO_POSES, dirPrompt, posePrompt, sheetPrompt, statePrompt, stripPrompt, texturePrompt } from "../style";
import type { CharacterDef } from "./characters";
import { THEME_BIOMES } from "./enemies";
import type { Entry, Job } from "./jobs";
import { MODERN_BOSSES, MODERN_ENEMIES, MODERN_HEROES, MODERN_NPCS } from "./modern";
import {
  AMMO_MONEY, BLOCK_TEXTURES, FACADES, GUNS_A, GUN_ICONS, MATERIALS, MODERN_FURNITURE, NATURAL_ROADS, OW_EFFECTS, OW_OBJECTS, PLANTS, POIS,
  STATIONS_A, STATIONS_B, STATIONS_LIT, STREET_ICONS, STREET_MELEE, STREET_TEX, TOOL_KINDS_ART, TOOL_NOUN, TOOL_TIERS, type Row,
} from "./openworld";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";
import { VEHICLES, WRECKS } from "./vehicles";

export const SUN: ImageModel = "gpt-image-2.6-sunburst";
export const FLARE: ImageModel = "gpt-image-2.6-flare";
export type Uid = (id: string) => string;

const roles = (r: string) => r.split(",").map((x) => x.trim()).filter(Boolean);

/* ---------------------------------------------------------------- vehicles */

/** Light colour of vehicles with roof lights (the renderer flashes it while the siren runs). */
const SIREN_LIGHT = { r: 2, color: "#7fb0ff" };
const VEHICLE_THEME_ROLES = ["police", "law", "siren", "taxi", "medical", "pirate", "horse", "civilian", "modern", "scifi", "fantasy"];

function vehicleJobs(): Job[] {
  const jobs: Job[] = VEHICLES.map((v): Job => ({
    id: v.id, group: "vehicles", slice: false, type: "dirs", model: SUN, size: "1536x1024", quality: "high", cols: 3, rows: 2,
    prompt: dirPrompt({ subject: v.subject }),
    entries: [{
      id: v.id, kind: "vehicle", name: v.name,
      desc: `${v.kind === "mount" ? "Mount" : "Vehicle"}: ${v.subject}. Directional sprite set: five angled views and a top view.`,
      tags: makeTags([[...words(v.name)], ["vehicle", v.kind.replace(/_/g, " ")], v.themes, colorsIn(v.subject), words(v.subject).slice(0, 6), ["directional"]]),
      biomes: [], roles: [v.kind, "vehicle", ...v.themes.filter((t) => VEHICLE_THEME_ROLES.includes(t))],
      // Vehicles: `tiles` is the length in tiles, the sim's collider length for the kind.
      tiles: VEHICLE.kind[v.kind].w, facing: "none",
      ...(v.themes.includes("siren") ? { light: SIREN_LIGHT } : {}),
    }],
  }));
  jobs.push({
    id: "veh_wrecks", group: "vehicles", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "high", cols: 3, rows: 1,
    prompt: sheetPrompt({
      what: "burnt-out vehicle wrecks", cols: 3, rows: 1, items: WRECKS.map((w) => w.subject),
      view: "Each seen from above at about a fifty degree downward angle in a front three-quarter view, front toward the lower right, consistent scale and style. No fire, no lettering, no logos.",
    }),
    entries: WRECKS.map((w): Entry => ({
      id: w.id, kind: "vehicle", name: w.name, desc: `Wrecked vehicle for every ${w.cls} of that size class: ${w.subject}.`,
      tags: makeTags([[...words(w.name)], ["wreck", "vehicle", "burnt", w.cls], colorsIn(w.subject), words(w.subject).slice(0, 5), ["destroyed", "debris"]]),
      biomes: [], roles: ["wreck", w.cls], tiles: VEHICLE.kind[w.cls].w, facing: "none", alias: ["wreck"],
    })),
  });
  return jobs;
}

/* -------------------------------------------------------------- characters */

/** The modern cast's biomes: the three city biomes and the old town. */
export const MODERN_BIOMES = ["downtown", "suburbs", "harbor", "city"];
const OW_THEME_BIOMES: Record<string, string[]> = { ...THEME_BIOMES, modern: MODERN_BIOMES, night: ["forest", "meadow", "swamp", "mountain", "farm", "suburbs", "autumn_woods"] };
export const ADULT = "adult proportions, a grown-up figure about five heads tall in the same painted storybook style";
const NPC_POSES_M = ["standing idle", "walking with left foot forward", "walking with right foot forward", "talking with one hand raised in a friendly gesture", "waving hello with one hand high", "startled and flinching back with hands up"];
const ANIM_HERO: AnimName[] = ["idle", "walk", "walk", "jump", "attack", "hurt"];
const ANIM_NPC_M: AnimName[] = ["idle", "walk", "walk", "cast", "cast", "hurt"];
export const ANIM_ENEMY: AnimName[] = ["idle", "walk", "walk", "tell", "attack", "hurt"];
export const ANIM_BOSS: AnimName[] = ["idle", "tell", "attack", "hurt"];

export function modernCharacterJob(c: CharacterDef, npc: boolean): Job {
  return {
    id: c.id, group: "modern", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: posePrompt({ subject: `${c.subject}, plain clothes with no logos or lettering`, cols: 3, rows: 2, poses: npc ? NPC_POSES_M : HERO_POSES, scale: ADULT }),
    anims: npc ? ANIM_NPC_M : ANIM_HERO, height: 320,
    entries: [{
      id: c.id, kind: "character", name: c.name, desc: `${npc ? "NPC" : "Playable hero"}: ${c.subject}.`,
      tags: makeTags([[...words(c.name)], [npc ? "npc" : "hero", "modern", "adult"], c.themes, c.roles.filter((r) => r !== "modern"), colorsIn(c.subject), words(c.subject).slice(0, 6), ["character"]]),
      biomes: c.themes.includes("western") ? [...MODERN_BIOMES, "desert", "farm"] : MODERN_BIOMES, roles: [npc ? "npc" : "hero", ...c.roles], tiles: 1.6, facing: "right",
    }],
  };
}

function modernEnemyJobs(): Job[] {
  return MODERN_ENEMIES.map((e): Job => {
    const flying = e.roles.includes("flying");
    const human = e.roles.includes("humanoid");
    const tiles = e.archetypes.includes("brute") ? 1.8 : e.archetypes.includes("swarm") ? 0.9 : human ? 1.6 : 1.2;
    return {
      id: e.id, group: "modern", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
      prompt: posePrompt({
        subject: human
          ? `${e.subject}, a game enemy, stern but not scary, plain uniform or clothes with no logos, lettering or words`
          : `${e.subject}, a night creature game enemy, eerie but storybook-friendly`,
        cols: 3, rows: 2, poses: flying ? FLYER_POSES : ENEMY_POSES, scale: human ? ADULT : "compact chunky proportions",
      }),
      anims: ANIM_ENEMY, height: Math.round(Math.min(320, 160 + tiles * 90)),
      entries: [{
        id: e.id, kind: "enemy", name: e.name,
        desc: `A ${e.theme} enemy, ${e.subject}; suits the ${e.archetypes.join(", ")} archetype${e.archetypes.length > 1 ? "s" : ""}.`,
        tags: makeTags([[...words(e.name)], ["enemy", e.theme], e.archetypes, e.roles.filter((r) => r !== "humanoid"), colorsIn(e.subject), words(e.subject).slice(0, 5)]),
        biomes: OW_THEME_BIOMES[e.theme] ?? [], roles: [...e.roles, ...e.archetypes], tiles, facing: "right",
        ...(/glow|smoulder|ember|light/.test(e.subject) ? { light: { r: 1.5, color: /green/.test(e.subject) ? "#90ff90" : /orange|ember|smoulder/.test(e.subject) ? "#ffa040" : "#d0e0ff" } } : {}),
      }],
    };
  });
}

function modernBossJobs(): Job[] {
  return MODERN_BOSSES.map((b): Job => ({
    id: b.id, group: "modern", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "high", cols: 2, rows: 2,
    prompt: posePrompt({
      subject: `${b.subject}, a huge imposing ${b.roles.includes("modern") ? "modern-day" : b.theme} boss with a striking silhouette${b.roles.includes("modern") ? ", an adult, plain clothes with no logos or lettering" : ""}`,
      cols: 2, rows: 2, poses: BOSS_POSES, scale: "massive heavy proportions, menacing but storybook-friendly",
    }),
    anims: ANIM_BOSS, height: 600,
    entries: [{
      id: b.id, kind: "boss", name: b.name, desc: `A ${b.theme} boss, ${b.subject}; suits ${b.patterns.join(", ")} attack patterns.`,
      tags: makeTags([[...words(b.name)], ["boss", b.theme], b.roles, b.patterns, colorsIn(b.subject), words(b.subject).slice(0, 4), ["giant"]]),
      biomes: OW_THEME_BIOMES[b.theme] ?? [], roles: ["boss", ...b.roles, ...b.patterns], tiles: b.roles.includes("giant") ? 4 : 3.2, facing: "right",
      ...(/glow/.test(b.subject) ? { light: { r: 2, color: "#ffa040" } } : {}),
    }],
  }));
}

/* ------------------------------------------------------------------- items */

export interface RowBase extends Omit<Entry, "id" | "name" | "desc" | "tags"> {
  tagWords: string[];
  descOf: (d: string) => string;
}

export function rowEntry(uid: Uid, prefix: string, row: Row, base: RowBase): Entry {
  const { name, desc } = splitEntry(row[0]);
  const extra = roles(row[1]);
  const { roles: baseRoles, tagWords, descOf, ...rest } = base;
  return {
    ...rest,
    id: uid(`${prefix}_${slug(name)}`), name: title(name), desc: descOf(desc),
    tags: makeTags([[...words(name)], tagWords, extra.filter((r) => !r.includes("_")), colorsIn(desc), words(desc).slice(0, 5)]),
    roles: [...new Set([...baseRoles, ...extra])],
  };
}

export function iconJob(uid: Uid, id: string, rows: Row[], cols: number): Job {
  const r = Math.ceil(rows.length / cols);
  return {
    id, group: "ow_items", slice: false, type: "sheet", model: FLARE, size: "1024x1024", quality: "medium", cols, rows: r,
    prompt: sheetPrompt({ what: "game item icons", cols, rows: r, items: rows.map((x) => splitEntry(x[0]).desc), view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view. No lettering, no numbers, no logos." }),
    entries: rows.map((row) => rowEntry(uid, "itm", row, {
      kind: "item", biomes: [], roles: ["item"], tiles: 0.6, facing: "none", tagWords: ["item", "icon", "inventory"],
      descOf: (d) => `${d.charAt(0).toUpperCase()}${d.slice(1)}, an inventory icon.`,
      ...(/glow/.test(row[0]) ? { light: { r: 1, color: "#ffd080" } } : {}),
    })),
  };
}

export function heldJob(uid: Uid, id: string, rows: Row[], vertical: boolean, what: string, cols = rows.length): Job {
  const nrows = Math.ceil(rows.length / cols);
  return {
    id, group: "ow_items", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({
      what, cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc),
      view: vertical
        ? "Each drawn perfectly vertical, pointing straight up, with the handle or grip at the bottom, as a held game sprite, consistent scale and style. They fill most of the image height."
        : "Each drawn horizontally in side view pointing to the right, as a held game sprite, consistent scale and style. No lettering, no logos.",
    }),
    entries: rows.map((row) => rowEntry(uid, "wpn", row, {
      kind: "weapon", biomes: [], roles: ["weapon", vertical ? "vertical" : "horizontal", vertical ? "melee" : "ranged"], tiles: vertical ? 1.1 : 0.8,
      facing: vertical ? "none" : "right", pivot: "grip", tagWords: ["weapon", "held", vertical ? "melee" : "ranged"],
      descOf: (d) => `Held weapon sprite: ${d}, ${vertical ? "drawn upright with the grip at the bottom" : "pointing right"}.`,
    })),
  };
}

function itemJobsOw(uid: Uid): Job[] {
  // Not generated: the held rocket launcher, flamethrower and taser (GUNS_B) and the gun icons; the image
  // provider declined both sheets, also in a plainer rewording. Only the melee part of the icon sheet is made.
  const jobs: Job[] = [
    heldJob(uid, "ow_guns_a", GUNS_A, false, "storybook game weapon props"),
    heldJob(uid, "ow_melee_street", STREET_MELEE, true, "held melee weapons"),
    iconJob(uid, "ow_icons_melee", GUN_ICONS.filter((r) => r[1].includes("melee_swing")), 3),
    iconJob(uid, "ow_icons_ammo_money", AMMO_MONEY, 4),
    iconJob(uid, "ow_icons_street", STREET_ICONS, 4),
  ];
  // Effects: three are projectiles (they fly right); the paint splash is the only red effect.
  jobs.push({
    id: "ow_effects", group: "ow_items", slice: false, type: "sheet", model: SUN, size: "1024x1024", quality: "medium", cols: 3, rows: 3,
    prompt: sheetPrompt({ what: "game visual effects", cols: 3, rows: 3, items: OW_EFFECTS.map((x) => splitEntry(x[0]).desc), view: "Each a bold stylised effect drawing with soft painted edges, consistent style." }),
    entries: OW_EFFECTS.map((row) => {
      const proj = row[1].startsWith("projectile");
      return rowEntry(uid, proj ? "prj" : "fx", row, {
        kind: proj ? "projectile" : "effect", biomes: [], roles: [proj ? "projectile" : "effect"], tiles: proj ? 0.5 : 1.2, facing: proj ? "right" : "none",
        tagWords: proj ? ["projectile", "shot", "attack"] : ["effect", "vfx", "combat"], descOf: (d) => `${d.charAt(0).toUpperCase()}${d.slice(1)}.`,
        ...(/flame|fire|flash|spark|tracer|siren|rocket/.test(row[0]) ? { light: { r: 1, color: /siren/.test(row[0]) ? "#7fb0ff" : "#ffb050" } } : {}),
      });
    }),
  });
  // Tools: icons in five tiers, then held picks and axes.
  const toolRows: Row[] = TOOL_KINDS_ART.flatMap((k) => TOOL_TIERS.map((t): Row => [`${t.word} ${k}: a ${t.word} ${TOOL_NOUN[k]} ${t.desc}`, `${k === "sword" ? "weapon" : "tool"},${k},tier${t.tier},${t.word}`]));
  jobs.push(iconJob(uid, "ow_icons_tools_1", toolRows.slice(0, 12), 4), iconJob(uid, "ow_icons_tools_2", toolRows.slice(12), 4));
  for (const k of ["pick", "axe"] as const) {
    const held = TOOL_TIERS.map((t): Row => [`held ${t.word} ${k}: a ${t.word} ${TOOL_NOUN[k]} ${t.desc}`, `tool,${k},tier${t.tier},${t.word},melee_swing`]);
    jobs.push(heldJob(uid, `ow_held_${k}s`, held, true, "held tools", k === "pick" ? 3 : held.length));
  }
  jobs.push(iconJob(uid, "ow_icons_materials_1", MATERIALS.slice(0, 12), 4), iconJob(uid, "ow_icons_materials_2", MATERIALS.slice(12), 4));
  return jobs;
}

/* ------------------------------------------------------------------ blocks */

/** A facade tile with nothing at its edges: one storey, one opening in the middle, plain wall all round. */
const FACADE_VIEW = "seen straight on as a flat front elevation with no perspective. The tile is exactly one storey of the wall and repeats left to right along the wall and once per floor. Exactly ONE window or opening, centred in the tile and no wider than half of it; the outer fifth of the tile on all four sides is plain wall material only, so nothing is cut by an edge; any ledge, sill or trim line sits well inside the tile. No ground, no roofline, no sky, no plants, nothing that appears only once on a real building. Soft flat brushwork";

export function textureJob(id: string, group: string, entry: Entry, subject: string, view: "top" | "front" | "facade"): Job {
  return {
    id, group, slice: false, type: "texture", model: FLARE, size: "1024x1024", quality: "medium", cols: 1, rows: 1,
    ...(view === "facade" ? { seam: "match" as const } : {}),
    prompt: view === "facade" ? texturePrompt(`${subject}, ${FACADE_VIEW}`, "side") : view === "front"
      ? texturePrompt(`${subject}, seen straight on as a flat front elevation with no perspective, tiling left to right along the wall and top to bottom one storey per tile`, "side")
      : texturePrompt(subject, view),
    entries: [entry],
  };
}

export interface PropBase {
  roles: string[];
  tiles: (r: Row) => number;
  biomes?: string[];
  tagWords: string[];
}

export function propSheet(uid: Uid, id: string, group: string, rows: Row[], cols: number, nrows: number, size: ImageSize, what: string, base: PropBase, extra?: string): Job {
  return {
    id, group, slice: false, type: "sheet", model: SUN, size, quality: "medium", cols, rows: nrows,
    prompt: sheetPrompt({ what, cols, rows: nrows, items: rows.map((x) => splitEntry(x[0]).desc), extra: extra ?? "No lettering, no logos." }),
    entries: rows.map((row) => rowEntry(uid, "prop", row, {
      kind: "prop", biomes: base.biomes ?? [], roles: base.roles, tiles: base.tiles(row), facing: "front", tagWords: base.tagWords,
      descOf: (d) => `${d.charAt(0).toUpperCase()}${d.slice(1)}.`,
      ...(/glow|lantern|neon/.test(row[0]) ? { light: { r: 3, color: "#ffd27a" } } : {}),
      ...(/structure|station|bed|storage|door|furniture/.test(row[1]) || base.roles.includes("structure") ? { solid: { w: 0.85, h: 0.6 } } : {}),
    })),
  };
}

function blockJobs(uid: Uid): Job[] {
  const jobs: Job[] = BLOCK_TEXTURES.map(([name, subject, r]) => {
    const rs = roles(r);
    return textureJob(`ow_block_${slug(name)}`, "ow_blocks", {
      id: `tex_blk_${slug(name)}`, kind: "texture", name: title(`${name} block`), desc: `Block texture, top view, drawn on cubes and tiles: ${subject}.`,
      tags: makeTags([[...words(name)], ["block", "texture", "seamless", "top view"], rs, colorsIn(subject), words(subject).slice(0, 5)]),
      biomes: [], roles: ["block", ...rs], tiles: 1, facing: "none",
      ...(rs.includes("glowing") ? { light: { r: 2, color: "#ffa040" } } : {}),
    }, subject, "top");
  });
  const tiles = (row: Row) => (/door|loom|lantern|bed/.test(row[0]) ? 1.6 : 1.1);
  jobs.push(propSheet(uid, "ow_plants", "ow_blocks", PLANTS, 3, 2, "1536x1024", "harvestable plants", { roles: ["block"], tiles: (r) => (/tall/.test(r[0]) ? 1.3 : 1), tagWords: ["plant", "block", "harvest", "nature"] }));
  jobs.push(propSheet(uid, "ow_stations_a", "ow_blocks", STATIONS_A, 3, 2, "1536x1024", "crafting stations and furniture", { roles: ["block"], tiles, tagWords: ["station", "block", "crafting"] }));
  jobs.push(propSheet(uid, "ow_stations_b", "ow_blocks", STATIONS_B, 3, 1, "1536x1024", "placeable objects", { roles: ["block"], tiles, tagWords: ["placeable", "block", "building"] }));
  jobs.push({
    id: "ow_stations_lit", group: "ow_blocks", slice: false, type: "states", model: SUN, size: "1536x1024", quality: "medium", cols: STATIONS_LIT.length, rows: 2,
    prompt: statePrompt({ what: "crafting stations", items: STATIONS_LIT.map((x) => ({ a: x.off, b: x.on })) }),
    entries: STATIONS_LIT.map((x): Entry => ({
      id: uid(`prop_${slug(x.name)}`), kind: "prop", name: title(x.name), desc: `${title(x.name)} station, unlit (off) and lit (on): ${x.off}.`,
      tags: makeTags([[...words(x.name)], ["station", "block", "crafting"], roles(x.roles), ["off", "on", "fire"], colorsIn(x.on)]),
      biomes: [], roles: ["block", ...roles(x.roles)], tiles: 1.3, facing: "front", states: ["off", "on"], light: { r: 3, color: "#ffa040" }, solid: { w: 0.85, h: 0.6 },
    })),
  });
  return jobs;
}

/* ------------------------------------------------------------ POIs, interiors */

function propJobsOw(uid: Uid): Job[] {
  const jobs: Job[] = [];
  for (let i = 0; i < POIS.length; i += 2) {
    jobs.push(propSheet(uid, `ow_poi_${i / 2 + 1}`, "ow_props", POIS.slice(i, i + 2), 2, 1, "1536x1024", "game set pieces", {
      roles: ["poi", "structure", "building"], tiles: () => 5, tagWords: ["poi", "structure", "building", "landmark"],
    }, "Each is a large set piece drawn complete, filling most of its half of the image, seen from the front with a slight downward tilt. No lettering, no logos."));
  }
  jobs.push(propSheet(uid, "ow_objects", "ow_props", OW_OBJECTS, 3, 1, "1536x1024", "game objects", {
    roles: ["modern"], tiles: (r) => (/race/.test(r[1]) ? 2.4 : 2), biomes: MODERN_BIOMES, tagWords: ["object", "interactive", "open world"],
  }));
  jobs.push(propSheet(uid, "ow_furniture_modern", "ow_props", MODERN_FURNITURE, 3, 3, "1536x1024", "modern interior furniture", {
    roles: ["modern", "interior"], tiles: (r) => (/wall|lockers|fridge/.test(r[1]) ? 1.8 : 1.2), biomes: MODERN_BIOMES, tagWords: ["furniture", "interior", "modern"],
  }));
  return jobs;
}

/* ---------------------------------------------------------------- textures */

export function texEntry(id: string, name: string, part: string, subject: string, biomes: string[], extra: string[], view: string): Entry {
  return {
    id, kind: "texture", name: title(name), desc: `Seamless ${part} texture${biomes.length === 1 ? ` for ${biomes[0]}` : ""}: ${subject}.`,
    tags: makeTags([[...words(name)], [part, "texture", "seamless", "street"], biomes, extra, colorsIn(subject), words(subject).slice(0, 4), [view]]),
    biomes, roles: [part, "terrain", ...extra], tiles: 1, facing: "none",
  };
}

function textureJobsOw(): Job[] {
  const jobs: Job[] = [];
  for (const [biome, t] of Object.entries(STREET_TEX)) {
    for (const part of ["road", "sidewalk", "roof"] as const)
      jobs.push(textureJob(`${biome}_tex_${part}`, "ow_textures", texEntry(`tex_${biome}_${part}`, `${biome} ${part}`, part, t[part], [biome], [], "top view"), t[part], "top"));
    jobs.push(textureJob(`${biome}_tex_facade`, "ow_textures", texEntry(`tex_${biome}_facade`, `${biome} facade`, "facade", t.facade, [biome], ["wall", "building"], "front view"), t.facade, "front"));
    jobs.push({
      id: `${biome}_marking`, group: "ow_textures", slice: false, type: "strip", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
      prompt: stripPrompt(`${t.marking}, seen from directly above, thin and flat like paint on a road, with nothing between the dashes`),
      entries: [{
        id: `tex_${biome}_marking`, kind: "texture", name: title(`${biome} lane marking`), desc: `Lane marking strip for ${biome} roads, tiles along the road: ${t.marking}.`,
        tags: makeTags([["lane", "marking", "road", "strip", biome], colorsIn(t.marking), ["paint", "dashes", "street", "top view"]]),
        biomes: [biome], roles: ["marking", "terrain"], tiles: 0.25, facing: "none",
      }],
    });
  }
  for (const [name, subject, r, biomes] of FACADES)
    jobs.push(textureJob(`ow_facade_${slug(name)}`, "ow_textures", texEntry(`tex_facade_${slug(name)}`, `${name} facade`, "facade", subject, biomes, ["wall", "building", ...roles(r)], "front view"), subject, "front"));
  for (const [name, subject, r, biomes] of NATURAL_ROADS)
    jobs.push(textureJob(`ow_road_${slug(name)}`, "ow_textures", texEntry(`tex_road_${slug(name)}`, name, "road", subject, biomes, roles(r), "top view"), subject, "top"));
  return jobs;
}

/** Every open-world job, in the generation order of the shopping list. */
export function openWorldJobs(uid: Uid): Job[] {
  return [
    ...vehicleJobs(),
    ...textureJobsOw(),
    ...MODERN_HEROES.map((c) => modernCharacterJob(c, false)),
    ...MODERN_NPCS.map((c) => modernCharacterJob(c, true)),
    ...modernEnemyJobs(),
    ...modernBossJobs(),
    ...itemJobsOw(uid),
    ...blockJobs(uid),
    ...propJobsOw(uid),
  ];
}

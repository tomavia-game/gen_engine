import type { AnimName } from "@gen/spec";
import { BOSS_POSES, ENEMY_POSES, FLYER_POSES, posePrompt, sheetPrompt } from "../style";
import type { CharacterDef } from "./characters";
import { FB_BOSSES, FB_CHARMS, FB_ENEMIES, FB_FISTS, FB_FOLK, FB_ICONS, FB_PROJECTILES, FB_SLINGS, FB_THROWN, type HeldRow } from "./fb_regional_data";
import { biomesForThemes, characterJob, type Entry, type Job } from "./jobs";
import { FLARE, SUN, type Uid } from "./jobs_ow";
import { colorsIn, makeTags, slug, splitEntry, title, words } from "./tags";

const ANIM_ENEMY: AnimName[] = ["idle", "walk", "walk", "tell", "attack", "hurt"];
const ANIM_BOSS: AnimName[] = ["idle", "tell", "attack", "hurt"];

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const searchWords = (themes: string[]) => themes.filter((t) => !biomesForThemes([t]).length);

function bossJobs(uid: Uid): Job[] {
  return FB_BOSSES.map((line): Job => {
    const [key, name, subject, th, r, p] = line.split("|").map((s) => s.trim()) as [string, string, string, string, string, string];
    const themes = list(th), roles = list(r), patterns = list(p);
    const theme = themes[0]!;
    return {
      id: `fb_boss_${key}`, group: "fb_bosses", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "high", cols: 2, rows: 2,
      prompt: posePrompt({ subject: `${subject}, a huge imposing ${theme}-themed boss monster with a striking silhouette`, cols: 2, rows: 2, poses: BOSS_POSES, scale: "massive heavy proportions, menacing but storybook-friendly" }),
      anims: ANIM_BOSS, height: 600,
      entries: [{
        id: uid(`bos_${key}`), kind: "boss", name,
        desc: `A ${theme} boss, ${subject}; suits ${patterns.join(", ")} attack patterns.`,
        tags: makeTags([[...words(name)], searchWords(themes), ["boss", theme], roles, colorsIn(subject), words(subject).slice(0, 4), patterns, ["giant", "monster"]]),
        biomes: biomesForThemes(themes), roles: ["boss", ...roles, ...patterns], tiles: roles.includes("giant") ? 4 : 3.2, facing: "right",
        ...(/glow|flame|fire|sun|ember|lantern/.test(subject) ? { light: { r: 2, color: /blue|teal|cyan|frost|ice|pale/.test(subject) ? "#a0d8ff" : /green/.test(subject) ? "#90ff90" : "#ffa040" } } : {}),
      }],
    };
  });
}

function enemyJobs(uid: Uid): Job[] {
  return FB_ENEMIES.map((line): Job => {
    const [key, name, subject, th, a, r] = line.split("|").map((s) => s.trim()) as [string, string, string, string, string, string];
    const themes = list(th), archetypes = list(a), roles = list(r);
    const theme = themes[0]!;
    const flying = roles.includes("flying");
    const tiles = archetypes.includes("brute") ? 2 : archetypes.includes("swarm") ? 0.7 : archetypes.includes("spawner") ? 1.5 : 1.1;
    return {
      id: `fb_enemy_${key}`, group: "fb_enemies", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
      prompt: posePrompt({ subject: `${subject}, a ${theme}-themed game enemy, cute but menacing`, cols: 3, rows: 2, poses: flying ? FLYER_POSES : ENEMY_POSES, scale: "compact chunky proportions" }),
      anims: ANIM_ENEMY, height: Math.round(Math.min(320, 160 + tiles * 90)),
      entries: [{
        id: uid(`enm_${key}`), kind: "enemy", name,
        desc: `A ${theme} enemy, ${subject}; suits the ${archetypes.join(", ")} archetype${archetypes.length > 1 ? "s" : ""}.`,
        tags: makeTags([[...words(name)], searchWords(themes), ["enemy", theme], archetypes, roles, colorsIn(subject), words(subject).slice(0, 5), ["monster"]]),
        biomes: biomesForThemes(themes), roles: [...roles, ...archetypes], tiles, facing: "right",
        ...(/glow|flame|fire|lantern|magma|lava|ember|spark/.test(subject) ? { light: { r: 1.5, color: /green/.test(subject) ? "#90ff90" : /blue|ice|frost|cyan|pale/.test(subject) ? "#a0d8ff" : "#ffa040" } } : {}),
      }],
    };
  });
}

function folkJobs(uid: Uid): Job[] {
  return FB_FOLK.map((line): Job => {
    const [key, name, subject, th, r] = line.split("|").map((s) => s.trim()) as [string, string, string, string, string];
    const roles = list(r);
    const hero = roles.includes("hero");
    const c: CharacterDef = { id: uid(key), name, subject, themes: list(th), roles: roles.filter((x) => x !== "hero") };
    const job = characterJob(c, !hero);
    return { ...job, id: `fb_folk_${key.replace(/^(npc|chr)_/, "")}`, group: "fb_folk_regional" };
  });
}

export function heldSheet(uid: Uid, id: string, rows: HeldRow[], vertical: boolean, what: string): Job {
  const cols = rows.length;
  return {
    id, group: "fb_weapons", slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols, rows: 1,
    prompt: sheetPrompt({
      what, cols, rows: 1, items: rows.map((x) => splitEntry(x[0]).desc),
      view: vertical
        ? "Each drawn upright, as held in a raised hand, with the handle, grip or the bottom of the object at the bottom of its cell, as a held game sprite, consistent scale and style. No hands or arms unless named. No lettering, no logos."
        : "Each drawn horizontally in side view pointing to the right, as a held game sprite, consistent scale and style. No lettering, no logos.",
    }),
    entries: rows.map((row): Entry => {
      const { name, desc } = splitEntry(row[0]);
      const extra = list(row[1]);
      const kindRole = extra.includes("magic") ? "magic" : extra.includes("melee") ? "melee" : "ranged";
      const small = !/harpoon|lasso|wand/.test(name);
      return {
        id: uid(`wpn_${slug(name)}`), kind: "weapon", name: title(name),
        desc: `Held weapon sprite: ${desc}, ${vertical ? "drawn upright with the grip at the bottom" : "pointing right"}.`,
        tags: makeTags([[...words(name)], extra.filter((x) => !x.includes("_")), ["weapon", "held", kindRole], colorsIn(desc), words(desc).slice(0, 5), ["equipment"]]),
        biomes: [], roles: [...new Set(["weapon", vertical ? "vertical" : "horizontal", ...extra])],
        tiles: vertical ? (small ? 0.6 : 1.3) : 0.6, facing: vertical ? "none" : "right", pivot: "grip",
        ...(/glow|fire|spark|lit fuse|burning|sun/.test(desc) ? { light: { r: 1, color: /blue|frost|water/.test(desc) ? "#a0d8ff" : "#ffb050" } } : {}),
      };
    }),
  };
}

const LIGHT: Record<string, string> = { fire: "#ff9040", ice: "#a0e0ff", poison: "#90ff70", electric: "#fff070", arcane: "#c090ff" };

function projectileJob(uid: Uid): Job {
  const rows = FB_PROJECTILES;
  return {
    id: "fb_proj_1", group: "fb_proj", slice: false, type: "sheet", model: SUN, size: "1024x1024", quality: "medium", cols: 4, rows: 4,
    prompt: sheetPrompt({ what: "game projectiles", cols: 4, rows: 4, items: rows.map((x) => splitEntry(x[0]).desc), view: "Each a compact projectile seen from the side, moving to the right, consistent style. No lettering, no logos." }),
    entries: rows.map((row): Entry => {
      const { name, desc } = splitEntry(row[0]);
      const [element, ...extra] = list(row[1]) as [string, ...string[]];
      return {
        id: uid(`prj_${slug(name)}`), kind: "projectile", name: title(name), desc: `${cap(desc)}.`,
        tags: makeTags([[...words(name)], extra, ["projectile", element === "none" ? "physical" : element], colorsIn(desc), words(desc).slice(0, 5), ["shot", "thrown", "attack"]]),
        biomes: [], roles: ["projectile", element, ...(/bomb|flask|pot\b|keg|coin|gear|seed|puck|dart|envelope|pebble/.test(slug(name)) ? ["thrown"] : [])], tiles: 0.5, facing: "right",
        ...(element !== "none" || /glow/.test(desc) ? { light: { r: 1, color: LIGHT[element] ?? "#ffd080" } } : {}),
      };
    }),
  };
}

function iconJob(uid: Uid): Job {
  const rows = FB_ICONS;
  return {
    id: "fb_items_1", group: "fb_items", slice: false, type: "sheet", model: FLARE, size: "1024x1024", quality: "medium", cols: 4, rows: 3,
    prompt: sheetPrompt({ what: "game item icons", cols: 4, rows: 3, items: rows.map((x) => splitEntry(x[0]).desc), view: "Each a single clear icon object, centered in its cell, consistent scale and style, slight three-quarter view. No lettering, no numbers, no logos." }),
    entries: rows.map((row): Entry => {
      const { name, desc } = splitEntry(row[0]);
      const extra = list(row[1]);
      const kind = extra[0]!;
      const shown = name.replace(/ icon$/, "");
      return {
        id: uid(`itm_${slug(shown)}`), kind: "item", name: title(shown), desc: `${cap(desc)}, an item icon for ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind} item.`,
        tags: makeTags([[...words(shown)], extra.filter((x) => !x.includes("_")), ["item", "icon", kind], colorsIn(desc), words(desc).slice(0, 5), ["pickup", "inventory"]]),
        biomes: [], roles: [...new Set(["item", ...extra])], tiles: 0.6, facing: "none",
        ...(/glow|lit fuse|fizzing/.test(desc) ? { light: { r: 1, color: /frost|blue/.test(desc) ? "#a0e0ff" : "#ffb050" } } : {}),
      };
    }),
  };
}

export function fbRegionalJobs(uid: Uid): Job[] {
  return [
    ...bossJobs(uid),
    ...enemyJobs(uid),
    ...folkJobs(uid),
    heldSheet(uid, "fb_weapons_thrown", FB_THROWN, true, "thrown weapons, each the object alone"),
    heldSheet(uid, "fb_weapons_slings", FB_SLINGS, true, "slings and thrown weapons"),
    heldSheet(uid, "fb_weapons_charms", FB_CHARMS, true, "magic orbs, charms and thrown weapons"),
    heldSheet(uid, "fb_weapons_fists", FB_FISTS, false, "fists and claws as held weapons"),
    projectileJob(uid),
    iconJob(uid),
  ];
}

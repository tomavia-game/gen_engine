/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): what regional games asked for and the library lacked: bosses, enemies, characters, weapons, projectiles.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 *
 * The rows are in fb_regional_data.ts. They were chosen by clustering the 903 poor entity matches of the
 * art audit (123 stored games resolved offline against the library, 2026-12-14) into reusable archetypes;
 * colour variety comes from hue rotation, so there are no colour variants. "Fixed" is how many of those
 * poor slots a simulated resolve (the library plus these entries) fills with one of the cluster's entries
 * without the poor flag. Over all clusters the poor entity matches fall from 903 to 424 (regional games
 * 389 to 98); the open-world casts, guns, blocks, vehicles and pedestrians are other packages.
 *
 * | Cluster                                    | Fixed | Entries                                                                   |
 * |--------------------------------------------|-------|---------------------------------------------------------------------------|
 * | Bosses: ghosts of the post, letters        |    10 | ghost postmaster, letter swarm                                            |
 * | Bosses: fog and mist spirits               |     5 | fog wraith, mist serpent                                                  |
 * | Bosses: flame, sun and season spirits      |     8 | living flame, sun spirit, season spirit                                   |
 * | Bosses: tree, root and vine                |    10 | hollow tree spirit, blossom knight                                        |
 * | Bosses: ice royals and giants              |     5 | ice queen, frost giant                                                    |
 * | Bosses: clockwork and brass machines       |    12 | clockwork knight, boiler engine, diving automaton                         |
 * | Bosses: giant animals                      |    12 | crab king, giant squid, owl king, weevil queen                            |
 * | Bosses: greedy and crowned oddities        |    11 | mimic chest, jelly cube king, goblin auditor, lizard treasurer            |
 * | Enemies: toads                             |    12 | mud toad, lava toad                                                       |
 * | Enemies: ink, paper and post               |    19 | ink blob, inkpot, envelope moth, ghost mail carrier                       |
 * | Enemies: moths, aphids, wasps, stink bugs  |    13 | dusty moth, aphid, wasp, stink bug                                        |
 * | Enemies: beetles                           |    11 | horned beetle, wind-up beetle                                             |
 * | Enemies: shore and sea                     |    21 | barnacle crab, giant clam, moray eel, harbor gull, drowned sailor         |
 * | Enemies: pipes, lamps, boilers             |    30 | leaky pipe, lamp spitter, boiler bot, steam giant                         |
 * | Enemies: roots, stumps, pods               |    11 | root snapper, bark sentry, rotten stump, seed pod                         |
 * | Enemies: statues, knights, candles, wisps  |    16 | stone statue, ember knight, candle wisp, flame wisp                       |
 * | Enemies: frost critters                    |    22 | ice troll, frost ram, snowball critter                                    |
 * | Enemies: imps, kobolds, small dragons      |    11 | kobold clerk, winged imp, baby dragon                                     |
 * | Enemies: mimics, snails, burrows           |     9 | strongbox mimic, shell snail, burrow mound                                |
 * | Folk: animal townsfolk                     |    58 | badger postmistress, badger, hedgehog, moth, sparrow, gull, mouse,        |
 * |                                            |       | rabbit and crab shopkeepers                                               |
 * | Folk: goblins, imps, kobolds               |    25 | goblin clerk, goblin merchant, soot imp, kobold steward, goblin hero      |
 * | Folk: fishers, hermits, climbers, trappers |    27 | old fisher, hermit woman, parka climber, expedition woman, fur trapper,   |
 * |                                            |       | old ranger                                                                |
 * | Folk: children and ghosts                  |     9 | village girl, raincoat boy, ghost child, ghost grandmother                |
 * | Folk: others                               |    17 | racer woman, clockwork clerk, scholar dragon, origami bird hero           |
 * | Weapons: thrown coins, gears, bombs        |    17 | coin, gear, fuse bomb, fire pot, powder keg, acorn, seed bomb             |
 * | Weapons: slings and stones                 |     9 | forked slingshot, hunting sling, throwing stones, throwing disc           |
 * | Weapons: orbs, wands, charms, lines        |    16 | spark orb, sun orb, water wand, ward charm, bee pair, harpoon, lasso      |
 * | Weapons: fists                             |    12 | gloved fist, wrapped fist, paw claws                                      |
 * | Projectiles: bombs, sparks, plain shots    |    40 | one sheet of sixteen (fire bombs, spark, sun orb, coin, gear, pebbles...) |
 * | Items: thrown-bomb icons and a few misses  |    47 | one sheet of twelve (bombs, flasks, flare, puck, journal page, coat...)   |
 *
 * Left to others on purpose: wolves, bandits, sea raiders, snow lurkers and the modern city cast
 * (the open-world cast package); pelts, wool, beds and stations (survival); gun icons (the lead).
 */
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
/** Theme fields mix THEME_BIOMES keys, biome ids and search words; the first is the theme named in the prompt. */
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

/** Named characters and two heroes, through the library's own character job; only the group and ids are this package's. */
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

/** One sheet of held weapons; each row's roles are added to the layout's own. */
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
        // `thrown`: a thing thrown by hand, which the resolver keeps out of what a creature spits or shoots.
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

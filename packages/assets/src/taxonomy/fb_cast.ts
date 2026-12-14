/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): townsfolk, hostile kinds, bosses, vehicles and mounts for the new open-world areas.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 *
 * What is drawn is in fb_cast_data.ts. The jobs follow the modern cast's (jobs_ow.ts): one pose sheet
 * per character, enemy or boss, one directional sheet per vehicle or mount. What differs is the
 * metadata: every entry carries its area's biomes and the area word as a role, so a district of that
 * biome ranks its own folk, foes and bosses first (pipeline assets/offline.ts: +1 and the search's
 * biome factor), and pedestrians carry `npc` and `civilian` so they enter the open-world ped pools.
 */
import { VEHICLE, type VehicleKind } from "@gen/spec";
import { BOSS_POSES, ENEMY_POSES, FLYER_POSES, dirPrompt, posePrompt } from "../style";
import type { CharacterDef } from "./characters";
import type { Entry, Job } from "./jobs";
import { ADULT, ANIM_BOSS, ANIM_ENEMY, SUN, modernCharacterJob, type Uid } from "./jobs_ow";
import { AREA_BIOMES, AREA_WORDS, BOSSES, FOES, FOLK, RIDES, type Area } from "./fb_cast_data";
import { colorsIn, makeTags, words } from "./tags";

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const cells = (l: string) => l.split("|").map((s) => s.trim());
const AREAS = Object.keys(AREA_BIOMES) as Area[];

/** The sex word a subject states, for the tags (the resolver refuses a cast asset of the other sex). */
export function sexWord(subject: string): "woman" | "man" | undefined {
  const w = new Set(words(subject));
  const f = w.has("woman"), m = w.has("man");
  return f === m ? undefined : f ? "woman" : "man";
}

/** Present-day areas: their people also carry `modern`, which city games prefer. */
const PRESENT = new Set<Area>(["modern", "rural"]);

/* ---------------------------------------------------------------- townsfolk */

function folkJob(uid: Uid, area: Area, line: string): Job {
  const [slug, name, subject, themes] = cells(line);
  const id = uid(`chr_fb_${slug}`);
  const extra = list(themes);
  const roles = ["humanoid", "npc", "civilian", area, ...(PRESENT.has(area) ? ["modern"] : []), ...(extra.includes("merchant") ? ["merchant"] : [])];
  const c: CharacterDef = { id, name, subject, themes: extra, roles };
  const base = modernCharacterJob(c, true);
  const sex = sexWord(subject);
  const entry: Entry = {
    id, kind: "character", name,
    desc: `NPC and passer-by of a ${AREA_WORDS[area][0]} ${area === "modern" || area === "rural" ? "place" : "open world"}: ${subject}.`,
    tags: makeTags([[...words(name)], ["npc", "adult", ...(sex ? [sex] : []), AREA_WORDS[area][0]!, "pedestrian"], extra.filter((t) => t !== "merchant"), [AREA_WORDS[area][1]!], colorsIn(subject), words(subject).slice(0, 6), ["character"]]),
    biomes: AREA_BIOMES[area], roles: [...new Set(["npc", ...roles])], tiles: 1.6, facing: "right",
  };
  return { ...base, id: `fb_${id.replace("_fb_", "_")}`, group: `fb_folk_${area}`, entries: [entry] };
}

/* ---------------------------------------------------------------- hostile kinds */

const LIGHTS: [RegExp, string][] = [[/green/, "#90ff90"], [/red/, "#ff6a50"], [/cyan|blue/, "#7fd8ff"], [/orange|yellow|amber/, "#ffa040"]];
const glowLight = (subject: string, r: number) => {
  const m = /glow|light|spark|fire/.exec(subject);
  if (!m) return {};
  const tail = subject.slice(Math.max(0, m.index - 30), m.index + 40);
  return { light: { r, color: LIGHTS.find(([re]) => re.test(tail))?.[1] ?? "#d0e0ff" } };
};

/** How a foe is described to the image model: people stern but not scary, beasts and things storybook-friendly. */
function foeFlavour(roles: string[]): string {
  const person = roles.includes("humanoid") && !roles.some((r) => ["undead", "construct", "giant"].includes(r));
  if (person) return "a game enemy, stern but not scary, plain uniform or clothes with no logos, lettering or words";
  if (roles.includes("robot")) return "a machine game enemy, sturdy and easy to read, no logos, lettering or words";
  if (roles.some((r) => ["quadruped", "animal", "serpent", "bird"].includes(r))) return "a wild beast game enemy, fierce but storybook-friendly";
  return "a spooky creature game enemy, eerie but storybook-friendly";
}

function foeJob(uid: Uid, area: Area, line: string): Job {
  const [slug, name, subject, arch, r, own] = cells(line);
  const id = uid(`enm_fb_${slug}`);
  const archetypes = list(arch);
  const roles = list(r);
  const flying = roles.includes("flying");
  const human = roles.includes("humanoid") && !roles.includes("giant");
  const tiles = archetypes.includes("brute") ? 1.8 : archetypes.includes("swarm") ? 0.9 : human ? 1.6 : 1.2;
  return {
    id: `fb_${id.replace("_fb_", "_")}`, group: `fb_foes_${area}`, slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "medium", cols: 3, rows: 2,
    prompt: posePrompt({ subject: `${subject}, ${foeFlavour(roles)}`, cols: 3, rows: 2, poses: flying ? FLYER_POSES : ENEMY_POSES, scale: human ? ADULT : "compact chunky proportions" }),
    anims: ANIM_ENEMY, height: Math.round(Math.min(320, 160 + tiles * 90)),
    entries: [{
      id, kind: "enemy", name,
      desc: `A ${AREA_WORDS[area][0]} enemy, ${subject}; suits the ${archetypes.join(", ")} archetype${archetypes.length > 1 ? "s" : ""}.`,
      tags: makeTags([[...words(name)], ["enemy", AREA_WORDS[area][0]!], archetypes, roles.filter((x) => x !== "humanoid"), colorsIn(subject), words(subject).slice(0, 5)]),
      biomes: own ? list(own) : AREA_BIOMES[area], roles: [...new Set([...roles, area, ...archetypes])], tiles, facing: "right",
      ...glowLight(subject, 1.5),
    }],
  };
}

/* ---------------------------------------------------------------- bosses */

function bossJob(uid: Uid, line: string): Job {
  const [slug, name, subject, a, pat, r] = cells(line);
  const area = a as Area;
  const id = uid(`bos_fb_${slug}`);
  const patterns = list(pat);
  const roles = list(r);
  const person = roles.includes("humanoid") && !roles.includes("giant");
  return {
    id: `fb_${id.replace("_fb_", "_")}`, group: "fb_bosses_open", slice: false, type: "poses", model: SUN, size: "1536x1024", quality: "high", cols: 2, rows: 2,
    prompt: posePrompt({
      subject: person
        ? `${subject}, a huge imposing ${PRESENT.has(area) ? "modern-day" : AREA_WORDS[area][0]} boss with a striking silhouette, an adult, plain clothes with no logos or lettering`
        : `${subject}, a huge imposing ${AREA_WORDS[area][0]} boss with a striking silhouette`,
      cols: 2, rows: 2, poses: BOSS_POSES,
      scale: person ? "tall imposing adult proportions, menacing but storybook-friendly" : "massive heavy proportions, menacing but storybook-friendly",
    }),
    anims: ANIM_BOSS, height: 600,
    entries: [{
      id, kind: "boss", name, desc: `A ${AREA_WORDS[area][0]} boss, ${subject}; suits ${patterns.join(", ")} attack patterns.`,
      tags: makeTags([[...words(name)], ["boss", AREA_WORDS[area][0]!, ...(person && sexWord(subject) ? [sexWord(subject)!] : [])], roles.filter((x) => x !== "humanoid"), patterns, colorsIn(subject), words(subject).slice(0, 4)]),
      biomes: area === "modern" ? [...AREA_BIOMES.modern, ...(roles.includes("frontier") ? AREA_BIOMES.frontier : [])] : AREA_BIOMES[area],
      roles: [...new Set(["boss", ...roles, area, ...(PRESENT.has(area) ? ["modern"] : []), ...patterns])],
      tiles: roles.includes("giant") ? 4 : 3.2, facing: "right",
      ...glowLight(subject, 2),
    }],
  };
}

/* ---------------------------------------------------------------- vehicles and mounts */

/** Theme words that become roles (jobs_ow.ts VEHICLE_THEME_ROLES plus the area words and kinds of animal). */
const RIDE_ROLES = new Set(["police", "law", "siren", "taxi", "medical", "pirate", "horse", "civilian", "modern", "scifi", "fantasy", ...AREAS, "pony", "camel", "mule", "dogs", "bird", "raider", "goat", "deer", "reindeer"]);

function rideJob(uid: Uid, line: string): Job {
  const [slug, name, subject, k, t] = cells(line);
  const kind = k as VehicleKind;
  const themes = list(t);
  const id = uid(`veh_fb_${slug}`);
  return {
    id: `fb_${id.replace("_fb_", "_")}`, group: "fb_vehicles", slice: false, type: "dirs", model: SUN, size: "1536x1024", quality: "high", cols: 3, rows: 2,
    prompt: dirPrompt({ subject }),
    entries: [{
      id, kind: "vehicle", name,
      desc: `${kind === "mount" ? "Mount" : "Vehicle"}: ${subject}. Directional sprite set: five angled views and a top view.`,
      tags: makeTags([[...words(name)], ["vehicle", kind.replace(/_/g, " ")], themes, colorsIn(subject), words(subject).slice(0, 6), ["directional"]]),
      // Vehicle needs carry no biome (pipeline assets/open.ts), so biomes stay empty as for the older vehicles.
      biomes: [], roles: [...new Set([kind, "vehicle", ...themes.filter((x) => RIDE_ROLES.has(x))])],
      tiles: VEHICLE.kind[kind].w, facing: "none",
    }],
  };
}

/** Folk by area, then foes by area, then the bosses, then vehicles and mounts. */
export function fbCastJobs(uid: Uid): Job[] {
  return [
    ...AREAS.flatMap((a) => FOLK[a].map((l) => folkJob(uid, a, l))),
    ...AREAS.flatMap((a) => FOES[a].map((l) => foeJob(uid, a, l))),
    ...BOSSES.map((l) => bossJob(uid, l)),
    ...RIDES.map((l) => rideJob(uid, l)),
  ];
}

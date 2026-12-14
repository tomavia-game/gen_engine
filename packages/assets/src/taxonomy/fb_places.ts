/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): points of interest and street sets for open worlds outside the modern city.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 *
 * Groups: `fb_poi_<theme>` (two set pieces per image, roles `poi,structure,building`, the POI kinds
 * and the theme) and `fb_street` (road, marking, sidewalk, facade and roof textures per biome).
 * Every asset id goes through `uid` and carries a `poi`/`fb` part, so none equals an older id.
 */
import { sheetPrompt, stripPrompt } from "../style";
import type { Entry, Job } from "./jobs";
import type { Uid } from "./jobs_ow";
import { SUN, rowEntry, texEntry, textureJob } from "./jobs_ow";
import { FB_POI_THEMES, type Piece } from "./fb_places_pois";
import { FB_DEEP_FACADES, FB_STREETS } from "./fb_places_streets";
import { colorsIn, makeTags, slug, splitEntry, title } from "./tags";

const POI_VIEW = "Each is a large set piece drawn complete, filling most of its half of the image, seen from the front with a slight downward tilt. No lettering, no words, no numbers, no logos; signs and boards are blank or carry simple pictures only.";

const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Light of lit set pieces: cool for the far-future colony, pale green for haunted glows, warm otherwise. */
function lightOf(theme: string, entry: string): Entry["light"] | undefined {
  if (!/glow|lantern|neon|lamp|lit |torch|brazier|forge|fire/.test(entry)) return undefined;
  const color = theme === "scifi" ? "#9fd8ff" : /green glow|glowing faint green/.test(entry) ? "#b0ffb0" : /violet|purple/.test(entry) ? "#d0a0ff" : /blue/.test(entry) ? "#a0d0ff" : "#ffd27a";
  return { r: 3, color };
}

function poiEntry(uid: Uid, theme: string, p: Piece): Entry {
  const [entry, kinds, biomes, tiles] = p;
  return rowEntry(uid, "prop_poi", [entry, kinds], {
    kind: "prop", biomes: csv(biomes), roles: ["poi", "structure", "building", theme], tiles: tiles ?? 5, facing: "front",
    tagWords: ["poi", "structure", "building", theme],
    descOf: (d) => `${d.charAt(0).toUpperCase()}${d.slice(1)}.`,
    solid: { w: 0.85, h: 0.6 },
    ...(lightOf(theme, entry) ? { light: lightOf(theme, entry) } : {}),
  });
}

function poiJobs(uid: Uid): Job[] {
  const jobs: Job[] = [];
  for (const { theme, pieces } of FB_POI_THEMES) {
    for (let i = 0; i < pieces.length; i += 2) {
      const pair = pieces.slice(i, i + 2);
      jobs.push({
        id: `fb_poi_${theme}_${i / 2 + 1}`, group: `fb_poi_${theme}`, slice: false, type: "sheet", model: SUN, size: "1536x1024", quality: "medium", cols: pair.length, rows: 1,
        prompt: sheetPrompt({ what: "game set pieces", cols: pair.length, rows: 1, items: pair.map((x) => splitEntry(x[0]).desc), extra: POI_VIEW }),
        entries: pair.map((p) => poiEntry(uid, theme, p)),
      });
    }
  }
  return jobs;
}

function markingJob(uid: Uid, biome: string, subject: string): Job {
  return {
    id: `fb_street_${biome}_marking`, group: "fb_street", slice: false, type: "strip", model: SUN, size: "1536x1024", quality: "medium", cols: 1, rows: 1,
    prompt: stripPrompt(`${subject}, seen from directly above, thin and flat like paint on a road, with nothing between the dashes`),
    entries: [{
      id: uid(`tex_fb_${biome}_marking`), kind: "texture", name: title(`${biome.replace(/_/g, " ")} lane marking`), desc: `Lane marking strip for ${biome} roads, tiles along the road: ${subject}.`,
      tags: makeTags([["lane", "marking", "road", "strip", biome], colorsIn(subject), ["paint", "dashes", "street", "top view"]]),
      biomes: [biome], roles: ["marking", "terrain"], tiles: 0.25, facing: "none",
    }],
  };
}

function streetJobs(uid: Uid): Job[] {
  const jobs: Job[] = [];
  const top = (biome: string, part: "road" | "sidewalk" | "roof", subject: string) =>
    textureJob(`fb_street_${biome}_${part}`, "fb_street", texEntry(uid(`tex_fb_${biome}_${part}`), `${biome.replace(/_/g, " ")} ${part}`, part, subject, [biome], [], "top view"), subject, "top");
  const facade = (name: string, subject: string, r: string, biomes: string[]) =>
    textureJob(`fb_street_facade_${slug(name)}`, "fb_street", texEntry(uid(`tex_fb_facade_${slug(name)}`), `${name} facade`, "facade", subject, biomes, ["wall", "building", "storey", ...csv(r)], "front view"), subject, "facade");
  for (const s of FB_STREETS) {
    if (s.road) jobs.push(top(s.biome, "road", s.road));
    if (s.marking) jobs.push(markingJob(uid, s.biome, s.marking));
    jobs.push(top(s.biome, "sidewalk", s.sidewalk), top(s.biome, "roof", s.roof));
    for (const [name, subject, r] of s.facades) jobs.push(facade(name, subject, r, [s.biome]));
  }
  for (const [name, subject, r, biomes] of FB_DEEP_FACADES) jobs.push(facade(name, subject, r, biomes));
  return jobs;
}

export function fbPlacesJobs(uid: Uid): Job[] {
  return [...poiJobs(uid), ...streetJobs(uid)];
}

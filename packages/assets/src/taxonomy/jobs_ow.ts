/**
 * Generation jobs for open-world art (docs/OPENWORLD-ASSETS.md). Built after
 * every older job so that the id de-duplication of the older taxonomy never
 * changes: existing library ids stay exactly as they were.
 */
import { VEHICLE } from "@gen/spec";
import type { ImageModel } from "../client";
import { dirPrompt, sheetPrompt } from "../style";
import type { Entry, Job } from "./jobs";
import { colorsIn, makeTags, words } from "./tags";
import { VEHICLES, WRECKS } from "./vehicles";

export const SUN: ImageModel = "gpt-image-2.6-sunburst";
export const FLARE: ImageModel = "gpt-image-2.6-flare";
export type Uid = (id: string) => string;

/* ---------------------------------------------------------------- vehicles */

/** Light colour of vehicles with roof lights (the renderer flashes it while the siren runs). */
const SIREN_LIGHT = { r: 2, color: "#7fb0ff" };

function vehicleJobs(): Job[] {
  const jobs: Job[] = VEHICLES.map((v): Job => ({
    id: v.id, group: "vehicles", slice: false, type: "dirs", model: SUN, size: "1536x1024", quality: "high", cols: 3, rows: 2,
    prompt: dirPrompt({ subject: v.subject }),
    entries: [{
      id: v.id, kind: "vehicle", name: v.name,
      desc: `${v.kind === "mount" ? "Mount" : "Vehicle"}: ${v.subject}. Directional sprite set: five angled views and a top view.`,
      tags: makeTags([[...words(v.name)], ["vehicle", v.kind.replace(/_/g, " ")], v.themes, colorsIn(v.subject), words(v.subject).slice(0, 6), ["directional"]]),
      biomes: [], roles: [v.kind, "vehicle", ...v.themes.filter((t) => ["police", "law", "siren", "taxi", "medical", "pirate", "horse", "civilian", "modern", "scifi", "fantasy"].includes(t))],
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

/** Every open-world job, in the generation order of the shopping list. */
export function openWorldJobs(_uid: Uid): Job[] {
  return [...vehicleJobs()];
}

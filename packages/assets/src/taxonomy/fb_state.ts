/**
 * Feedback round, stream I (docs/feedback/streams/i-art.md): state visuals for stream B
 * (its art brief is in docs/feedback/streams/b-visuals.md, "The slot contract for state visuals"):
 * directional wrecks per vehicle size class, and effect flipbooks (explosion, fire, smoke,
 * debris, scorch marks, a water blast). Asset ids and roles are the brief's, exactly: stream B's
 * resolver finds them by role.
 * Jobs are appended after every older job (see jobs_fb.ts), so no existing id changes.
 */
import type { VehicleKind } from "@gen/spec";
import { VEHICLE } from "@gen/spec";
import { dirPrompt, flipPrompt } from "../style";
import type { FlipSpec, Job } from "./jobs";
import { SUN, type Uid } from "./jobs_ow";
import { makeTags } from "./tags";

/** One burnt-out hulk per size class, drawn in the six views of a vehicle sheet so it keeps the vehicle's heading. */
const WRECK_DIRS: { id: string; name: string; cls: VehicleKind; subject: string; extra?: string }[] = [
  { id: "veh_wreck_car_dirs", name: "Burnt Car Hulk", cls: "car", subject: "burnt-out four-door car wreck, a dead hulk: paint burnt away to soot black and rust brown, every window gone, all four tyres flat, bonnet buckled upward, roof sagging in the middle" },
  { id: "veh_wreck_truck_dirs", name: "Burnt Truck Hulk", cls: "heavy", subject: "burnt-out box truck wreck, a dead hulk: cab and cargo box burnt to soot black and rust brown, windows gone, tyres flat, cargo box panels buckled and its roof caved in" },
  { id: "veh_wreck_bike_dirs", name: "Burnt Bike Hulk", cls: "bike", subject: "burnt-out motorbike wreck standing upright on flat tyres, a dead hulk: frame and tank burnt to soot black and rust brown, seat burnt away to springs, handlebars bent, no rider" },
  { id: "veh_wreck_boat_dirs", name: "Burnt Boat Hulk", cls: "boat", subject: "burnt-out small motorboat wreck, a dead hulk: hull scorched soot black and grey with charred planks, windscreen gone, deck burnt through in places, sitting low", extra: "No water, no waves." },
  { id: "veh_wreck_cart_dirs", name: "Burnt Cart Hulk", cls: "cart", subject: "burnt-out wooden wagon wreck with no horse, a dead hulk: charred black timber frame, canvas cover burnt away to a few bare hoops, one wheel broken so it leans" },
  { id: "veh_wreck_hover_dirs", name: "Burnt Hover Hulk", cls: "hover", subject: "burnt-out hover car wreck with no wheels resting flat on its belly, a dead hulk: rounded body burnt to soot black and dull grey, canopy glass gone, thruster pads dark and cracked" },
];

function wreckJobs(): Job[] {
  return WRECK_DIRS.map((w): Job => ({
    id: `fb_${w.id}`, group: "fb_state_wrecks", slice: false, type: "dirs", model: SUN, size: "1536x1024", quality: "high", cols: 3, rows: 2,
    prompt: dirPrompt({ subject: w.subject, extra: `It is cold and dead: no flames, no smoke, no sparks, no glow, no loose debris around it. ${w.extra ?? ""}`.trim() }),
    entries: [{
      id: w.id, kind: "vehicle", name: w.name,
      desc: `Wrecked vehicle for every ${w.cls} of that size class, in the six views of a vehicle sheet: ${w.subject}.`,
      tags: makeTags([["wreck", "burnt", "hulk", w.cls === "heavy" ? "truck" : w.cls], ["vehicle", "destroyed", "charred", "soot", "rust"], ["black", "brown"], ["directional", "debris"]]),
      biomes: [], roles: ["wreck", w.cls, "dirs"], tiles: VEHICLE.kind[w.cls].w, facing: "none", alias: ["wreck"],
    }],
  }));
}

interface FlipDef {
  id: string;
  name: string;
  desc: string;
  roles: string[];
  tags: string[];
  tiles: number;
  cols: number;
  rows: number;
  flip: FlipSpec;
  subject: string;
  frames: string[];
  extra?: string;
  light?: { r: number; color: string };
}

const PIECES = "Each piece is a separate small object lying flat, shown on its own in the middle of its cell.";

const FLIPS: FlipDef[] = [
  {
    id: "fx_explosion_seq", name: "Explosion Sequence", desc: "A fuel explosion as eight frames, from the flash to the last wisps of smoke.",
    roles: ["effect", "explosion", "flipbook", "fire"], tags: ["explosion", "fireball", "blast", "fire", "smoke", "orange", "yellow", "flipbook", "sequence", "vfx"],
    tiles: 3, cols: 4, rows: 2, flip: { cell: [256, 256], cols: 4, anchor: "center" }, light: { r: 4, color: "#ffb040" },
    subject: "one fuel explosion seen from the side, from the first flash to the last smoke, the same explosion in every frame",
    frames: [
      "a small bright white and yellow flash core with short rays",
      "a fireball bursting outward, yellow with an orange rim, about half size",
      "the full round fireball at its largest, orange with a bright yellow core",
      "the fireball rolling upward, its edges turning dark red and sooty",
      "half orange fire and half black smoke, billowing",
      "a dark grey smoke cloud with a few glowing orange embers inside",
      "thinning grey smoke breaking into soft puffs",
      "the last few pale wisps of smoke, nearly gone",
    ],
    extra: "Centred in each cell, no shock ring, no debris.",
  },
  {
    id: "fx_fire_loop", name: "Fire Loop", desc: "A flame that loops over six frames: the base stays put and the tips change.",
    roles: ["effect", "fire", "flipbook", "loop"], tags: ["fire", "flame", "burning", "loop", "orange", "yellow", "red", "flipbook", "vfx", "blaze"],
    tiles: 1.2, cols: 3, rows: 2, flip: { cell: [192, 256], cols: 6, anchor: "bottom" }, light: { r: 2.5, color: "#ff9040" },
    subject: "one campfire-sized flame burning in place, taller than it is wide, orange and yellow with a little red at the edges, the same fire in every frame",
    frames: [
      "flame leaning slightly left, one tall tongue",
      "flame upright, two tongues of even height",
      "flame leaning slightly right, tall tongue on the right",
      "flame upright and a little lower, wide at the base, a small spark above",
      "flame with three short tongues, the middle one tallest",
      "flame upright with one tall thin tongue curling at the tip",
    ],
    extra: "The base of the fire is the same width and sits at the same height in every cell; only the tips change. No logs, no smoke.",
  },
  {
    id: "fx_smoke_seq", name: "Smoke Puff Sequence", desc: "One puff of smoke growing and thinning over six frames, neutral grey for tinting.",
    roles: ["effect", "smoke", "flipbook"], tags: ["smoke", "puff", "cloud", "grey", "soft", "flipbook", "sequence", "vfx", "steam", "plume"],
    tiles: 1.2, cols: 3, rows: 2, flip: { cell: [192, 192], cols: 6, anchor: "center", gray: true },
    subject: "one soft round puff of plain mid-grey smoke growing and then thinning, painted with soft edges, the same puff in every frame",
    frames: [
      "a small dense round puff",
      "the puff a little larger and rounder, billowing",
      "the puff at full size with three or four soft lobes",
      "the puff starting to thin, lobes drifting apart slightly",
      "a thin ragged puff with gaps showing through",
      "a few faint wisps, nearly gone",
    ],
    extra: "Neutral mid grey only: no colour, no fire, no embers, no dark outline heavier than the rest.",
  },
  {
    id: "fx_debris_metal", name: "Metal Debris", desc: "Eight scorched pieces of a destroyed vehicle, thrown out by an explosion one at a time.",
    roles: ["effect", "debris", "metal"], tags: ["debris", "metal", "wreckage", "scrap", "pieces", "scorched", "grey", "car", "explosion", "vfx"],
    tiles: 0.5, cols: 4, rows: 2, flip: { cell: [128, 128], cols: 4, anchor: "each" },
    subject: "eight different small pieces of scorched metal wreckage from a destroyed car, each a separate object",
    frames: ["a buckled body panel with burnt paint", "a dented car door with no glass", "a wheel with a burnt tyre", "a bent bumper", "a bent exhaust pipe", "a hubcap", "a jagged triangular metal shard", "a small twisted strip of metal"],
    extra: PIECES,
  },
  {
    id: "fx_debris_wood", name: "Wood Debris", desc: "Eight pieces of broken wood, thrown out when something wooden is smashed.",
    roles: ["effect", "debris", "wood"], tags: ["debris", "wood", "wooden", "planks", "splinters", "pieces", "brown", "broken", "crate", "vfx"],
    tiles: 0.5, cols: 4, rows: 2, flip: { cell: [128, 128], cols: 4, anchor: "each" },
    subject: "eight different small pieces of broken wood from a smashed crate and barrel, each a separate object",
    frames: ["a snapped plank with a nail", "a short broken board", "a long splinter", "a curved barrel stave", "a splintered corner of a crate", "a broken iron barrel hoop with a wood scrap", "two small splinters crossed", "a chunk of split log"],
    extra: PIECES,
  },
  {
    id: "fx_debris_stone", name: "Stone Debris", desc: "Eight chunks and chips of broken stone, thrown out when rock or a wall breaks.",
    roles: ["effect", "debris", "stone"], tags: ["debris", "stone", "rock", "rubble", "chunks", "chips", "grey", "broken", "wall", "vfx"],
    tiles: 0.5, cols: 4, rows: 2, flip: { cell: [128, 128], cols: 4, anchor: "each" },
    subject: "eight different small pieces of broken grey stone, each a separate object",
    frames: ["a large angular chunk", "a flat slab fragment", "a rounded lump", "a piece of a cut stone block with one straight edge", "a sharp wedge-shaped chip", "two small pebbles", "a brick-sized broken block", "a thin flake"],
    extra: PIECES,
  },
  {
    id: "fx_scorch", name: "Scorch Marks", desc: "Three burn marks on the ground seen straight down, left where something exploded or burned.",
    roles: ["effect", "scorch", "decal", "top"], tags: ["scorch", "burn", "mark", "decal", "ground", "black", "brown", "soot", "explosion", "top view"],
    tiles: 3, cols: 3, rows: 1, flip: { cell: [256, 256], cols: 3, anchor: "each" },
    subject: "three different flat burn marks left on the ground by an explosion, each seen from directly above as a flat stain with no height",
    frames: [
      "a roughly round soot-black patch with a ragged brown edge fading out and short streaks radiating outward",
      "an oval soot-black patch, darker in the middle, with a broken ragged brown edge and a few long streaks to one side",
      "an irregular star-shaped soot-black patch with many thin radiating streaks and a soft brown fade",
    ],
    extra: "Flat stains only: no crater, no objects, no flames, no smoke. The edges fade softly to nothing.",
  },
  {
    id: "fx_water_blast", name: "Water Blast", desc: "A column of white water going up and falling back over six frames, for something that blows up on water.",
    roles: ["effect", "splash", "flipbook", "water"], tags: ["water", "splash", "blast", "column", "spray", "white", "blue", "flipbook", "sequence", "vfx"],
    tiles: 2, cols: 3, rows: 2, flip: { cell: [192, 256], cols: 6, anchor: "bottom" },
    subject: "one burst of white water thrown up from a water surface and falling back, white foam with pale blue shading, the same burst in every frame",
    frames: [
      "a low wide crown of spray just starting to rise",
      "a column of water half way up with a foamy head",
      "the column at full height with a wide spray crown at the top",
      "the column breaking apart at the top, droplets spreading",
      "the water falling back, a low ragged curtain of droplets",
      "a few last droplets and a low ring of foam at the base",
    ],
    extra: "The base of the burst sits at the same height in every cell. No boat, no sea, no horizon.",
  },
];

function flipJobs(uid: Uid): Job[] {
  return FLIPS.map((f): Job => ({
    id: `fb_${f.id}`, group: "fb_state_fx", slice: false, type: "flipbook", model: SUN, size: "1536x1024", quality: "high", cols: f.cols, rows: f.rows, flip: f.flip,
    prompt: flipPrompt({ subject: f.subject, cols: f.cols, rows: f.rows, frames: f.frames, extra: f.extra }),
    entries: [{
      id: uid(f.id), kind: "effect", name: f.name, desc: f.desc, tags: makeTags([f.tags]), biomes: [], roles: f.roles, tiles: f.tiles, facing: "none",
      ...(f.light ? { light: f.light } : {}),
    }],
  }));
}

export function fbStateJobs(uid: Uid): Job[] {
  return [...wreckJobs(), ...flipJobs(uid)];
}

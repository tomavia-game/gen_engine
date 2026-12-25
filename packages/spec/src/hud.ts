import { z } from "zod";

export const HUD_KITS = {
  classic: { label: "Classic", desc: "Boxed panels in the four corners of the screen. It is never chosen automatically." },
  ghost: { label: "Ghost", desc: "Very little on screen. A number appears when it changes and fades out again." },
  tactical: { label: "Tactical", desc: "Thin lines, a compass along the top and typewriter-style numbers." },
  arcade: { label: "Arcade", desc: "Large slanted panels and big counters that jump when you score." },
  diegetic: { label: "In the world", desc: "Your ammo is shown next to your weapon and prompts are shown next to the thing you can use. The edge of the screen changes when you are hurt." },
  storybook: { label: "Storybook", desc: "Panels drawn like paper notes, with handwritten text." },
  made: { label: "Made for this game", desc: "Shapes, lettering, colours, movement and layout put together from this game's own world." },
  pixel: { label: "Pixel", desc: "A bar along the bottom of the screen with pixel art and pixel lettering." },
} as const;

export type HudKitId = keyof typeof HUD_KITS;

export const HUD_KIT_IDS = Object.keys(HUD_KITS) as HudKitId[];

export const HUD_AUTO_KITS: readonly HudKitId[] = HUD_KIT_IDS.filter((k) => k !== "classic" && k !== "made");

export const HUD_NAV = ["map", "compass", "none"] as const;
export type HudNav = (typeof HUD_NAV)[number];

export const HUD_DENSITY = ["lean", "full"] as const;
export type HudDensity = (typeof HUD_DENSITY)[number];

export const HUD_OFFERS = ["instant", "ask"] as const;
export type HudOffers = (typeof HUD_OFFERS)[number];

export const HUD_MOTIFS = {
  instrument: "Dials, needles and engraved ticks: submarines, trains, aircraft, engines.",
  blueprint: "Thin drafting lines, measurements and corner marks: heists, building, engineering.",
  dossier: "Typed labels, clips, stamps and photographs: detectives, spies, police.",
  signal: "Scan lines, waveforms and broken transmission: radio, horror, deep space.",
  stencil: "Sprayed letters, tape and scuffed plates: war, riots, salvage, survival.",
  ledger: "Ruled columns and small figures: trade, crime families, debts.",
  carved: "Cut stone and worn edges, no colour but shadow: ruins, temples, old gods.",
  glass: "Clear layers and light edges: laboratories, cities to come, dreams.",
  poster: "Huge letters, blocks of colour and hard angles: revolutions, chases, sports.",
  thread: "One fine line that everything hangs from: quiet, strange and lonely games.",
} as const;
export type HudMotif = keyof typeof HUD_MOTIFS;
export const HUD_MOTIF_IDS = Object.keys(HUD_MOTIFS) as [HudMotif, ...HudMotif[]];
export const HUD_GAUGES = ["bar", "cells", "dial", "pulse", "column", "thread", "count"] as const;
export type HudGauge = (typeof HUD_GAUGES)[number];
export const HUD_FACES = ["grotesk", "condensed", "mono", "slab", "serif", "wide", "stencil"] as const;
export type HudFace = (typeof HUD_FACES)[number];
export const HUD_PLACES = ["corners", "top", "bottom", "left", "right", "rim"] as const;
export type HudPlace = (typeof HUD_PLACES)[number];
export const HUD_MOTIONS = ["still", "ease", "snap", "flicker", "mechanical"] as const;
export type HudMotion = (typeof HUD_MOTIONS)[number];
const HudHex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const HudDesign = z.object({
  motif: z.enum(HUD_MOTIF_IDS),
  gauge: z.enum(HUD_GAUGES),
  face: z.enum(HUD_FACES),
  place: z.enum(HUD_PLACES),
  motion: z.enum(HUD_MOTIONS),
  ink: HudHex,
  paper: HudHex,
  accent: HudHex,
  words: z.object({ health: z.string().max(12).optional(), power: z.string().max(12).optional(), goal: z.string().max(12).optional() }).optional(),
});
export type HudDesign = z.infer<typeof HudDesign>;

export const HudSpec = z.object({
  kit: z.enum(HUD_KIT_IDS as [HudKitId, ...HudKitId[]]),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  nav: z.enum(HUD_NAV).optional(),
  density: z.enum(HUD_DENSITY).optional(),
  offers: z.enum(HUD_OFFERS).optional(),
  design: HudDesign.optional().catch(undefined),
});
export type HudSpec = z.infer<typeof HudSpec>;

export const isHudKit = (s: unknown): s is HudKitId => typeof s === "string" && Object.hasOwn(HUD_KITS, s);

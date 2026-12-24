import { z } from "zod";

export const HUD_KITS = {
  classic: { label: "Classic", desc: "Boxed panels in the four corners. The first HUD; never chosen automatically." },
  ghost: { label: "Ghost", desc: "Almost nothing on screen. Things appear when they change and fade when they do not." },
  tactical: { label: "Tactical", desc: "Thin lines, a compass strip, corner brackets and monospace numbers." },
  arcade: { label: "Arcade", desc: "Chunky slanted slabs, big counters and pops when you score." },
  diegetic: { label: "In the world", desc: "Ammo by the weapon, health shown by the screen itself, prompts beside what they act on." },
  storybook: { label: "Storybook", desc: "Hand-drawn paper notes, stamps and handwritten type." },
  pixel: { label: "Pixel", desc: "A status bar along the bottom, pixel frames and bitmap type." },
} as const;

export type HudKitId = keyof typeof HUD_KITS;

export const HUD_KIT_IDS = Object.keys(HUD_KITS) as HudKitId[];

export const HUD_AUTO_KITS: readonly HudKitId[] = HUD_KIT_IDS.filter((k) => k !== "classic");

export const HUD_NAV = ["map", "compass", "none"] as const;
export type HudNav = (typeof HUD_NAV)[number];

export const HUD_DENSITY = ["lean", "full"] as const;
export type HudDensity = (typeof HUD_DENSITY)[number];

export const HUD_OFFERS = ["instant", "ask"] as const;
export type HudOffers = (typeof HUD_OFFERS)[number];

export const HudSpec = z.object({
  kit: z.enum(HUD_KIT_IDS as [HudKitId, ...HudKitId[]]),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  nav: z.enum(HUD_NAV).optional(),
  density: z.enum(HUD_DENSITY).optional(),
  offers: z.enum(HUD_OFFERS).optional(),
});
export type HudSpec = z.infer<typeof HudSpec>;

export const isHudKit = (s: unknown): s is HudKitId => typeof s === "string" && Object.hasOwn(HUD_KITS, s);

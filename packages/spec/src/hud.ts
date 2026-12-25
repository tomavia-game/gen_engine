import { z } from "zod";

export const HUD_KITS = {
  classic: { label: "Classic", desc: "Boxed panels in the four corners of the screen. It is never chosen automatically." },
  ghost: { label: "Ghost", desc: "Very little on screen. A number appears when it changes and fades out again." },
  tactical: { label: "Tactical", desc: "Thin lines, a compass along the top and typewriter-style numbers." },
  arcade: { label: "Arcade", desc: "Large slanted panels and big counters that jump when you score." },
  diegetic: { label: "In the world", desc: "Your ammo is shown next to your weapon and prompts are shown next to the thing you can use. The edge of the screen changes when you are hurt." },
  storybook: { label: "Storybook", desc: "Panels drawn like paper notes, with handwritten text." },
  pixel: { label: "Pixel", desc: "A bar along the bottom of the screen with pixel art and pixel lettering." },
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

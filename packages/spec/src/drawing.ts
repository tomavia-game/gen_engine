import { z } from "zod";

export const ART_FAMILIES = {
  storybook: { label: "Storybook", desc: "Hand-painted, soft and warm, with big heads. For children's and cosy games." },
  grit: { label: "Gritty", desc: "Adult proportions, muted colours, worn surfaces and hard light. For crime, survival, war and horror." },
  ink: { label: "Graphic novel", desc: "Heavy black shapes, flat shadows and one or two strong colours. For noir, action and heists." },
  minimal: { label: "Clean modern", desc: "Simple shapes, big areas of colour and almost no detail. For puzzles, science fiction and strange ideas." },
} as const;
export type ArtFamily = keyof typeof ART_FAMILIES;
export const ART_FAMILY_IDS = Object.keys(ART_FAMILIES) as [ArtFamily, ...ArtFamily[]];
export const DRAWN_FAMILIES: readonly ArtFamily[] = ["grit", "ink", "minimal"];

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ArtSpec = z.object({
  family: z.enum(ART_FAMILY_IDS),
  ground: Hex.optional(),
  dark: Hex.optional(),
  light: Hex.optional(),
  accent: Hex.optional(),
  second: Hex.optional(),
  grain: z.number().int().min(0).max(5).optional(),
  line: z.number().int().min(0).max(5).optional(),
});
export type ArtSpec = z.infer<typeof ArtSpec>;

export const DRAWING_KINDS = ["figure", "beast", "flyer", "machine", "blob", "thing", "place"] as const;
export type DrawingKind = (typeof DRAWING_KINDS)[number];

export const DRAWING_PARTS = ["body", "head", "arm_back", "arm_front", "leg_back", "leg_front", "wing_back", "wing_front", "tail", "held", "wheel_back", "wheel_front", "extra", "glow"] as const;
export type DrawingPartId = (typeof DRAWING_PARTS)[number];

export const DRAWING_HOLDS = ["none", "gun", "long", "blade", "heavy", "pole", "lift"] as const;
export type DrawingHold = (typeof DRAWING_HOLDS)[number];

export const DRAWING_TOKENS = ["dark", "light", "skin", "hair", "cloth", "cloth2", "metal", "wood", "accent", "glow"] as const;
export type DrawingToken = (typeof DRAWING_TOKENS)[number];

export const DRAWING_LIMITS = { parts: 14, shapes: 24, path: 600, total: 120, size: 200 } as const;

const PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-., ]+$/;

export const DrawingShape = z.object({
  d: z.string().min(4).max(DRAWING_LIMITS.path).regex(PATH, "path data only"),
  fill: z.enum(DRAWING_TOKENS),
  shade: z.number().min(-1).max(1).default(0),
  line: z.number().min(0).max(4).default(0),
});
export type DrawingShape = z.infer<typeof DrawingShape>;

export const DrawingPart = z.object({
  id: z.enum(DRAWING_PARTS),
  px: z.number().min(-DRAWING_LIMITS.size).max(DRAWING_LIMITS.size * 2),
  py: z.number().min(-DRAWING_LIMITS.size).max(DRAWING_LIMITS.size * 2),
  z: z.number().int().min(-20).max(20).default(0),
  shapes: z.array(DrawingShape).min(1).max(DRAWING_LIMITS.shapes),
});
export type DrawingPart = z.infer<typeof DrawingPart>;

export const Drawing = z.object({
  v: z.literal(1),
  kind: z.enum(DRAWING_KINDS),
  w: z.number().min(10).max(DRAWING_LIMITS.size),
  h: z.number().min(10).max(DRAWING_LIMITS.size),
  tiles: z.number().min(0.3).max(8).default(1.6),
  colors: z.partialRecord(z.enum(DRAWING_TOKENS), Hex),
  parts: z.array(DrawingPart).min(1).max(DRAWING_LIMITS.parts),
  hold: z.enum(DRAWING_HOLDS).optional().catch(undefined),
  by: z.enum(["model", "code"]).default("code"),
});
export type Drawing = z.infer<typeof Drawing>;

export const artFamilyOf = (spec: { look: { art?: ArtSpec } }): ArtFamily => spec.look.art?.family ?? "storybook";
export const isDrawn = (spec: { look: { art?: ArtSpec } }): boolean => DRAWN_FAMILIES.includes(artFamilyOf(spec));

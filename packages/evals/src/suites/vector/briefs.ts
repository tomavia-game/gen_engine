/**
 * The vector suite's fixed briefs: art the engine draws in code today, asked for as one SVG each in
 * a 128 by 128 box with a small palette taken from a region palette of @gen/design.
 */
import { paletteById } from "@gen/design";

export const BOX = 128;

export interface VectorBrief {
  id: string;
  label: string;
  /** What to draw, in plain words. */
  brief: string;
  /** Region palette the colours come from. */
  palette: string;
}

export const BRIEFS: VectorBrief[] = [
  { id: "crop_stage", label: "Crop growth stage", palette: "verdant_dawn", brief: "A wheat crop at its middle growth stage, seen from the side: four or five green stalks with small unripe heads rising from a little mound of soil." },
  { id: "held_tool", label: "Held tool (first person)", palette: "autumn_rust", brief: "A stone pickaxe held in the player's right hand for a first-person view: the hand and wooden handle enter from the bottom-right corner and the stone head points up and to the left." },
  { id: "placed_bed", label: "Placed bed", palette: "golden_hour", brief: "A simple wooden bed placed on the ground, seen from a three-quarter top-down view: a frame, a quilt with a simple pattern and one pillow." },
  { id: "padlock_beacon", label: "Padlock beacon", palette: "moonlit_town", brief: "A beacon that floats above a locked door: a closed padlock with a keyhole, inside a soft glowing ring." },
  { id: "wreck_marker", label: "Wreck marker", palette: "rust_works", brief: "A marker for a wrecked car, seen from above: a small burnt-out car body with a crumpled front and a wisp of smoke." },
  { id: "minimap_icon", label: "Minimap icon", palette: "neon_night", brief: "A minimap icon for a shop: a round badge with a simple shopping-bag shape in its centre, readable when shown 16 pixels wide." },
  { id: "hud_emblem", label: "HUD emblem", palette: "royal_hall", brief: "The emblem at the start of the health bar: a shield with a heart in its centre and a thin rim." },
  { id: "simple_tree", label: "Simple tree", palette: "jungle_canopy", brief: "A simple tree for a top-down world: a short trunk and a full round leafy crown in two or three shades of green." },
];

/** The brief's colours: the palette's shadow, near, mid and far tints, accent and key light, deduplicated. */
export function briefPalette(b: VectorBrief): string[] {
  const p = paletteById(b.palette);
  return [...new Set([p.shadow, p.near, p.mid, p.far, p.accent, p.key].map((c) => c.toLowerCase()))];
}

export const VECTOR_SYSTEM = `You draw small game graphics as SVG. Reply with one complete SVG document in the "svg" field.
Rules:
- The root is <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}">. Draw everything inside that box; leave the background transparent unless the brief asks for a badge or a filled shape.
- Use only these elements: svg, g, path, rect, circle, ellipse, polygon, polyline, line, linearGradient, radialGradient, stop, defs.
- Use presentation attributes (fill, stroke, stroke-width, opacity, transform and the like). No style attributes, no <style>, no CSS classes.
- No text, no images, no scripts, no event handlers, no links and no external references. A fill or stroke may point only at a gradient defined in the same drawing (url(#id)).
- Use the colours of the given palette; shades made by opacity are fine.
- It must read clearly when shown 32 pixels wide: a clean silhouette, a few large shapes, a darker outline where it helps.`;

export function vectorUser(b: VectorBrief): string {
  return `Draw: ${b.brief}\nPalette (hex): ${briefPalette(b).join(", ")}\nBox: viewBox 0 0 ${BOX} ${BOX}.`;
}

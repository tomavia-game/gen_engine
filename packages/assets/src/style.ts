/**
 * The style bible and prompt templates. Every library prompt starts with the
 * same style text so that sprites generated months apart still sit together
 * in one scene. Per-game sprites made by the pipeline should use `STYLE_BIBLE`
 * too.
 */

export const STYLE_BIBLE =
  "Hand-painted storybook 2D game art: soft gouache and watercolor texture, clean readable silhouette, thin dark warm-brown ink outline of even weight, gentle three-tone shading with light from the upper left, rich slightly muted colors. No text, no watermark, no ground shadow, no scenery.";

/** Style for textures and backdrops, which by nature are scenery. */
export const STYLE_BIBLE_SCENERY =
  "Hand-painted storybook 2D game art: soft gouache and watercolor texture, gentle shading with light from the upper left, rich slightly muted colors. No text, no watermark, no characters.";

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"];
const num = (n: number) => NUMBER_WORDS[n] ?? String(n);

/** A sheet of separate objects in a grid, listed in reading order. */
export function sheetPrompt(opts: { what: string; cols: number; rows: number; items: string[]; view?: string; extra?: string }): string {
  const n = opts.items.length;
  const list = opts.items.map((d, i) => `${i + 1}) ${d}`).join("; ");
  return [
    STYLE_BIBLE,
    `Subject: a sprite sheet of ${n} separate ${opts.what} arranged in a clean ${num(opts.cols)} by ${num(opts.rows)} grid (${num(opts.cols)} columns, ${num(opts.rows)} rows) with wide even gaps, each object fully separated, not touching any other object or the image edge, and fully inside its own cell.`,
    `In reading order, left to right then top to bottom: ${list}.`,
    opts.view ?? "Each drawn upright as seen from the front with a very slight downward tilt, consistent scale and style.",
    opts.extra ?? "",
    "Transparent background.",
  ].filter(Boolean).join(" ");
}

export const HERO_POSES = ["standing idle", "walking with left foot forward", "walking with right foot forward", "jumping with knees tucked", "attacking forward with their weapon or ability", "recoiling from a hit"];
export const ENEMY_POSES = ["idle", "moving, first step", "moving, second step", "winding up to attack (clear warning pose)", "attacking", "recoiling from a hit"];
export const FLYER_POSES = ["hovering, wings up", "flying, wings level", "flying, wings down", "winding up to swoop (clear warning pose)", "swooping attack", "recoiling from a hit"];
export const BOSS_POSES = ["top left: idle, standing calmly in an imposing stance", "top right: telegraphing, rearing back in a clear wind-up before striking", "bottom left: attacking, lunging forward and striking with full force", "bottom right: hurt, flinching backwards with eyes squeezed shut"];

/** A pose sheet of one character. */
export function posePrompt(opts: { subject: string; cols: number; rows: number; poses: string[]; scale?: string }): string {
  const n = opts.poses.length;
  return [
    STYLE_BIBLE,
    `Subject: a character pose sheet of the SAME character drawn ${num(n)} times in a clean ${num(opts.cols)} by ${num(opts.rows)} grid with wide even gaps, side view facing right, identical size, proportions and colors in every cell, each pose fully separated and not touching the others or the image edge: ${opts.subject}${opts.scale ? `, ${opts.scale}` : ", chibi proportions with a compact body and large head"}.`,
    `Poses in reading order: ${opts.poses.map((p, i) => `${i + 1}) ${p}`).join("; ")}.`,
    "Anything held or worn stays the same and stays in the same hand in every pose. No motion lines, no emphasis or surprise marks, no sparkles, no glow painted around lights.",
    "Transparent background.",
  ].join(" ");
}

/** A sheet of objects each shown in two states: top row first state, bottom row second state. */
export function statePrompt(opts: { what: string; items: { a: string; b: string }[] }): string {
  const cols = opts.items.length;
  const top = opts.items.map((d, i) => `${i + 1}) ${d.a}`).join("; ");
  const bottom = opts.items.map((d, i) => `${i + 1}) ${d.b}`).join("; ");
  return [
    STYLE_BIBLE,
    `Subject: a sprite sheet of ${num(cols)} ${opts.what}, each drawn twice, arranged in a clean ${num(cols)} by two grid with wide even gaps; each column is ONE object, identical in size, design and colors in both rows, only its state changes. Every drawing fully separated, not touching another or the image edge.`,
    `Top row, left to right: ${top}.`,
    `Bottom row, the same objects in the same order: ${bottom}.`,
    "Each drawn upright as seen from the front with a very slight downward tilt.",
    "Transparent background.",
  ].join(" ");
}

/**
 * The six views of a directional sheet, in reading order. Cells 1 to 5 are the
 * compass directions the 3D renderer draws (south, south-east, east, north-east,
 * north; west is mirrored), seen from above and behind as its camera sees them;
 * cell 6 is the straight-down view the 2D renderer rotates by heading.
 */
export const DIR_VIEWS = [
  "facing the viewer: its front points straight down toward the bottom of the image, so we see the front and a little of the top",
  "turned to face down and to the right: a front three-quarter view, front toward the lower right, showing its front and its right side",
  "facing right: a side view with its front at the right, showing the whole right side and a little of the top",
  "turned to face up and to the right: a rear three-quarter view, front toward the upper right, showing its back and its right side",
  "facing away from the viewer: its back toward us, front pointing straight up the image, showing the rear and a little of the top",
  "seen from directly above as a flat top-down plan view, front pointing to the right",
];

/** A directional sheet: one vehicle or mount drawn from six fixed angles in a three by two grid. */
export function dirPrompt(opts: { subject: string; extra?: string }): string {
  return [
    STYLE_BIBLE,
    `Subject: a game vehicle turnaround sheet of the SAME ${opts.subject} drawn six times in a clean three by two grid (three columns, two rows) with wide even gaps, identical design, colours, markings and proportions in every cell, drawn at the same scale, each drawing fully separated, not touching another or the image edge.`,
    "The first five views are seen from above at about a fifty degree downward camera angle, like a third-person game camera behind and above; only the direction it faces changes between them.",
    `Views in reading order, left to right then top to bottom: ${DIR_VIEWS.map((v, i) => `${i + 1}) ${v}`).join("; ")}.`,
    "No driver or rider unless the subject says so, no road, no water, no ground, no shadow, no lettering, no logos, no number plates.",
    opts.extra ?? "",
    "Transparent background.",
  ].filter(Boolean).join(" ");
}

export function texturePrompt(subject: string, view: "top" | "side"): string {
  return [
    STYLE_BIBLE_SCENERY,
    `Subject: a seamless tileable square texture of ${subject}, ${view === "top" ? "seen from directly above" : "seen from the side as the cut-through fill of solid ground"}.`,
    "Calm, even and low-contrast so game characters stand out on top of it: small-scale detail spread evenly across the whole square, no large objects, no focal point, no border, no vignette, no lighting gradient. The pattern wraps seamlessly on all four edges. Fills the whole image.",
  ].join(" ");
}

export function stripPrompt(subject: string): string {
  return [
    STYLE_BIBLE,
    `Subject: one single long horizontal strip of ${subject}, running straight across the ENTIRE width of the image from the left edge to the right edge, centered vertically, with a straight even top line and a straight even bottom line, uniform along its whole length so it tiles horizontally. Side view.`,
    "Only the strip, nothing above or below it. Transparent background.",
  ].join(" ");
}

export function backdropPrompt(subject: string, depth: "far" | "mid" | "near"): string {
  const d = {
    far: "a distant, pale, hazy silhouette layer with soft low detail, occupying the lower half of the image",
    mid: "a middle-distance silhouette layer with moderate detail and medium value, occupying the lower two thirds of the image",
    near: "a close foreground silhouette layer, darker and more detailed at the bottom, rising in places to near the top of the image",
  }[depth];
  return [
    STYLE_BIBLE_SCENERY,
    `Subject: a wide side-scrolling parallax background layer: ${subject}. It is ${d}.`,
    "The layer spans the ENTIRE width from the left edge to the right edge and its bottom is completely filled to the bottom edge. Everything above the silhouettes is empty: no sky, no sun, no clouds, no gradient, transparent. Limited palette of a few close colors so it can be tinted. It tiles horizontally: left and right edges match.",
    "Transparent background.",
  ].join(" ");
}

/** A flipbook: one effect drawn as a sequence, one drawing per cell, the same size and place in every cell. */
export function flipPrompt(opts: { subject: string; cols: number; rows: number; frames: string[]; extra?: string }): string {
  const n = opts.frames.length;
  return [
    STYLE_BIBLE,
    `Subject: an animation sprite sheet of ${opts.subject}, drawn as ${num(n)} frames in a clean ${num(opts.cols)} by ${num(opts.rows)} grid (${num(opts.cols)} columns, ${num(opts.rows)} rows) of equal cells with wide empty gaps between them. Each frame sits in the middle of its own cell, well inside it, touching neither the cell's edges nor a neighbouring frame nor the image edge.`,
    `Frames in reading order, left to right then top to bottom: ${opts.frames.map((f, i) => `${i + 1}) ${f}`).join("; ")}.`,
    opts.extra ?? "",
    "No ground, no shadow, no grid lines, no numbers. Transparent background.",
  ].filter(Boolean).join(" ");
}

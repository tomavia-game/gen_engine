import type { MetricDef } from "../../record";

/** The columns of the "image-gen" suite. Pure data: the site's index is built from it without loading the suite's code. */
export const METRICS: MetricDef[] = [
  // Cost and time.
  { id: "generationSeconds", label: "Seconds per image", about: "Seconds the image request took, from sending it to receiving the picture (the last attempt when the client retried).", unit: "seconds", better: "lower", kind: "measured", category: "speed_generation" },
  { id: "usablePerImage", label: "Usable sprites", about: "Sprites or frames a result yields when it passes every library check (a pose sheet's frames, a vehicle's six views, a sheet's objects, one texture or backdrop); 0 when any check fails.", unit: "count", better: "higher", kind: "measured" },
  { id: "usdPerUsable", label: "Dollars per usable sprite", about: "Per item, dollars for the image divided by its usable sprites; for a run, all dollars spent divided by all usable sprites, so an image that yields nothing still costs.", unit: "usd", better: "lower", kind: "measured", category: "cost", ratio: { num: "usd", den: "usablePerImage" } },
  { id: "secondsPerUsable", label: "Seconds per usable sprite", about: "Per item, generation seconds divided by usable sprites; for a run, all generation seconds divided by all usable sprites.", unit: "seconds", better: "lower", kind: "measured", ratio: { num: "generationSeconds", den: "usablePerImage" } },
  // The library's own checks.
  { id: "checksPassed", label: "Passes library checks", about: "1 when the library's own processing (processJobImage) accepts the image with no problem that would make it regenerate: sprite count, cut-offs, touching sprites, transparent background, frame heights, seams.", unit: "share", better: "higher", kind: "measured", category: "validity" },
  { id: "sliceOk", label: "Slices right", about: "1 when the sheet splits into exactly the sprites the brief asks for, each in its own cell.", unit: "share", better: "higher", kind: "measured" },
  { id: "spritesFound", label: "Sprites found", about: "Separate sprites the library's slicer found in the image.", unit: "count", better: "none", kind: "measured" },
  { id: "boundsOk", label: "Inside bounds", about: "1 when no sprite is cut off by the image edge or touches another, and a backdrop reaches the bottom and both sides.", unit: "share", better: "higher", kind: "measured" },
  { id: "backgroundOk", label: "Background passes", about: "1 when the library finds no opaque background (sheets), no filled sky (backdrops) and no holes (textures).", unit: "share", better: "higher", kind: "measured" },
  { id: "backgroundClean", label: "Clear background", about: "Share of the area that must be empty which is fully transparent: the outer 2% ring of a sheet, the top quarter of a backdrop.", unit: "share", better: "higher", kind: "measured" },
  { id: "seam", label: "Seam score", about: "The library's seam score of the shipped WebP of a texture (worse of both axes) or backdrop (horizontal): the jump across the wrap edge over the typical interior jump. The library's own pass mark (1.6 textures, 1.8 backdrops) is applied before encoding, so this can sit slightly above it on a passing result.", unit: "ratio", better: "lower", kind: "measured" },
  { id: "seamOk", label: "Seams pass", about: "1 when the processed texture or backdrop tiles without a visible seam by the library's check.", unit: "share", better: "higher", kind: "measured" },
  { id: "frames", label: "Frames", about: "Distinct frames in the processed result.", unit: "count", better: "none", kind: "measured" },
  { id: "framesOk", label: "Frame count right", about: "1 when the processed result has the frames the brief asks for and the library's frame-height checks pass.", unit: "share", better: "higher", kind: "measured" },
  // Complexity at game scale.
  { id: "edgeDensity", label: "Edge density", about: "Share of opaque pixels on a luminance edge (Sobel magnitude above 0.5, a step of about 32 of 255), measured on each sprite scaled to the size the library stores it for its kind.", unit: "share", better: "none", kind: "measured" },
  { id: "colors", label: "Colours", about: "Distinct colours among opaque pixels after keeping 5 bits per channel, per sprite at game scale.", unit: "count", better: "none", kind: "measured" },
  { id: "entropy", label: "Entropy", about: "Shannon entropy in bits (0 to 8) of the luminance histogram of opaque pixels, per sprite at game scale.", unit: "score", better: "none", kind: "measured" },
  { id: "complexity", label: "Visual complexity", about: "Mean of edge density, log2(1 + colours) / 15 and entropy / 8, each 0 to 1, per sprite at game scale. Detail, not quality: more is not better art.", unit: "score", better: "higher", kind: "measured", category: "complexity" },
  // Consistency across the frames of one subject.
  { id: "heightSpread", label: "Frame height spread", about: "(tallest - shortest) / tallest of the frames of a pose or direction sheet (the plan view left out).", unit: "share", better: "lower", kind: "measured" },
  { id: "framePaletteDistance", label: "Frame palette distance", about: "Mean total-variation distance between the 3-bit colour histograms of every pair of frames of one subject.", unit: "share", better: "lower", kind: "measured" },
  { id: "footSpread", label: "Foot-line spread", about: "Largest difference of the frames' lowest opaque rows within one sheet row (jump frames left out), over the median frame height.", unit: "share", better: "lower", kind: "measured" },
  { id: "frameConsistency", label: "Frame consistency", about: "1 minus the mean of height spread, frame palette distance and foot-line spread (each capped at 1): 1 means every frame of the subject matches.", unit: "score", better: "higher", kind: "measured" },
  // Palette.
  { id: "paletteDistance", label: "Distance to library palette", about: "Mean of the total-variation distance between the hue/saturation/value histogram of the result and that of up to 60 library assets of the same kind, and the distance of its representative colours from the library's; 0 is identical.", unit: "score", better: "lower", kind: "measured" },
];

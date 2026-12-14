import type { MetricDef } from "../../record";

/** The columns of the "vector" suite. Pure data: the site's index is built from it without loading the suite's code. */
export const METRICS: MetricDef[] = [
  { id: "validRenders", label: "Valid and renders", about: "1 when the SVG parses, keeps every rule of the brief (allowed elements and attributes only, no text, links or scripts, the stated viewBox) and renders at 128 and 32 pixels.", unit: "share", better: "higher", kind: "measured", category: "validity" },
  { id: "parses", label: "Parses", about: "1 when the reply is well-formed XML with one root element.", unit: "share", better: "higher", kind: "measured" },
  { id: "valid", label: "Keeps the rules", about: "1 when the SVG uses only the allowed elements and attributes, has no text, no external or dangling references and the stated viewBox.", unit: "share", better: "higher", kind: "measured" },
  { id: "insideShare", label: "Inside its box", about: "Share of the drawing's opaque pixels that fall inside the 128 by 128 box, measured on a render with a margin as wide as the box all round.", unit: "share", better: "higher", kind: "measured" },
  { id: "nonEmpty", label: "Not empty", about: "1 when between 3% and 98% of the 128 pixel render is opaque: neither blank nor a filled square.", unit: "share", better: "higher", kind: "measured" },
  { id: "opaqueShare", label: "Coverage", about: "Share of the 128 pixel render that is opaque.", unit: "share", better: "none", kind: "measured" },
  { id: "complexity", label: "Complexity", about: "One 0 to 1 score: the mean of element count, path commands and colours (log-scaled) and edge density and entropy at game scale. It counts detail, not quality.", unit: "score", better: "higher", kind: "measured", category: "complexity" },
  { id: "elements", label: "Elements", about: "Elements in the SVG, the root included.", unit: "count", better: "none", kind: "measured" },
  { id: "pathCommands", label: "Path commands", about: "Drawing commands in path data plus the points of polygons and polylines.", unit: "count", better: "none", kind: "measured" },
  { id: "colours", label: "Colours", about: "Distinct colours named in fill, stroke and stop-color.", unit: "count", better: "none", kind: "measured" },
  { id: "paletteDistance", label: "Palette distance", about: "Mean distance (CIE76 delta E in Lab) from each colour used to the nearest colour of the brief's palette; 0 means only palette colours.", unit: "ratio", better: "lower", kind: "measured" },
  { id: "bytes", label: "Bytes", about: "Size of the SVG text.", unit: "bytes", better: "none", kind: "measured" },
  { id: "edgeDensity", label: "Edge density", about: "Share of opaque pixels of the 32 pixel render whose Sobel luminance gradient is strong.", unit: "share", better: "none", kind: "measured" },
  { id: "entropy", label: "Entropy", about: "Shannon entropy in bits of the luminance histogram of the 32 pixel render's opaque pixels.", unit: "ratio", better: "none", kind: "measured" },
  { id: "renderColours", label: "Rendered colours", about: "Distinct colours in the 32 pixel render after quantising each channel to 5 bits.", unit: "count", better: "none", kind: "measured" },
  { id: "schemaValid", label: "Schema first time", about: "1 when the reply had the schema's shape at the first attempt, with no retry or correction.", unit: "share", better: "higher", kind: "measured" },
  { id: "genSeconds", label: "Drawing seconds", about: "Seconds of the model call that wrote the SVG, retries included.", unit: "seconds", better: "lower", kind: "measured", category: "speed_generation" },
  { id: "dollars", label: "Dollars", about: "Metered spend of the call at list prices (the run's usd column, repeated so the cost leaderboard can rank it).", unit: "usd", better: "lower", kind: "measured", category: "cost" },
];

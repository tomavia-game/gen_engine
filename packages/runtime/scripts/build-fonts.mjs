import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "fonts");
const out = join(root, "src", "ui", "kits", "fonts");

const FAMILIES = {
  jost: { family: "Jost", weights: { wght: "100 900" } },
  barlow: { family: "Barlow Condensed" },
  jetbrains: { family: "JetBrains Mono", weights: { wght: "100 800" } },
  kanit: { family: "Kanit" },
  oxanium: { family: "Oxanium", weights: { wght: "200 800" } },
  patrick: { family: "Patrick Hand" },
  gochi: { family: "Gochi Hand" },
  pixelify: { family: "Pixelify Sans", weights: { wght: "400 700" } },
  pressstart: { family: "Press Start 2P" },
};

for (const [id, f] of Object.entries(FAMILIES)) {
  const faces = readdirSync(join(src, id))
    .filter((n) => n.endsWith(".woff2"))
    .sort()
    .map((n) => {
      const m = /-latin-(\w+)-(normal|italic)\.woff2$/.exec(n);
      if (!m) throw new Error(`unexpected font file ${n}`);
      const weight = f.weights?.[m[1]] ?? m[1];
      return { family: f.family, weight, style: m[2], data: readFileSync(join(src, id, n)).toString("base64") };
    });
  const body = faces.map((x) => `  { family: ${JSON.stringify(x.family)}, weight: ${JSON.stringify(x.weight)}, style: ${JSON.stringify(x.style)}, data: "${x.data}" },`).join("\n");
  writeFileSync(join(out, `${id}.ts`), `import type { FontFaceData } from "./load";\n\nexport const faces: FontFaceData[] = [\n${body}\n];\n`);
  console.log(id, faces.map((x) => `${x.weight} ${x.style}`).join(", "));
}

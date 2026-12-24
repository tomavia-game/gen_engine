import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const [from, to] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const width = opt("width", 960);
const quality = opt("quality", 70);
if (!from || !to) { console.error("usage: webp.mjs <from-dir> <to-dir>"); process.exit(2); }
const pngs = existsSync(from) ? readdirSync(from).filter((f) => f.endsWith(".png")).sort() : [];
if (!pngs.length) { console.log("webp: no screenshots"); process.exit(0); }

function findSharp() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const pnpm = join(root, "node_modules/.pnpm");
  const req = createRequire(join(root, "package.json"));
  try { return req("sharp"); } catch { }
  if (!existsSync(pnpm)) return null;
  for (const d of readdirSync(pnpm).filter((d) => /^sharp@/.test(d)).sort().reverse()) {
    try { return req(join(pnpm, d, "node_modules/sharp")); } catch { }
  }
  return null;
}
const sharp = findSharp();
const hasCwebp = !sharp && (() => { try { execFileSync("cwebp", ["-version"], { stdio: "ignore" }); return true; } catch { return false; } })();
if (!sharp && !hasCwebp) { console.log("webp: neither sharp nor cwebp is available; screenshots not kept"); process.exit(3); }
mkdirSync(to, { recursive: true });
for (const f of pngs) {
  const src = join(from, f);
  const dst = join(to, f.replace(/\.png$/, ".webp"));
  if (sharp) await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality }).toFile(dst);
  else execFileSync("cwebp", ["-quiet", "-q", String(quality), "-resize", String(width), "0", src, "-o", dst]);
}
console.log(`webp: ${pngs.length} screenshots with ${sharp ? "sharp" : "cwebp"}`);

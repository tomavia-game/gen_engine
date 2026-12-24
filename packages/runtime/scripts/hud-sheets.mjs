import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

const KITS = arg("kits", "classic,ghost,tactical,arcade,diegetic,storybook,pixel").split(",");
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const SCENES = {
  city: "state=ow_city&game=city",
  drive: "state=ow_drive&game=city",
  busy: "state=ow_busy&game=city",
  survival: "state=ow_city&game=survival",
  side: "state=playing",
  top: "state=playing&game=top",
  boss: "state=boss",
  title: "state=title",
  citytitle: "state=ow_title&game=city",
  pause: "state=pause",
  map: "state=ow_map&game=city",
  bag: "state=ow_items&game=city",
  wheel: "state=ow_wheel&game=city",
  dead: "state=dead",
  talk: "state=dialogue",
  passed: "state=ow_passed&game=city",
  failed: "state=ow_failed&game=city",
  won: "state=won",
  shop: "state=shop",
  levelup: "state=levelup",
  choices: "state=choices",
  intro: "state=intro",
  offer: "state=ow_offer&game=city",
  craft: "state=ow_craft&game=survival",
  build: "state=ow_build&game=survival",
  help: "state=help",
  lost: "state=lost",
  interior: "state=ow_interior&game=city",
};

const out = resolve(arg("out", "hud-sheets"));
const sizes = arg("sizes", "desktop,phone").split(",");
const scenes = arg("scenes", Object.keys(SCENES).join(",")).split(",");
const cols = Number(arg("cols", "2"));
mkdirSync(join(out, "shots"), { recursive: true });

const page0 = pathToFileURL(resolve(here, "..", "dev-ui", "index.html")).href;
const browser = await chromium.launch();
let failed = 0;

for (const size of sizes) {
  const ctx = await browser.newContext(SIZES[size]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const scene of scenes) {
    const tiles = [];
    for (const kit of KITS) {
      errors.length = 0;
      await page.goto(`${page0}?${SCENES[scene] ?? scene}&hud=${kit}&bare=1${size === "phone" ? "&kind=touch" : ""}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1100);
      await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          if (a.effect?.getComputedTiming().iterations !== Infinity) continue;
          a.currentTime = 0;
          a.pause();
        }
      });
      const file = join(out, "shots", `${scene}_${size}_${kit}.png`);
      await page.screenshot({ path: file });
      tiles.push({ kit, file });
      if (errors.length) {
        failed++;
        console.log(`FAIL ${scene} ${size} ${kit}: ${errors[0]}`);
      }
    }
    const vp = SIZES[size].viewport;
    const w = size === "phone" ? vp.width * 2 : vp.width;
    const html = `<body style="margin:0;background:#111;font:600 22px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${w}px);gap:14px;padding:14px">${tiles
      .map((t) => `<figure style="margin:0"><figcaption style="padding:4px 2px 8px">${t.kit === "classic" ? "classic (today)" : t.kit}</figcaption><img src="data:image/png;base64,${readFileSync(t.file).toString("base64")}" style="display:block;width:${w}px"></figure>`)
      .join("")}</div></body>`;
    const sheet = await browser.newPage({ viewport: { width: cols * (w + 14) + 14, height: 600 } });
    await sheet.setContent(html);
    await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))));
    await sheet.screenshot({ path: join(out, `sheet_${scene}_${size}.png`), fullPage: true });
    await sheet.close();
    console.log(`PASS sheet_${scene}_${size}.png`);
  }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);

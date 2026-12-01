// Screenshot the HUD dev page in headless Chromium.
//   node packages/runtime/dev-ui/shoot.cjs <outDir> <shot>...
// A shot is "<size>:<query>", size one of desktop | phone | tablet | portrait, e.g.
//   desktop:state=playing&theme=neon   phone:state=dialogue&kind=touch
// Add "&wait=3000" to wait longer (typewriter), "&keys=ArrowDown,Enter" to press keys first.
// Build first: node packages/runtime/dev-ui/build.mjs
const { chromium } = require("playwright");
const { join, resolve } = require("node:path");
const { mkdirSync } = require("node:fs");

const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  large: { viewport: { width: 1920, height: 1080 } },
  phone: { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  portrait: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

(async () => {
  const [outDir, ...shots] = process.argv.slice(2);
  if (!outDir || !shots.length) {
    console.error("usage: shoot.cjs <outDir> <size:query>...");
    process.exit(2);
  }
  mkdirSync(outDir, { recursive: true });
  const page0 = "file://" + resolve(__dirname, "index.html");
  const browser = await chromium.launch();
  let failures = 0;
  for (const shot of shots) {
    const [size, query = ""] = shot.split(/:(.*)/s);
    const params = new URLSearchParams(query);
    const wait = Number(params.get("wait") ?? 900);
    const keys = (params.get("keys") ?? "").split(",").filter(Boolean);
    params.delete("wait");
    params.delete("keys");
    params.set("bare", "1");
    const ctx = await browser.newContext({ ...(SIZES[size] ?? SIZES.desktop), reducedMotion: params.get("motion") === "reduce" ? "reduce" : "no-preference" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`${page0}?${params}`);
    await page.waitForTimeout(400);
    for (const k of keys) {
      await page.keyboard.press(k);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(wait);
    const name = `${size}_${[...params].filter(([k]) => k !== "bare").map(([k, v]) => `${k}-${v}`).join("_") || "default"}${keys.length ? "_k" + keys.join("-") : ""}.png`;
    await page.screenshot({ path: join(outDir, name) });
    if (errors.length) {
      failures++;
      console.log(`ERR ${name}\n  ${errors.join("\n  ")}`);
    } else {
      console.log(`ok  ${name}`);
    }
    await ctx.close();
  }
  await browser.close();
  process.exit(failures ? 1 : 0);
})();

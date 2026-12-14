#!/usr/bin/env node
/**
 * Headless check of the /evals pages against a running server, at desktop and phone width.
 *
 *   scripts/heavy.sh --browser node apps/web/scripts/evals-check.mjs http://localhost:3100 /tmp/evals-shots
 *
 * Visits /evals, every suite page linked from it, two model pages (the first and last linked from the
 * overview, or from the method page when nothing has run) and /evals/method. On each it asserts:
 * HTTP 200, no console errors, an <h1>, a data row where the page shows data, no horizontal page
 * overflow, every <img> loaded, and the header's "Evals" link. Screenshots (full page, and the first
 * screen as `-top.png`) go to the directory given. Data-independent: it reads the pages, not the results. Exits 1 on any failure.
 *
 * Playwright is not a repo dependency; it resolves from the machine's global NODE_PATH.
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const outDir = path.resolve(process.argv[3] ?? "evals-shots");
mkdirSync(outDir, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844 },
];

const failures = [];
const fail = (page, msg) => failures.push(`${page}: ${msg}`);

const browser = await chromium.launch();

/** Pages to visit, discovered from the overview so the script needs no knowledge of the data. */
async function discover() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${base}/evals`, { waitUntil: "networkidle" });
  const hrefs = await page.$$eval("a[href^='/evals/']", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
  let models = hrefs.filter((h) => h.startsWith("/evals/models/"));
  if (models.length < 2) {
    await page.goto(`${base}/evals/method`, { waitUntil: "networkidle" });
    // With no runs nothing links to a model; fall back to a known subject id of each kind.
    models = [...new Set([...models, "/evals/models/gpt-6.2-sol", "/evals/models/gpt-image-2"])];
  }
  let suites = hrefs.filter((h) => !h.startsWith("/evals/models/") && h !== "/evals/method");
  // With no results the overview links no suite; the suite pages still exist and show an empty state.
  if (!suites.length) suites = ["image-gen", "vector", "match", "elements", "games"].map((s) => `/evals/${s}`);
  await ctx.close();
  return ["/evals", ...suites, ...[...new Set([models[0], models[models.length - 1]])], "/evals/method"];
}

async function check(route, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  const label = `${route} @${vp.name}`;
  const res = await page.goto(base + route, { waitUntil: "networkidle" });
  if (!res || res.status() !== 200) fail(label, `HTTP ${res?.status()}`);
  // Lazy images load only near the viewport: scroll through the page first.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle");
  const info = await page.evaluate(async () => {
    const imgs = [...document.images];
    await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
    const main = document.querySelector("main");
    const text = main?.textContent ?? "";
    return {
      h1: document.querySelectorAll("h1").length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      brokenImages: imgs.filter((i) => !(i.naturalWidth > 0)).map((i) => i.getAttribute("src")),
      images: imgs.length,
      evalsLink: [...document.querySelectorAll("header nav a")].some((a) => a.textContent?.trim() === "Evals" && a.getAttribute("href") === "/evals"),
      dataRows: main ? main.querySelectorAll("table tbody tr").length : 0,
      saysEmpty: /No runs yet|No results have been recorded|Not run yet|nothing to describe/i.test(text),
    };
  });
  if (info.h1 < 1) fail(label, "no <h1>");
  if (info.scrollWidth > info.clientWidth) fail(label, `horizontal page overflow: scrollWidth ${info.scrollWidth} > clientWidth ${info.clientWidth}`);
  if (info.brokenImages.length) fail(label, `images not loaded: ${info.brokenImages.join(", ")}`);
  if (!info.evalsLink) fail(label, 'header link "Evals" missing');
  if (info.dataRows === 0 && !info.saysEmpty) fail(label, "no table rows and no empty-state message");
  for (const e of errors) fail(label, `console error: ${e}`);
  const file = path.join(outDir, `${vp.name}${route.replace(/\//g, "_") || "_root"}.png`);
  await page.screenshot({ path: file, fullPage: true });
  // The first screen on its own: full-page shots of long pages are too tall to look at.
  await page.screenshot({ path: file.replace(/\.png$/, "-top.png") });
  console.log(`${failures.some((f) => f.startsWith(label)) ? "FAIL" : "ok  "} ${label}: ${info.dataRows} table rows, ${info.images} images -> ${file}`);
  await ctx.close();
}

try {
  const routes = await discover();
  for (const vp of VIEWPORTS) for (const r of routes) await check(r, vp);
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n${failures.length} failure(s):\n${failures.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}
console.log("\nall evals pages passed");

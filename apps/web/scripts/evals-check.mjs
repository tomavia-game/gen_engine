#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith("--") && !["--base", "--out"].includes(argv[i - 1]));
const base = (flag("--base") ?? positional[0] ?? "http://localhost:3000").replace(/\/+$/, "");
const outDir = path.resolve(flag("--out") ?? positional[1] ?? "evals-shots");
mkdirSync(outDir, { recursive: true });

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844 },
];
const CATEGORIES = ["Cost", "Visual complexity", "Speed in generation", "Speed in combination", "Bugs", "Validity", "Judged quality"];
const PAGE_TIMEOUT = 45_000;

let failed = 0;
const step = (name, problems) => {
  const ok = problems.length === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `: ${problems.join("; ").replace(/\s+/g, " ").slice(0, 600)}`}`);
};

const cap = setTimeout(() => {
  console.log("FAIL time limit: the check did not finish within four minutes");
  process.exit(1);
}, 240_000);
cap.unref();

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch (err) {
  console.log(`FAIL load playwright: ${String(err?.message ?? err).split("\n")[0]} (it resolves from the global NODE_PATH)`);
  process.exit(1);
}
const browser = await chromium.launch();

async function discover() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT);
  try {
    await page.goto(`${base}/evals`, { waitUntil: "networkidle", timeout: PAGE_TIMEOUT });
    const hrefs = await page.$$eval("a[href^='/evals/']", (as) => [...new Set(as.map((a) => a.getAttribute("href").split("#")[0]))]);
    let models = hrefs.filter((h) => h.startsWith("/evals/models/"));
    if (models.length < 2) models = [...new Set([...models, "/evals/models/gpt-6.2-sol", "/evals/models/gpt-image-2"])];
    let suites = hrefs.filter((h) => !h.startsWith("/evals/models/") && h !== "/evals/method");
    if (!suites.length) suites = ["image-gen", "vector", "match", "elements", "games"].map((s) => `/evals/${s}`);
    const routes = ["/evals", ...suites, ...new Set([models[0], models[models.length - 1]]), "/evals/method"];
    step(`discover pages (${routes.length})`, []);
    return routes;
  } catch (err) {
    step("discover pages", [String(err?.message ?? err).split("\n")[0]]);
    return [];
  } finally {
    await ctx.close();
  }
}

async function checkOverview() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT);
  try {
    await page.goto(`${base}/evals`, { waitUntil: "networkidle", timeout: PAGE_TIMEOUT });
    const info = await page.evaluate(() => {
      const h2 = [...document.querySelectorAll("main h2")].map((h) => h.textContent.trim());
      const sections = [...document.querySelectorAll("main section[data-category]")].map((s) => {
        const blocks = [...s.querySelectorAll("[data-board]")].map((b) => {
          const rows = [...b.querySelectorAll("tr[data-row]")].map((r) => ({
            kind: r.getAttribute("data-row"),
            value: r.querySelector("[data-value]")?.textContent.trim() ?? "",
            text: r.textContent.replace(/\s+/g, " ").trim(),
          }));
          return { id: b.getAttribute("data-board"), rows, text: b.textContent.replace(/\s+/g, " ").trim() };
        });
        return { category: s.getAttribute("data-category"), heading: s.querySelector("h2")?.textContent.trim() ?? "", blocks, text: s.textContent.replace(/\s+/g, " ").trim() };
      });
      return { h2, sections };
    });
    const missing = CATEGORIES.filter((c) => !info.h2.includes(c));
    step("/evals has a heading for each category (Cost, Visual complexity, Speed in generation, Speed in combination, Bugs, Validity, Judged quality)", missing.length ? [`missing: ${missing.join(", ")}`] : []);

    const problems = [];
    for (const s of info.sections) {
      const rows = s.blocks.flatMap((b) => b.rows);
      if (!rows.length && !/No runs yet/.test(s.text)) problems.push(`${s.heading}: no rows and no "No runs yet"`);
      for (const b of s.blocks) {
        if (!b.rows.length && !/No runs yet/.test(b.text)) problems.push(`${b.id}: an empty block without "No runs yet"`);
        for (const r of b.rows) {
          const n = /n = (\d+)/.exec(r.value);
          if (!r.value || /^[–-]/.test(r.value) || !n || Number(n[1]) < 1) problems.push(`${b.id}: a row with no reported value ("${r.text.slice(0, 80)}")`);
          if (r.kind === "unranked" && !/Not ranked: \S/.test(r.text)) problems.push(`${b.id}: an unranked row without its reason ("${r.text.slice(0, 80)}")`);
        }
      }
    }
    step("/evals leaderboards: every row shows a reported value with its n, unranked rows say why, empty blocks say \"No runs yet\"", problems);
  } catch (err) {
    step("/evals overview checks", [String(err?.message ?? err).split("\n")[0]]);
  } finally {
    await ctx.close();
  }
}

async function check(route, vp) {
  const label = `${route} @${vp.name}`;
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT);
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  let detail = "";
  try {
    const res = await page.goto(base + route, { waitUntil: "networkidle", timeout: PAGE_TIMEOUT });
    if (!res || res.status() !== 200) problems.push(`HTTP ${res?.status()}`);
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
    if (info.h1 < 1) problems.push("no <h1>");
    if (info.scrollWidth > info.clientWidth) problems.push(`horizontal page overflow: scrollWidth ${info.scrollWidth} > clientWidth ${info.clientWidth}`);
    if (info.brokenImages.length) problems.push(`images not loaded: ${info.brokenImages.join(", ")}`);
    if (!info.evalsLink) problems.push('header link "Evals" missing');
    if (info.dataRows === 0 && !info.saysEmpty) problems.push("no table rows and no empty-state message");
    const file = path.join(outDir, `${vp.name}${route.replace(/\//g, "_") || "_root"}.png`);
    await page.screenshot({ path: file, fullPage: true });
    await page.screenshot({ path: file.replace(/\.png$/, "-top.png") });
    detail = ` (${info.dataRows} table rows, ${info.images} images, ${path.basename(file)})`;
  } catch (err) {
    problems.push(String(err?.message ?? err).split("\n")[0]);
  }
  for (const e of errors) problems.push(`console error: ${e}`);
  step(`${label}${problems.length ? "" : detail}`, problems);
  await ctx.close();
}

async function checkContent(routes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT);
  const scopes = [], badges = [], blanks = [], stale = [];
  try {
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: "networkidle", timeout: PAGE_TIMEOUT });
      const info = await page.evaluate(() => {
        const tables = [...document.querySelectorAll("main table[data-results]")].map((t) => ({
          block: t.getAttribute("data-results"),
          scopes: [...t.querySelectorAll("thead th[data-metric]")].map((th) => ({ metric: th.getAttribute("data-metric"), scope: th.getAttribute("data-scope") ?? "" })),
          emptyCells: [...t.querySelectorAll("tbody td")].filter((td) => !td.textContent.trim()).length,
        }));
        const labelled = [...document.querySelectorAll("main [data-kind='labelled']")].filter((el) => !el.querySelector("[data-badge='labelled']")).map((el) => el.textContent.replace(/\s+/g, " ").trim().slice(0, 60));
        return { tables, labelled, text: document.querySelector("main")?.textContent ?? "" };
      });
      for (const t of info.tables) {
        const used = [...new Set(t.scopes.map((x) => x.scope).filter(Boolean))];
        if (t.block === "all" && used.length) scopes.push(`${route}: a scoped column (${t.scopes.find((x) => x.scope)?.metric}) in the unscoped table`);
        if (t.block !== "all") for (const x of t.scopes) if (x.scope !== t.block) scopes.push(`${route}: column ${x.metric} (${x.scope || "no scope"}) in the ${t.block} table`);
        if (used.length > 1) scopes.push(`${route}: one table mixes scopes ${used.join(", ")}`);
        if (t.emptyCells) blanks.push(`${route}: ${t.emptyCells} empty cell(s) in the ${t.block} results table`);
      }
      for (const l of info.labelled) badges.push(`${route}: "${l}" without its badge`);
      if (route === "/evals/method") for (const bad of ["ten other branches", "three times as fast"]) if (info.text.includes(bad)) stale.push(`the method page says "${bad}"`);
    }
  } catch (err) {
    scopes.push(String(err?.message ?? err).split("\n")[0]);
  } finally {
    await ctx.close();
  }
  step("scoped suites: every column sits in its own scope's table, and no table mixes scopes", scopes);
  step('every "labelled" column, board and figure carries its "against model-written labels" badge', badges);
  step("no results-table cell of an existing run is empty (a missing value says why)", blanks);
  step("the method page has no stale sentence (\"ten other branches\", \"three times as fast\")", stale);
}

try {
  const routes = await discover();
  if (routes.length) await checkOverview();
  if (routes.length) await checkContent(routes);
  for (const vp of VIEWPORTS) for (const r of routes) await check(r, vp);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);

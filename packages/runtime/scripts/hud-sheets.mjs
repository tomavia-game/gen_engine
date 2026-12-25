import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);

const DESIGNS = ["submarine", "heist", "case", "station", "barricade", "smugglers", "temple", "clinic", "racers", "snow"];
const KITS = arg("kits", ["classic", "ghost", "tactical", "arcade", "diegetic", "storybook", "pixel", ...DESIGNS.map((d) => `made:${d}`)].join(","))
  .split(",").flatMap((k) => (k === "made" ? DESIGNS.map((d) => `made:${d}`) : [k]));
const REAL = [
  "heist_top:start", "heist_side:scouted", "heist_top:ask", "heist_side:job", "heist_top:out", "clock_top:start", "clock_side:late", "loop_top:start",
  "case_top:start", "case_side:some", "case_top:ready", "hold_top:start", "hold_side:built", "hold_top:menu", "hold_top:attack",
];
const realQuery = (k) => `hud=${arg("wear", "made")}&real=${k.split(":")[0]}&moment=${k.split(":")[1]}`;
const kitQuery = (k) => (k.startsWith("made:") ? `hud=made&design=${k.slice(5)}` : `hud=${k}`);
const touch = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: touch(667, 375),
  small: touch(568, 320),
  tall320: touch(320, 568),
  tall360: touch(360, 640),
};
const pause = (page) => page.evaluate(() => window.__dev.setPaused(true));
const board = (_page, press) => press(".sh-open");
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
  citypause: { query: "state=ow_city&game=city", act: pause },
  controls: { query: "state=pause&controls=player", act: (page, press) => press("[data-gx-controls-open]") },
  citycontrols: { query: "state=ow_city&game=city&controls=player", act: async (page, press) => { await pause(page); await press("[data-gx-controls-open]"); } },
  mapmenu: { query: "state=ow_map&game=city", act: (page) => page.keyboard.press("Enter") },
  map: "state=ow_map&game=city",
  valemap: "state=ow_map&game=survival",
  bag: "state=ow_items&game=city",
  wheel: "state=ow_wheel&game=city",
  dead: "state=dead",
  talk: "state=dialogue",
  passed: "state=ow_passed&game=city",
  failed: "state=ow_failed&game=city",
  won: "state=won",
  shop: "state=shop",
  levelup: "state=levelup",
  choices: { query: "state=choices", act: (page) => page.keyboard.press("Enter") },
  intro: "state=intro",
  offer: "state=ow_offer&game=city",
  craft: "state=ow_craft&game=survival",
  build: "state=ow_build&game=survival",
  help: "state=help",
  lost: "state=lost",
  interior: "state=ow_interior&game=city",
  power: "state=playing&extra=power",
  beat: "state=playing&extra=beat",
  clock: "state=playing&extra=clock",
  heist: "state=playing&extra=heist",
  job: "state=playing&extra=job",
  case: "state=playing&extra=case",
  hold: "state=playing&extra=hold",
  attack: "state=playing&extra=attack",
  buildpad: "state=playing&extra=build",
  heistboard: "state=playing&extra=heist",
  clockboard: { query: "state=playing&extra=clock", act: board },
  caseboard: { query: "state=playing&extra=case", act: board },
  holdboard: { query: "state=playing&extra=build", act: board },
  people: { query: "state=playing&extra=regard", act: async (page, press) => { await pause(page); await press("[data-gx-board]"); const tab = page.locator(".sb-tab", { hasText: "People" }); if (await tab.count()) await tab.first().click(); } },
  ending: "state=won&extra=ending",
  scar: "state=playing&extra=scar",
  games: { query: "state=playing", real: true },
  gameboards: { query: "state=playing", real: true, act: async (page, press) => { await page.waitForTimeout(300); if (await page.locator(".gx-dlg-box").count()) return; await press(".sh-open"); } },
  remember: { query: "state=playing&extra=remember", act: (page) => page.locator(".gx-toast", { hasText: "likes you" }).first().waitFor({ timeout: 12000 }) },
  rotate: { query: "state=playing", keepRotate: true },
};

const out = resolve(arg("out", "hud-sheets"));
const sizes = arg("sizes", "desktop,phone").split(",");
const scenes = arg("scenes", Object.keys(SCENES).join(",")).split(",");
const check = flag("check");
mkdirSync(join(out, "shots"), { recursive: true });

function layoutIssues() {
  const W = window.innerWidth, H = window.innerHeight;
  const ui = document.querySelector(".gx-ui");
  if (!ui) return ["no HUD on the page"];
  const out = [];
  const name = (el) => {
    const cls = [...el.classList].filter((c) => /^(gx|gk)-/.test(c)).slice(0, 3).join(".");
    const text = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28);
    return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}${text ? ` "${text}"` : ""}`;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    }
    return true;
  };
  const scroller = (el) => {
    for (let p = el.parentElement; p && p !== ui; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
      if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1) return p;
    }
    return null;
  };
  const off = (r) => Math.max(0, -r.left, -r.top, r.right - W, r.bottom - H);
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  const all = (sel) => [...ui.querySelectorAll(sel)].filter(shown);

  for (const el of all("button,[data-gx-nav],.gx-modal,.gx-panel,.gx-dlg-box,.gx-dead-title,.gx-end-title,.gx-title-name,.gx-prompt,.gk-el")) {
    if (el.closest(".gk-fx,.gk-aim,.gk-hero,.gx-wp,.gx-rotate[hidden]")) continue;
    const sc = scroller(el);
    const r = (sc ?? el).getBoundingClientRect();
    const by = off(r);
    if (by > 2) out.push(`off the screen by ${Math.round(by)} px: ${name(sc ?? el)}`);
  }
  for (const el of all("button,.gx-modal-title,.gx-dead-title,.gx-end-title,.gx-title-name,.gk-obj-line")) {
    if (scroller(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.textOverflow === "ellipsis") continue;
    if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") out.push(`text cut: ${name(el)}`);
  }
  const controls = all(".gx-tbtn,.gx-stick-base,.gx-ow-tstick,.gx-tact");
  const readouts = all(".gk-el,.gx-chip,.gx-ow-panel,.gx-ow-cluster,.gx-ow-right").filter((el) => !el.closest(".gk-fx,.gk-aim,.gk-hero") && !el.querySelector(".gk-el") && (el.textContent.trim() || el.querySelector("canvas,svg,i,img")));
  if (!ui.querySelector(".gx-scrim,.gx-screen")) {
    for (const c of controls) for (const el of readouts) {
      if (c.contains(el) || el.contains(c)) continue;
      if (hit(c.getBoundingClientRect(), el.getBoundingClientRect())) out.push(`on a touch control: ${name(el)} over ${name(c)}`);
    }
    const regions = all(".gk-r").filter((r) => !/gk-(fx|aim|hero)/.test(r.className));
    for (let i = 0; i < regions.length; i++) for (let j = i + 1; j < regions.length; j++) {
      const a = [...regions[i].querySelectorAll(".gk-el")].filter((e) => shown(e) && !e.querySelector(".gk-el") && e.getBoundingClientRect().height > 2);
      const b = [...regions[j].querySelectorAll(".gk-el")].filter((e) => shown(e) && !e.querySelector(".gk-el") && e.getBoundingClientRect().height > 2);
      for (const x of a) for (const y of b) if (hit(x.getBoundingClientRect(), y.getBoundingClientRect())) out.push(`overlap: ${name(x)} and ${name(y)}`);
    }
  }
  const health = all(".gx-hp,.gx-hearts,.gk-health :is(.gk-units,.gk-cells,.gk-track,.gk-hp-num)");
  const cards = all(".gx-panel,.gx-modal,.gx-chip,.gx-btn,.gx-toast,.gx-hint,.gx-banner,.gx-prompt,.gx-tbtn,.gx-wp-label,.gk-el");
  const meets = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const painted = (el) => {
    const cs = getComputedStyle(el);
    return cs.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor);
  };
  const faces = (el) => {
    if (painted(el)) return [el.getBoundingClientRect()];
    const rects = [];
    const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const words = document.createRange();
      words.selectNodeContents(texts.currentNode);
      rects.push(...words.getClientRects());
    }
    return rects;
  };
  if (!ui.querySelector(".gx-scrim,.gx-ow-mapwrap,.gx-ow-wheelwrap")) for (const h of health) for (const card of cards) {
    if (h.contains(card) || card.contains(h)) continue;
    if (faces(card).some((r) => meets(h.getBoundingClientRect(), r))) out.push(`health is covered: ${name(h)} by ${name(card)}`);
  }
  return [...new Set(out)];
}

execFileSync("node", [join(here, "../dev-ui/build.mjs")], { stdio: "ignore" });
const page0 = pathToFileURL(resolve(here, "..", "dev-ui", "index.html")).href;
const browser = await chromium.launch();
let failed = 0;
const report = [];

if (KITS.some((k) => k.startsWith("made:"))) {
  mkdirSync(join(here, "../dev-ui/dist/cards"), { recursive: true });
  const cards = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  for (const d of DESIGNS) {
    await cards.goto(`${page0}?state=playing&design=${d}&scene=1&bare=1`);
    await cards.waitForTimeout(150);
    await cards.screenshot({ path: join(here, "../dev-ui/dist/cards", `${d}.jpg`), type: "jpeg", quality: 82 });
  }
  await cards.close();
}

for (const size of sizes) {
  const spec = SIZES[size];
  const vp = spec.viewport;
  const tall = vp.height > vp.width;
  const cols = Number(arg("cols", tall ? String(Math.min(KITS.length, 10)) : "2"));
  const ctx = await browser.newContext(spec);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const scene of scenes) {
    const def = typeof SCENES[scene] === "object" ? SCENES[scene] : { query: SCENES[scene] ?? scene };
    const tiles = [];
    for (const kit of def.real ? REAL : KITS) {
      errors.length = 0;
      await page.goto(`${page0}?${def.query}&${def.real ? realQuery(kit) : kitQuery(kit)}&bare=1${spec.hasTouch ? "&kind=touch" : ""}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const press = (sel) => (spec.hasTouch ? page.locator(sel).first().tap({ timeout: 2000 }) : page.locator(sel).first().click({ timeout: 2000 }));
      if (tall && !def.keepRotate) await press(".gx-rotate button").catch(() => undefined);
      if (def.act) await def.act(page, press).catch((e) => errors.push(`act: ${String(e).split("\n")[0]}`));
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          if (a.effect?.getComputedTiming().iterations !== Infinity) continue;
          a.currentTime = 0;
          a.pause();
        }
      });
      const file = join(out, "shots", `${scene}_${size}_${kit.replace(":", "-")}.png`);
      await page.screenshot({ path: file });
      tiles.push({ kit, file });
      if (errors.length) {
        failed++;
        console.log(`FAIL ${scene} ${size} ${kit}: ${errors[0]}`);
      }
      if (check && !def.keepRotate) {
        const issues = await page.evaluate(layoutIssues);
        for (const issue of issues) {
          report.push([size, scene, kit, issue].join("\t"));
          console.log(`FAIL ${scene} ${size} ${kit}: ${issue}`);
        }
        failed += issues.length;
      }
    }
    const w = spec.hasTouch ? vp.width * 2 : vp.width;
    const shown = Math.min(w, tall ? 480 : w);
    const html = `<body style="margin:0;background:#111;font:600 22px system-ui;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},${shown}px);gap:14px;padding:14px">${tiles
      .map((t) => `<figure style="margin:0"><figcaption style="padding:4px 2px 8px">${t.kit === "classic" ? "classic (today)" : t.kit}</figcaption><img src="data:image/png;base64,${readFileSync(t.file).toString("base64")}" style="display:block;width:${shown}px"></figure>`)
      .join("")}</div></body>`;
    const sheet = await browser.newPage({ viewport: { width: cols * (shown + 14) + 14, height: 600 } });
    await sheet.setContent(html);
    await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))));
    await sheet.screenshot({ path: join(out, `sheet_${scene}_${size}.png`), fullPage: true });
    await sheet.close();
    console.log(`PASS sheet_${scene}_${size}.png`);
  }
  await ctx.close();
}
await browser.close();
if (check) {
  writeFileSync(join(out, "check.tsv"), report.length ? `${report.join("\n")}\n` : "");
  console.log(`${report.length ? "FAIL" : "PASS"} layout check: ${report.length} issue${report.length === 1 ? "" : "s"} (${join(out, "check.tsv")})`);
}
process.exit(failed ? 1 : 0);

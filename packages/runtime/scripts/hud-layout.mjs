// HUD layout checks on the HUD dev page (dev-ui/, mock state, no renderer, no model calls).
//
//   tracker (#141)  a quest title of PLAIN_LIMITS.questTitle characters (@gen/verify) in the
//                   tracker, in each of the six UI themes, at 1280x720 and a phone held sideways
//                   (844x390, touch): no text in the tracker is clipped (every text line lies
//                   inside each box that clips it, so an ellipsis or a line clamp fails) and
//                   each quest's title ends above its instruction.
//   title (#140)    the title screen with a synopsis near the spec's 400-character limit (Fog and
//                   Rye's, made longer): no line cut.
//   open (#140)     an open world (`?state=ow_busy`, dev-ui/openMocks.ts) with a phone call, an
//                   "Objective complete" card and a region banner waiting, a toast, the
//                   collectible chip and a NEXT panel with a long "Then" line all at once: no
//                   two HUD boxes intersect and no text is clipped; then the call is hung up and
//                   the queued cards show, one at a time, again with no intersection. And inside a
//                   building with a long name (`?state=ow_inside`): the "Inside ..." label under
//                   the minimap and the "Then" line are whole.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/hud-layout.mjs --out DIR
// Options: --only tracker,title,open  --themes parchment,neon,...  --sizes desktop,phone
// One PASS or FAIL line per step, non-zero exit on a FAIL, screenshots in --out.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-hud-layout");
const only = arg("only", "tracker,title,open").split(",");
const THEMES = arg("themes", "parchment,minimal,neon,pixel,spooky,cozy").split(",");
const sizes = arg("sizes", "desktop,phone").split(",");
const SIZES = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};

// The longest quest title a game may have, from the text check that enforces it.
const verifyText = await readFile(join(repo, "packages/verify/src/text.ts"), "utf8");
const LIMIT = Number(/questTitle:\s*(\d+)/.exec(verifyText)?.[1] ?? 0);
const LONG_TITLE = (() => {
  // Straw Sentinel's title (#141) made as long as the limit allows, in plain words.
  const words = "Guard the Pumpkin Field till Dawn at Wexmoor Lantern Hollow Gate".split(" ");
  let t = "";
  for (const w of words) if ((t ? t.length + 1 : 0) + w.length <= LIMIT) t = t ? `${t} ${w}` : w;
  return t.length < LIMIT ? t + "s".repeat(LIMIT - t.length) : t;
})();
const SYNOPSIS = "You are Eddie Doyle, out of prison after five years and back in Fishtown to reclaim the docks Victor Krall took from you. "
  + "Steal trucks, run Liquor Crates through fog and police, and fight Krall Outfit gunmen in Pier Row and the Tar Yards. "
  + "Then break into Krall Cannery and face Victor Krall on the Gutting Floor, and take back every pier he stole. "
  + "Every crate you run pays for the next fight.";

await mkdir(out, { recursive: true });
execFileSync("node", [join(here, "../dev-ui/build.mjs")], { stdio: "ignore" });
const PAGE = "file://" + resolve(here, "../dev-ui/index.html");
const browser = await chromium.launch();
let failed = 0;
const lines = [];
const say = (ok, step, detail) => {
  if (!ok) failed++;
  const l = `${ok ? "PASS" : "FAIL"} ${step}: ${detail}`;
  lines.push(l);
  console.log(l);
};

/** In the page: helpers for clipped text and intersecting boxes. */
const PROBE = () => {
  const hidden = (e) => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return true;
    }
    return false;
  };
  const label = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`;
  /** Text lines (Range rects) that fall outside a box that clips them, under `root`. */
  window.__clipped = (sel) => {
    const outp = [];
    for (const root of document.querySelectorAll(sel)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const txt = n.textContent.trim();
        if (!txt || hidden(n.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
        let bad = "";
        for (let a = n.parentElement; a && !bad; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowX === "visible" && cs.overflowY === "visible" && cs.textOverflow !== "ellipsis") continue;
          const b = a.getBoundingClientRect();
          const l = b.left + a.clientLeft, t = b.top + a.clientTop;
          const r = l + a.clientWidth, btm = t + a.clientHeight;
          for (const x of rects) {
            if (x.left < l - 1 || x.right > r + 1 || x.top < t - 1 || x.bottom > btm + 1) {
              bad = `"${txt.slice(0, 40)}" cut by ${label(a)} (${Math.round(Math.max(l - x.left, x.right - r, 0))}x${Math.round(Math.max(t - x.top, x.bottom - btm, 0))} px out)`;
              break;
            }
          }
          if (a.classList.contains("gx-root")) break;
        }
        if (bad) outp.push(bad);
      }
    }
    return outp;
  };
  /** Pairs of visible boxes (each matched element) that intersect by more than a pixel. */
  window.__overlaps = (sels) => {
    const els = [];
    for (const q of sels) for (const e of document.querySelectorAll(q)) {
      if (els.some((x) => x.e === e) || hidden(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      els.push({ e, r, q });
    }
    const hits = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 1 && h > 1) hits.push(`${label(a.e)} x ${label(b.e)} (${Math.round(w)}x${Math.round(h)})`);
    }
    const off = els.filter((x) => x.r.left < -1 || x.r.top < -1 || x.r.right > innerWidth + 1 || x.r.bottom > innerHeight + 1).map((x) => `${label(x.e)} off screen`);
    return { hits: [...hits, ...off], n: els.length };
  };
};

async function open(size, query) {
  const ctx = await browser.newContext({ ...SIZES[size], reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(PROBE);
  const params = new URLSearchParams({ bare: "1", ...query, ...(SIZES[size].hasTouch ? { kind: "touch" } : {}) });
  await page.goto(`${PAGE}?${params}`);
  await page.waitForTimeout(900);
  return { page, errors, close: () => ctx.close() };
}

// ------------------------------------------------------------------ #141
if (only.includes("tracker")) {
  if (LONG_TITLE.length !== LIMIT || !LIMIT) say(false, "tracker setup", `could not build a ${LIMIT}-character title`);
  for (const size of sizes) for (const theme of THEMES) {
    const { page, errors, close } = await open(size, { state: "playing", theme, qtitle: LONG_TITLE });
    await page.waitForSelector(".gx-quests", { timeout: 10000 });
    const r = await page.evaluate((title) => {
      const clipped = window.__clipped(".gx-quests");
      const order = [];
      for (const q of document.querySelectorAll(".gx-quest")) {
        const t = q.querySelector(".gx-quest-title")?.getBoundingClientRect();
        const x = q.querySelector(".gx-quest-text")?.getBoundingClientRect();
        if (t && x && t.bottom > x.top + 1) order.push(`title over its instruction by ${Math.round(t.bottom - x.top)} px`);
      }
      const shown = [...document.querySelectorAll(".gx-quest-title")].some((e) => e.textContent.trim() === title);
      const lines = (() => {
        const s = [...document.querySelectorAll(".gx-quest-title span")].find((e) => e.textContent.trim() === title);
        if (!s) return 0;
        return Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight || "16"));
      })();
      return { clipped, order, shown, lines };
    }, LONG_TITLE);
    await page.screenshot({ path: join(out, `tracker_${size}_${theme}.png`) });
    const bad = [...r.clipped, ...r.order, ...(r.shown ? [] : ["the title is not in the tracker"]), ...errors];
    say(!bad.length, `tracker ${size} ${theme}`, bad.length ? bad.slice(0, 3).join("; ") : `"${LONG_TITLE}" (${LIMIT} characters) whole, on ${r.lines} line${r.lines === 1 ? "" : "s"}`);
    await close();
  }
}

// ------------------------------------------------------------------ #140: title screen
if (only.includes("title")) {
  for (const size of sizes) {
    const { page, errors, close } = await open(size, { state: "title", synopsis: SYNOPSIS });
    await page.waitForTimeout(1200);
    const clipped = await page.evaluate(() => window.__clipped(".gx-title-body"));
    await page.screenshot({ path: join(out, `title_${size}.png`) });
    const bad = [...clipped, ...errors];
    say(!bad.length, `title ${size}`, bad.length ? bad.slice(0, 3).join("; ") : `synopsis of ${SYNOPSIS.length} characters whole (or left out where the screen is too short)`);
    await close();
  }
}

// ------------------------------------------------------------------ #140: open world
const OPEN_BOXES = [
  ".gx-ow-panel>*", ".gx-center>*", ".gx-fl-top>*", ".gx-fl-col>*", ".gx-fl-col .gx-chip", ".gx-fl-bottom>*", ".gx-toast", ".gx-hp", ".gx-hearts",
  ".gx-counters", ".gx-ow-cluster>*", ".gx-ow-right>*", ".gx-tc>*", ".gx-trbtns", ".gx-tbtn", ".gx-ow-actbanner", ".gx-ow-mbtns",
];
const OPEN_TEXT = ".gx-ow, .gx-center, .gx-tl, .gx-tc";
if (only.includes("open")) {
  for (const size of sizes) {
    const { page, errors, close } = await open(size, { state: "ow_busy" });
    const measure = async (name) => {
      const r = await page.evaluate(({ boxes, text }) => ({ ...window.__overlaps(boxes), clipped: window.__clipped(text) }), { boxes: OPEN_BOXES, text: OPEN_TEXT });
      await page.screenshot({ path: join(out, `open_${size}_${name}.png`) });
      return r;
    };
    const present = (sels) => page.evaluate((s) => s.filter((q) => !document.querySelector(q)), sels);
    // 1. Everything at once: the call is up, the cards wait behind it.
    const missing = await present([".gx-ow-call", ".gx-toast", ".gx-ow-explore .gx-chip", ".gx-cl-after", ".gx-ow-panel"]);
    const all = await measure("all");
    const bad1 = [...all.hits, ...all.clipped, ...missing.map((m) => `${m} not shown`)];
    say(!bad1.length, `open ${size} all-at-once`, bad1.length ? bad1.slice(0, 4).join("; ") : `call, toast, collectible chip, NEXT panel and ${all.n} boxes up, none intersect, no text cut`);
    // 2. Hang up: the queued cards show one at a time.
    // Hang up the way the device would (a tap keeps the HUD in its touch layout).
    if (SIZES[size].hasTouch) await page.tap(".gx-ow-calldismiss").catch(() => null);
    else await page.click(".gx-ow-calldismiss").catch(() => null);
    const seen = [];
    const bad2 = [];
    for (const [sel, name] of [[".gx-objcard", "objective"], [".gx-banner", "banner"]]) {
      const ok = await page.waitForSelector(sel, { timeout: 15000 }).then(() => true).catch(() => false);
      if (!ok) {
        bad2.push(`${name} card never showed`);
        continue;
      }
      await page.waitForTimeout(450);
      const m = await measure(name);
      seen.push(`${name} (${m.n} boxes)`);
      bad2.push(...m.hits, ...m.clipped);
    }
    say(!bad2.length, `open ${size} queued-cards`, bad2.length ? bad2.slice(0, 4).join("; ") : `after the call: ${seen.join(", then ")}; none intersect, no text cut`);
    if (errors.length) say(false, `open ${size} page errors`, errors.slice(0, 3).join(" | "));
    await close();

    // 3. Inside a building with a long name.
    const ins = await open(size, { state: "ow_inside" });
    const r3 = await ins.page.evaluate(({ boxes, text }) => ({
      ...window.__overlaps(boxes), clipped: window.__clipped(text),
      place: document.querySelector(".gx-ow-place")?.textContent ?? "",
    }), { boxes: OPEN_BOXES, text: OPEN_TEXT });
    await ins.page.screenshot({ path: join(out, `open_${size}_inside.png`) });
    const bad3 = [...r3.hits, ...r3.clipped, ...(r3.place ? [] : ["no place label"]), ...ins.errors];
    say(!bad3.length, `open ${size} inside`, bad3.length ? bad3.slice(0, 4).join("; ") : `"${r3.place}" and the Then line whole, ${r3.n} boxes, none intersect`);
    await ins.close();
  }
}

await writeFile(join(out, "report.txt"), lines.join("\n") + "\n");
await browser.close();
console.log(failed ? `${failed} step(s) failed` : "all steps passed");
process.exit(failed ? 1 : 0);

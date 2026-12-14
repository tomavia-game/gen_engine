// Browser flow for the model choice (stream A): the site lets a creator choose which model writes
// a game, and the game's pages and gallery card say which one wrote it. As a person sees it:
//
//   1. GET /api/health offers `savant` (the site runs with SUBQ_API_KEY set).
//   2. The home page shows the switch "Write it with SubQ Savant" with its help text, off by default.
//   3. A default game made through the form: no model tag on the sheet, the progress screen or the play page.
//   4. With the switch on, a second game: the tag "Written with SubQ Savant" on the sheet and the progress
//      screen; the job and the finished game's record say model "savant".
//   5. A fresh browser (a visitor, no localStorage) sees "SubQ Savant" in the play bar.
//   6. The gallery: the Savant game's card has the tag, the default game's card does not, and the tag
//      overlaps neither the view badge nor the Mature tag.
// The visible checks (switch, tags) are repeated at 390x844 and screenshotted at both widths.
//
// The site must already run with the fixture pipeline and SUBQ_API_KEY set to any non-empty value
// (with PIPELINE=fake nothing is ever sent to SubQ):
//   cd apps/web && PIPELINE=fake DATA_DIR=/tmp/gen-data SUBQ_API_KEY=proxy-injected MAX_JOBS_PER_IP_PER_DAY=100 pnpm exec next dev -p 3200
// (the site allows 8 games per address a day by default; this flow makes 2 a run, so raise it for repeated runs)
//   scripts/heavy.sh --browser node apps/web/scripts/model-choice-flow.mjs --base http://localhost:3200 --out /tmp/gen-flows/model
// Flags: --base URL (required site), --out DIR (screenshots), --access-code CODE (only when the
// site asks for one; also read from FLOWS_ACCESS_CODE), --make-timeout MS (each game, default 240000).
// Playwright is not a repo dependency: it resolves from the machine's global NODE_PATH.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg("base", "http://localhost:3200").replace(/\/+$/, "");
const out = resolve(arg("out", "/tmp/gen-flows/model"));
const accessCode = arg("access-code", process.env.FLOWS_ACCESS_CODE ?? "");
const makeTimeout = Number(arg("make-timeout", "240000"));
const DESK = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const TAG = "Written with SubQ Savant";
const SHORT = "SubQ Savant";
const LABEL = "Write it with SubQ Savant";
await mkdir(out, { recursive: true });

let failed = false;
let passed = 0;
let current;
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
async function check(name, fn) {
  try {
    const detail = await fn();
    passed++;
    console.log(`PASS ${name}${typeof detail === "string" && detail ? ` (${detail})` : ""}`);
    return true;
  } catch (err) {
    failed = true;
    console.log(`FAIL ${name}: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`);
    if (current) {
      const f = join(out, `fail-${passed}-${name.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.png`);
      await current.screenshot({ path: f }).catch(() => {});
      console.log(`  screenshot ${f}`);
    }
    return false;
  }
}
const shot = (page, name, fullPage = false) => page.screenshot({ path: join(out, `${name}.png`), fullPage });

/** The element is shown, has size, lies inside the viewport horizontally and is not covered at its centre. */
async function onScreen(loc, what, hitArea = "") {
  await loc.waitFor({ state: "visible", timeout: 15_000 });
  await loc.scrollIntoViewIfNeeded();
  const r = await loc.evaluate((el, hitArea) => {
    const b = el.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    // Clipped by an ancestor that hides overflow?
    let clipped = false;
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflow === "visible" && s.overflowX === "visible") continue;
      const pb = p.getBoundingClientRect();
      if (b.left < pb.left - 0.5 || b.right > pb.right + 0.5) clipped = true;
    }
    return {
      left: b.left,
      right: b.right,
      width: b.width,
      height: b.height,
      vw: document.documentElement.clientWidth,
      // A card's link stretches a transparent ::after over the whole card as its hit area; that is not a cover.
      covered: !!top && top !== el && !el.contains(top) && !(hitArea && top.matches(hitArea) && top.closest("article") === el.closest("article")),
      cut: el.scrollWidth > el.clientWidth + 1,
      clipped,
    };
  }, hitArea);
  assert(r.width > 0 && r.height > 0, `${what} has no size`);
  assert(r.left >= 0 && r.right <= r.vw + 0.5, `${what} runs off the screen (${Math.round(r.left)}..${Math.round(r.right)} of ${r.vw})`);
  assert(!r.covered, `${what} is covered by something else`);
  assert(!r.cut && !r.clipped, `${what} is cut off`);
  return r;
}
async function noSideScroll(page) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert(w[0] <= w[1] + 1, `the page scrolls sideways (${w[0]} > ${w[1]})`);
}
/** What the tag says to a reader, screen readers included (CSS may upper-case what is drawn). */
const said = async (loc) => ((await loc.textContent()) ?? "").replace(/\s+/g, " ").trim();
/** The text drawn on screen: without visually hidden parts, lower case (CSS may upper-case it). */
const drawnText = (loc) =>
  loc.evaluate((el) => {
    const c = el.cloneNode(true);
    c.querySelectorAll(".visually-hidden").forEach((n) => n.remove());
    return (c.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  });
const api = async (path) => {
  const res = await fetch(`${base}${path}`);
  assert(res.ok, `GET ${path} answered ${res.status}`);
  return res.json();
};

const browser = await chromium.launch();
const errors = [];
const track = (page) => page.on("pageerror", (e) => errors.push(e.message));

/**
 * Makes one game through the form as a person would: type the prompt, (switch Savant on or check it
 * is off), Begin, answer the sheet with its defaults and build straight away, wait for the play page.
 * `seen` collects what the sheet and the progress screen showed of the model tag.
 */
async function makeGame(page, prompt, savant, label) {
  const seen = { sheet: null, progress: null, jobId: "", gameId: "" };
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
  const sw = page.getByRole("switch", { name: LABEL });
  await sw.waitFor({ timeout: 30_000 });
  const on = (await sw.getAttribute("aria-checked")) === "true";
  if (on !== savant) await sw.click();
  assert((await sw.getAttribute("aria-checked")) === String(savant), `the switch did not turn ${savant ? "on" : "off"}`);
  if (savant) {
    // Let the switch finish its slide before the picture; centre it so label and help show.
    await sw.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(600);
    await shot(page, "desk-switch-on");
    await page.setViewportSize(PHONE);
    await onScreen(sw, "the switch at phone width");
    await onScreen(page.getByText(LABEL, { exact: true }), "the switch label at phone width");
    await page.waitForTimeout(300);
    await shot(page, "phone-switch-on");
    await page.setViewportSize(DESK);
  }
  await page.fill("#prompt", prompt);
  const code = page.locator("#access-code");
  if (await code.isVisible().catch(() => false)) {
    assert(accessCode, "the site asks for an access code: pass --access-code or set FLOWS_ACCESS_CODE");
    await code.fill(accessCode);
  }
  await page.locator("form button[type=submit]").first().click();
  // The form either moves to the sheet or says why not (an access code, the daily limit per address).
  const refused = page.locator("form [role=alert]");
  await Promise.race([page.waitForURL(/\/make\//, { timeout: 60_000 }), refused.waitFor({ timeout: 60_000 })]);
  if (!/\/make\//.test(page.url())) {
    const why = ((await refused.textContent().catch(() => "")) ?? "").trim();
    throw new Error(`the form refused: "${why}"${/today/.test(why) ? " (start the site with MAX_JOBS_PER_IP_PER_DAY raised; this flow makes 2 games a run)" : ""}`);
  }
  seen.jobId = decodeURIComponent(new URL(page.url()).pathname.split("/")[2]);

  // The sheet.
  const review = page.locator('input[name="review"]');
  await review.waitFor({ timeout: 60_000 });
  const sheetTag = page.getByTestId("model-tag");
  seen.sheet = (await sheetTag.count()) ? await said(sheetTag.first()) : "";
  if (savant && seen.sheet) {
    await onScreen(sheetTag.first(), "the tag on the sheet");
    await shot(page, "desk-sheet-tag");
    await page.setViewportSize(PHONE);
    await onScreen(sheetTag.first(), "the tag on the sheet at phone width");
    await shot(page, "phone-sheet-tag");
    await page.setViewportSize(DESK);
  }
  if (await review.isChecked()) await review.uncheck();
  await page.getByRole("button", { name: /^Generate/ }).click();

  // The progress screen until the play page; a build that changed something waits on Play now.
  const deadline = Date.now() + makeTimeout;
  let shotProgress = false;
  while (!/\/g\//.test(page.url())) {
    assert(Date.now() < deadline, `${label} was not ready in time`);
    assert(!(await page.getByText(/The build stopped/).isVisible().catch(() => false)), `${label}: the build failed`);
    const onProgress = await page.getByText(/In the workshop|Fresh from the workshop/).first().isVisible().catch(() => false);
    if (onProgress) {
      const t = page.getByTestId("model-tag");
      const n = await t.count().catch(() => 0);
      const text = n ? await said(t.first()).catch(() => "") : "";
      if (seen.progress === null || text) seen.progress = text;
      if (savant && text && !shotProgress) {
        shotProgress = true;
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot(page, "desk-progress-tag");
        await page.setViewportSize(PHONE);
        await onScreen(t.first(), "the tag on the progress screen at phone width").catch((e) => (seen.progressPhoneError = e.message));
        await shot(page, "phone-progress-tag");
        await page.setViewportSize(DESK);
      }
    }
    const play = page.getByRole("link", { name: /Play now/ });
    if (await play.isVisible().catch(() => false)) await play.click().catch(() => {});
    await page.waitForTimeout(250);
  }
  seen.gameId = decodeURIComponent(new URL(page.url()).pathname.split("/")[2]);
  return seen;
}

try {
  // 1. Health.
  const healthOk = await check("GET /api/health lists savant", async () => {
    const h = await api("/api/health");
    assert(
      Array.isArray(h.models) && h.models.includes("savant"),
      `models is ${JSON.stringify(h.models)}: start the site with SUBQ_API_KEY set to any non-empty value such as proxy-injected (with PIPELINE=fake nothing is ever sent to SubQ)`,
    );
    return `models ${JSON.stringify(h.models)}`;
  });
  if (!healthOk) throw new Error("the site does not offer SubQ Savant; nothing else can be checked");

  const ctx = await browser.newContext({ viewport: DESK, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  current = page;
  track(page);

  // 2. The switch on the home page, off by default, at both widths.
  await check("home page shows the switch with label and help, off by default", async () => {
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 120_000 }).catch(() => {});
    const sw = page.getByRole("switch", { name: LABEL });
    await sw.waitFor({ timeout: 60_000 });
    assert((await sw.getAttribute("aria-checked")) === "false", "the switch is on before anyone touched it");
    const helpId = await sw.getAttribute("aria-describedby");
    const help = ((await page.locator(`[id="${helpId}"]`).innerText()) ?? "").trim();
    assert(/small, low-cost model/i.test(help) && /fifteen minutes/i.test(help), `help says "${help}"`);
    await onScreen(page.getByText(LABEL, { exact: true }), "the switch label");
    await onScreen(sw, "the switch");
    await sw.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot(page, "desk-switch-off");
    await page.setViewportSize(PHONE);
    await onScreen(page.getByText(LABEL, { exact: true }), "the switch label at phone width");
    await onScreen(page.locator(`[id="${helpId}"]`), "the help text at phone width");
    await noSideScroll(page);
    await shot(page, "phone-switch-off");
    await page.setViewportSize(DESK);
    return `help: "${help.slice(0, 50)}…"`;
  });

  // 3. A default game.
  let plain;
  await check("default game made through the form", async () => {
    const t0 = Date.now();
    plain = await makeGame(page, "A lantern fox delivers letters through a sleepy village at night", false, "the default game");
    return `${plain.gameId} in ${Math.round((Date.now() - t0) / 1000)} s`;
  });
  if (plain?.gameId) {
    await check("default game: no model tag on the sheet or the progress screen", async () => {
      assert(plain.sheet === "", `the sheet shows "${plain.sheet}"`);
      assert(plain.progress !== null, "the progress screen was never seen");
      assert(plain.progress === "", `the progress screen shows "${plain.progress}"`);
      return "";
    });
    await check("default game: job and record have no model", async () => {
      const { job } = await api(`/api/jobs/${encodeURIComponent(plain.jobId)}`);
      const { game } = await api(`/api/games/${encodeURIComponent(plain.gameId)}`);
      assert(!job.model || job.model === "default", `job model ${job.model}`);
      assert(!game.model || game.model === "default", `game model ${game.model}`);
      return "";
    });
    await check("default game: the play page shows no model tag", async () => {
      await page.waitForSelector("[data-version]", { timeout: 60_000 });
      await page.waitForTimeout(500);
      assert((await page.getByTestId("model-tag").count()) === 0, "a model tag is shown");
      assert(!(await page.getByText(SHORT).count()), `"${SHORT}" is on the page`);
      return "";
    });
  }

  // 4. A Savant game.
  let sav;
  await check("Savant game made through the form with the switch on", async () => {
    const t0 = Date.now();
    sav = await makeGame(page, "A clockwork beetle repairs the broken bridges of a river town", true, "the Savant game");
    return `${sav.gameId} in ${Math.round((Date.now() - t0) / 1000)} s`;
  });
  if (sav?.gameId) {
    await check("Savant game: the sheet shows the tag", async () => {
      assert(sav.sheet === TAG, `the sheet shows "${sav.sheet}"`);
      return "at 1280 and 390";
    });
    await check("Savant game: the progress screen shows the tag", async () => {
      assert(sav.progress === TAG, `the progress screen shows "${sav.progress}"`);
      assert(!sav.progressPhoneError, sav.progressPhoneError);
      return "at 1280 and 390";
    });
    await check('Savant game: the job says model "savant"', async () => {
      const { job } = await api(`/api/jobs/${encodeURIComponent(sav.jobId)}`);
      assert(job.model === "savant", `job model ${job.model}`);
      return sav.jobId;
    });
    await check('Savant game: the game record says model "savant"', async () => {
      const { game } = await api(`/api/games/${encodeURIComponent(sav.gameId)}`);
      assert(game.model === "savant", `game model ${game.model}`);
      assert(game.published === true, "the game is not in the gallery");
      return `version ${game.version}`;
    });

    // 5. A visitor's play bar, at both widths.
    for (const [name, vp] of [
      ["desk", DESK],
      ["phone", PHONE],
    ]) {
      await check(`visitor at ${vp.width}: the play bar shows "${SHORT}"`, async () => {
        const other = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
        const p2 = await other.newPage();
        track(p2);
        const prev = current;
        current = p2;
        try {
          await p2.goto(`${base}/g/${encodeURIComponent(sav.gameId)}`, { waitUntil: "domcontentloaded" });
          await p2.waitForSelector("[data-version]", { timeout: 60_000 });
          assert((await p2.locator("[data-testid=creator-button]").count()) === 0, "the visitor gets the creator area");
          const tag = p2.getByTestId("model-tag");
          await tag.waitFor({ state: "attached", timeout: 15_000 });
          // On short screens the bar can be tucked behind its tab: open it as a person would.
          if (!(await tag.isVisible())) {
            const tab = p2.getByRole("button", { name: "Show game menu" });
            if (await tab.isVisible().catch(() => false)) await tab.click();
          }
          // Drawn: "SubQ Savant"; read aloud: "Written with SubQ Savant".
          const text = await said(tag);
          const drawn = await drawnText(tag);
          assert(text === TAG && drawn === SHORT.toLowerCase(), `the tag says "${text}" and shows "${drawn}"`);
          assert((await tag.getAttribute("title")) === TAG, "the tag has no full title");
          await onScreen(tag, "the play bar tag");
          // Let the game itself load for the picture (not a check: software WebGL is slow).
          await p2.locator("canvas").first().waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
          await p2.waitForTimeout(1500);
          await shot(p2, `${name}-play-tag`);
          return "";
        } finally {
          current = prev;
          await other.close();
        }
      });
    }
  }

  // 6. The gallery, at both widths.
  if (sav?.gameId && plain?.gameId) {
    for (const [name, vp] of [
      ["desk", DESK],
      ["phone", PHONE],
    ]) {
      await check(`gallery at ${vp.width}: the Savant card has the tag, the default card does not`, async () => {
        await page.setViewportSize(vp);
        await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
        const card = (id) => page.locator("article").filter({ has: page.locator(`a[href="/g/${encodeURIComponent(id)}"]`) });
        const savCard = card(sav.gameId);
        const plainCard = card(plain.gameId);
        assert((await savCard.count()) === 1, "the Savant game is not in the gallery");
        assert((await plainCard.count()) === 1, "the default game is not in the gallery");
        assert((await plainCard.getByTestId("card-model-tag").count()) === 0, "the default card has a model tag");
        const tag = savCard.getByTestId("card-model-tag");
        assert((await tag.count()) === 1, "the Savant card has no model tag");
        const text = await said(tag);
        const drawn = await drawnText(tag);
        assert(text === TAG && drawn === SHORT.toLowerCase(), `the card tag says "${text}" and shows "${drawn}"`);
        await onScreen(tag, "the card tag", 'a[href^="/g/"]');
        // Neither the view badge nor a Mature tag may overlap it, and it stays inside the picture.
        const boxes = await savCard.evaluate((article) => {
          const tagEl = article.querySelector("[data-testid=card-model-tag]");
          const frame = tagEl.parentElement.getBoundingClientRect();
          const t = tagEl.getBoundingClientRect();
          const others = [...tagEl.parentElement.querySelectorAll(":scope > span")].filter((s) => s !== tagEl).map((s) => ({ text: s.textContent, b: s.getBoundingClientRect().toJSON() }));
          return { t: t.toJSON(), frame: frame.toJSON(), others };
        });
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        for (const o of boxes.others) assert(!hit(boxes.t, o.b), `the tag overlaps "${o.text}"`);
        const { t, frame } = boxes;
        assert(t.left >= frame.left && t.right <= frame.right && t.top >= frame.top && t.bottom <= frame.bottom, "the tag spills out of the picture");
        await noSideScroll(page);
        // One screenshot showing both cards: scroll so the first of them is at the top.
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot(page, `${name}-gallery`);
        await savCard.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await shot(page, `${name}-gallery-savant-card`);
        await plainCard.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await shot(page, `${name}-gallery-default-card`);
        return `besides: ${boxes.others.map((o) => o.text).join(", ")}`;
      });
    }
    await page.setViewportSize(DESK);
  }
} catch (err) {
  failed = true;
  console.log(`FAIL flow: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`);
} finally {
  await browser.close();
}

if (errors.length) console.log(`page errors (${errors.length}): ${errors.slice(0, 5).join(" | ")}`);
console.log(`\n${passed} passed${failed ? ", some failed" : ""}. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);

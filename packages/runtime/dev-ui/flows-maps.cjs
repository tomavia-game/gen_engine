const { chromium } = require("playwright");
const { resolve } = require("node:path");

const PAGE = "file://" + resolve(__dirname, "index.html");
const KITS = ["classic", "ghost", "tactical", "arcade", "diegetic", "storybook", "pixel"];
const only = process.argv.slice(2);
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "  " + detail}`);
  if (!ok) failed++;
};

const FAKE_PAD = () => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
  const pad = { id: "fake", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons, timestamp: 0 };
  window.__pad = { press(i, on) { buttons[i].pressed = on; buttons[i].value = on ? 1 : 0; } };
  navigator.getGamepads = () => [pad];
};

const SCREENS = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  small: { viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tall: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

async function open(browser, kit, query, screen = "desktop", pad = false) {
  const ctx = await browser.newContext(SCREENS[screen]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  if (pad) await page.addInitScript(FAKE_PAD);
  await page.goto(`${PAGE}?bare=1&hud=${kit}&${query}${screen === "desktop" ? "" : "&kind=touch"}`);
  await page.waitForTimeout(500);
  if (screen === "tall") await page.locator(".gx-rotate button").tap({ timeout: 1500 }).catch(() => undefined);
  if (pad) await page.evaluate(() => window.dispatchEvent(new Event("gamepadconnected")));
  await page.waitForTimeout(250);
  page.errors = errors;
  return page;
}

const log = (page) => page.evaluate(() => window.__dev.sim.log.map((c) => JSON.stringify(c)));
const mode = (page) => page.evaluate(() => window.__dev.sim.state.mode);
const sleep = (page, ms) => page.waitForTimeout(ms);
const dialog = (page) => page.textContent(".gx-ow-map").catch(() => "");
const focusText = (page) => page.evaluate(() => (document.activeElement?.getAttribute("aria-label") ?? "") + (document.activeElement?.textContent ?? ""));
const waypoints = async (page) => (await log(page)).filter((c) => c.includes('"waypoint"') && !c.includes("clear"));
const done = async (p, label) => {
  check(`${label}: no page errors`, p.errors.length === 0, p.errors.join(" ; "));
  await p.context().close();
};

const KEY_STEPS = {
  classic: ["ArrowDown"],
  ghost: ["ArrowLeft"],
  tactical: ["ArrowRight"],
  arcade: ["ArrowRight"],
  diegetic: ["ArrowRight"],
  storybook: ["ArrowDown"],
  pixel: ["ArrowRight", "ArrowRight", "ArrowUp", "Enter"],
};
const PAD = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15, Enter: 0, Escape: 1 };

async function keys(kit, browser) {
  const p = await open(browser, kit, "state=ow_map");
  check(`${kit} keys: the map is open and drawn`, (await mode(p)) === "menu" && (await p.isVisible(".gx-ow-mapcanvas")));
  check(`${kit} keys: names the next step and where you are`, /Gull Crate/.test(await dialog(p)) && /Old Quarter/.test(await dialog(p)), (await dialog(p)).slice(0, 200));
  const before = await focusText(p);
  const status = kit === "pixel" ? await p.textContent(".gm-st-cur") : "";
  for (const k of KEY_STEPS[kit]) {
    await p.keyboard.press(k);
    await sleep(p, 120);
  }
  if (kit === "pixel") check("pixel keys: the cursor moved and the menu opened", (await p.isVisible(".gm-cmd")) && (await p.textContent(".gm-st-cur")) !== status, await p.textContent(".gm-st-cur"));
  else check(`${kit} keys: a direction picks another place`, (await focusText(p)) !== before || kit === "diegetic", `${before} -> ${await focusText(p)}`);
  if (kit === "storybook") {
    const side = () => p.evaluate(() => document.activeElement?.closest("[data-gm-col]")?.getAttribute("data-gm-col") ?? "");
    const from = await side();
    await p.keyboard.press("ArrowRight");
    await sleep(p, 120);
    const mid = await side();
    await p.keyboard.press("ArrowRight");
    await sleep(p, 120);
    check("storybook keys: left and right change side", from === "0" && mid === "1" && (await side()) === "2", `${from} ${mid} ${await side()}`);
  }
  await p.keyboard.press("Enter");
  await sleep(p, 250);
  check(`${kit} keys: Enter sets a waypoint`, (await waypoints(p)).length === 1, (await log(p)).join());
  if (kit === "pixel") {
    await p.keyboard.press("Enter");
    await sleep(p, 150);
  }
  const clear = p.locator(".gx-ow-map button", { hasText: /Clear (your )?waypoint/ }).first();
  check(`${kit} keys: offers to clear the waypoint`, (await clear.count()) === 1, (await dialog(p)).slice(0, 160));
  await clear.click({ timeout: 2000 }).catch(() => undefined);
  await sleep(p, 200);
  check(`${kit} keys: clears it`, (await log(p)).some((c) => c.includes('"clear":true')), (await log(p)).join());
  if (kit === "pixel") {
    await p.keyboard.press("Enter");
    await sleep(p, 150);
    check("pixel keys: the menu lists places", (await p.locator(".gm-cmd button", { hasText: "Places" }).count()) === 1);
    await p.locator(".gm-cmd button", { hasText: "Places" }).click();
    await sleep(p, 150);
    check("pixel keys: every place is in the list", (await p.locator(".gm-cmd .gx-ow-entry").count()) >= 10);
    await p.keyboard.press("Escape");
    await sleep(p, 120);
  }
  const key = p.locator(".gx-ow-map button", { hasText: /^Key$/ }).first();
  if (!(await p.locator(".gx-ow-map [aria-label='Legend']").count())) await key.click();
  await sleep(p, 150);
  const legend = await p.locator(".gx-ow-map [aria-label='Legend'] .gx-ow-leg").count();
  check(`${kit} keys: the key names every kind of marker`, legend >= 12, String(legend));
  if (kit === "pixel") await p.keyboard.press("Escape");
  const zoom = p.locator(".gx-ow-map [aria-label='Zoom in'], .gm-cmd button:has-text('Zoom in')");
  check(`${kit} keys: zoom is on the screen`, (await zoom.count()) >= 1);
  if (kit === "pixel") {
    await p.keyboard.press("Escape");
    await sleep(p, 120);
  }
  await p.keyboard.press("Escape");
  await sleep(p, 250);
  check(`${kit} keys: Escape closes`, (await log(p)).at(-1) === '{"type":"menu","menu":""}', (await log(p)).slice(-3).join());
  await done(p, `${kit} keys`);

  const q = await open(browser, kit, "state=ow_map");
  await q.locator(".gx-ow-map .gx-ow-tab", { hasText: "Items" }).click();
  await sleep(q, 200);
  check(`${kit} mouse: the Items tab opens the bag`, (await log(q)).includes('{"type":"menu","menu":"inventory"}'), (await log(q)).join());
  await done(q, `${kit} mouse tabs`);

  const r = await open(browser, kit, "state=ow_map");
  const box = await r.locator(".gx-ow-mapcanvas").boundingBox();
  await r.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.3);
  await sleep(r, 200);
  if (kit === "pixel") {
    check("pixel mouse: a click moves the cursor and opens the menu", await r.isVisible(".gm-cmd"));
    await r.locator(".gm-cmd button", { hasText: "Waypoint here" }).click();
    await sleep(r, 200);
  }
  check(`${kit} mouse: a click on the map sets a waypoint`, (await waypoints(r)).length === 1, (await log(r)).join());
  await r.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await r.mouse.wheel(0, -300);
  await sleep(r, 150);
  await r.locator(".gx-ow-map .gx-ow-close").click();
  await sleep(r, 250);
  check(`${kit} mouse: Close closes`, (await log(r)).at(-1) === '{"type":"menu","menu":""}');
  await done(r, `${kit} mouse`);
}

async function pad(kit, browser) {
  const p = await open(browser, kit, "state=ow_map", "desktop", true);
  const tap = async (k) => {
    await p.evaluate((i) => window.__pad.press(i, true), PAD[k]);
    await sleep(p, 110);
    await p.evaluate((i) => window.__pad.press(i, false), PAD[k]);
    await sleep(p, 220);
  };
  for (const k of KEY_STEPS[kit]) await tap(k);
  await tap("Enter");
  check(`${kit} pad: the stick picks a place and A sets a waypoint`, (await waypoints(p)).length === 1, (await log(p)).join());
  await tap("Escape");
  if ((await mode(p)) === "menu" && (await log(p)).at(-1) !== '{"type":"menu","menu":""}') await tap("Escape");
  check(`${kit} pad: B closes`, (await log(p)).at(-1) === '{"type":"menu","menu":""}', (await log(p)).slice(-3).join());
  await done(p, `${kit} pad`);
}

async function touch(kit, browser, screen) {
  const p = await open(browser, kit, "state=ow_map", screen);
  const vp = SCREENS[screen].viewport;
  const off = await p.evaluate(([w, h]) => [...document.querySelectorAll(".gx-ow-map button, .gx-ow-map canvas")].filter((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (!r.width || s.visibility === "hidden") return false;
    const box = el.closest("[data-gx-scroll]")?.getBoundingClientRect();
    if (box && (r.bottom < box.top || r.top > box.bottom || r.right < box.left || r.left > box.right)) return false;
    return !box && (r.left < -2 || r.top < -2 || r.right > w + 2 || r.bottom > h + 2);
  }).map((el) => `${el.className}`.slice(0, 40)), [vp.width, vp.height]);
  check(`${kit} ${screen}: nothing off the screen`, off.length === 0, off.join(" | "));
  const box = await p.locator(".gx-ow-mapcanvas").boundingBox();
  check(`${kit} ${screen}: the map has room`, box.width >= 150 && box.height >= 110, `${Math.round(box.width)}x${Math.round(box.height)}`);
  const spot = await p.evaluate(() => {
    const c = document.querySelector(".gx-ow-mapcanvas").getBoundingClientRect();
    for (let gy = 0.3; gy < 0.9; gy += 0.1) for (let gx = 0.2; gx < 0.9; gx += 0.1) {
      const x = c.left + c.width * gx, y = c.top + c.height * gy;
      if (document.elementFromPoint(x, y)?.classList.contains("gx-ow-mapcanvas")) return { x, y };
    }
    return null;
  });
  check(`${kit} ${screen}: part of the map is free to tap`, !!spot);
  if (spot) await p.touchscreen.tap(spot.x, spot.y);
  await sleep(p, 250);
  if (kit === "pixel") {
    check(`pixel ${screen}: a tap opens the menu inside the screen`, await p.isVisible(".gm-cmd"));
    await p.locator(".gm-cmd button", { hasText: "Waypoint here" }).tap();
    await sleep(p, 250);
  }
  check(`${kit} ${screen}: a tap sets a waypoint`, (await waypoints(p)).length === 1, (await log(p)).join());
  await p.locator(".gx-ow-map .gx-ow-close").tap();
  await sleep(p, 300);
  check(`${kit} ${screen}: Close closes`, (await log(p)).at(-1) === '{"type":"menu","menu":""}', (await log(p)).slice(-2).join());
  await done(p, `${kit} ${screen}`);
}

(async () => {
  const browser = await chromium.launch();
  for (const kit of KITS.filter((k) => !only.length || only.includes(k))) {
    await keys(kit, browser);
    await pad(kit, browser);
    for (const screen of ["phone", "small", "tall"]) await touch(kit, browser, screen);
  }
  await browser.close();
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

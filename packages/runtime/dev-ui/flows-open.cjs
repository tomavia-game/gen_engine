// End-to-end checks of the open-world HUD on the dev page in headless Chromium.
//   node packages/runtime/dev-ui/build.mjs && node packages/runtime/dev-ui/flows-open.cjs
// Keyboard, a faked gamepad and touch taps drive each open-world screen; the checks
// read the UI commands the mock sim received and what the page shows.
const { chromium } = require("playwright");
const { resolve } = require("node:path");

const PAGE = "file://" + resolve(__dirname, "index.html");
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

async function open(browser, query, opts = {}) {
  const ctx = await browser.newContext(opts.touch
    ? { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  if (opts.pad) await page.addInitScript(FAKE_PAD);
  await page.goto(`${PAGE}?bare=1&${query}`);
  await page.waitForTimeout(450);
  page.errors = errors;
  return page;
}
const log = (page) => page.evaluate(() => window.__dev.sim.log.map((c) => JSON.stringify(c)));
const mode = (page) => page.evaluate(() => window.__dev.sim.state.mode);
const sleep = (page, ms) => page.waitForTimeout(ms);
const has = async (page, sel) => (await page.locator(sel).count()) > 0;
const text = (page, sel) => page.textContent(sel).catch(() => "");
const done = async (p, label) => {
  check(`${label}: no page errors`, p.errors.length === 0, p.errors.join(" ; "));
  await p.context().close();
};

(async () => {
  const browser = await chromium.launch();

  // On foot in the city: the next step names a person and a place; E at the giver opens the offer; Enter accepts.
  {
    const p = await open(browser, "state=ow_city");
    check("city: next step names who and where", /Talk to Rook at Rook's Garage/.test(await text(p, ".gx-ow-panel")));
    check("city: tracker replaced by the mission panel", !(await p.isVisible(".gx-tr .gx-quests")));
    check("city: minimap drawn", await has(p, ".gx-ow-minimap-canvas"));
    check("city: route chip names the target", /Rook/.test(await text(p, ".gx-ow-route")));
    await p.keyboard.press("KeyE");
    await sleep(p, 250);
    check("offer: E at the giver opens it", (await mode(p)) === "offer" && (await p.isVisible(".gx-ow-offer")));
    const card = await text(p, ".gx-ow-offer");
    check("offer: what, where, reward", /Wheels of Your Own/.test(card) && /Pier Four in Harbor Row/.test(card) && /150 Chits/.test(card), card);
    await sleep(p, 300);
    await p.keyboard.press("Enter");
    await sleep(p, 300);
    check("offer: Enter accepts", (await log(p)).includes('{"type":"accept"}') && (await mode(p)) === "playing", (await log(p)).join());
    check("offer: the mission panel shows the first step", /Steal the Courier Van/.test(await text(p, ".gx-ow-panel")));
    await done(p, "city");
  }

  // Declining by Escape.
  {
    const p = await open(browser, "state=ow_offer");
    await sleep(p, 300);
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    check("offer: Escape declines", (await log(p)).includes('{"type":"decline"}') && (await mode(p)) === "playing");
    await done(p, "decline");
  }

  // Failed mission: says why; Retry by Enter, Abandon by arrow and Enter.
  {
    const p = await open(browser, "state=ow_failed");
    check("failed: says why", /Ines Larkspur was killed/.test(await text(p, ".gx-ow-failed")));
    await sleep(p, 500);
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("failed: Enter retries", (await log(p))[0] === '{"type":"retry"}' && (await mode(p)) === "playing", (await log(p)).join());
    await done(p, "retry");
    const q = await open(browser, "state=ow_failed");
    await sleep(q, 500);
    await q.keyboard.press("ArrowDown");
    await q.keyboard.press("Enter");
    await sleep(q, 200);
    check("failed: arrow then Enter abandons", (await log(q))[0] === '{"type":"abandon"}', (await log(q)).join());
    await done(q, "abandon");
  }

  // Map by keyboard: M opens it, a click sets a waypoint, the route follows it, M closes.
  {
    const p = await open(browser, "state=ow_city");
    await p.keyboard.press("KeyM");
    await sleep(p, 300);
    check("map: M opens it", (await mode(p)) === "menu" && (await p.isVisible(".gx-ow-map")), await mode(p));
    check("map: lists the next step first", /Rook/.test(await text(p, ".gx-ow-entry")));
    const box = await p.locator(".gx-ow-mapcanvas").boundingBox();
    await p.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await sleep(p, 200);
    const wp = (await log(p)).find((c) => c.includes('"waypoint"')) ?? "";
    check("map: a click sets a waypoint", /"x":\d/.test(wp) && !/clear/.test(wp), wp);
    check("map: offers to clear it", /Clear your waypoint/.test(await text(p, ".gx-ow-list")));
    await p.keyboard.press("KeyM");
    await sleep(p, 300);
    check("map: M closes it", (await mode(p)) === "playing");
    check("map: the route chip now goes to the waypoint", /Your waypoint/.test(await text(p, ".gx-ow-route")));
    await done(p, "map");
  }

  // Map list by keyboard: arrows move, Enter sets the waypoint at that place; left and right zoom.
  {
    const p = await open(browser, "state=ow_map");
    await sleep(p, 300);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("ArrowDown");
    await sleep(p, 100);
    const focused = await p.evaluate(() => document.activeElement?.textContent ?? "");
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("map list: Enter on a mission sets a waypoint there", (await log(p)).some((c) => c === '{"type":"waypoint","x":104,"y":89}'), focused + " " + (await log(p)).join());
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    check("map list: Escape closes", (await log(p)).at(-1) === '{"type":"menu","menu":""}');
    await done(p, "map list");
  }

  // Weapon wheel: arrows go round, Enter picks and closes.
  {
    const p = await open(browser, "state=ow_wheel");
    await sleep(p, 300);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Enter");
    await sleep(p, 300);
    const l = await log(p);
    check("wheel: ArrowRight + Enter picks the next weapon", l[0] === '{"type":"select_weapon","weapon":"smg"}' && l[1] === '{"type":"menu","menu":""}', l.join());
    await done(p, "wheel");
  }

  // Crafting: the first ready recipe has focus; Enter makes one; blocked recipes say why.
  {
    const p = await open(browser, "state=ow_craft");
    await sleep(p, 300);
    const all = await text(p, ".gx-ow-craft");
    check("craft: blocked recipe says what is missing", /You need \d+ more Stone/.test(all), all.slice(0, 200));
    check("craft: station out of reach is named", /Needs a Furnace nearby|Not in reach/.test(all));
    await p.keyboard.press("Enter");
    await sleep(p, 250);
    check("craft: Enter makes one", (await log(p))[0] === '{"type":"craft","recipe":"r_planks","n":1}', (await log(p)).join());
    // The counts on screen follow at once: 6 planks + 4 made.
    check("craft: held counts update on screen", /4 Plank\s*have 10/.test(await text(p, ".gx-ow-craft")), (await text(p, ".gx-ow-craft")).slice(0, 160));
    await p.click(".gx-ow-tab:has-text('Items')");
    await sleep(p, 250);
    check("tabs: Items switches menus", (await log(p)).at(-1) === '{"type":"menu","menu":"inventory"}');
    await done(p, "craft");
  }

  // Items: a block item can be placed straight from the bag.
  {
    const p = await open(browser, "state=ow_items");
    await p.click(".gx-ow-cell[aria-label^='Plank Wall']");
    await sleep(p, 150);
    await p.click(".gx-ow-detail .gx-btn");
    await sleep(p, 300);
    const l = await log(p);
    check("items: Place closes the bag and enters build mode", l.includes('{"type":"menu","menu":""}') && l.includes('{"type":"build","item":"plank_wall_item"}'), l.join());
    check("build: bar shows what is in hand", await p.isVisible(".gx-ow-build"));
    await done(p, "items");
  }

  // Build mode with a blocked ghost: the reason is shown; B leaves.
  {
    const p = await open(browser, "state=ow_build");
    check("build: red ghost says why", /Can't place here: Too far/.test(await text(p, ".gx-ow-build")));
    await p.keyboard.press("KeyB");
    await sleep(p, 200);
    check("build: B leaves build mode", (await log(p))[0] === '{"type":"build","item":""}', (await log(p)).join());
    await done(p, "build");
  }

  // Dusk warning and the mission passed card.
  {
    const p = await open(browser, "state=ow_dusk");
    check("dusk: the clock warns before night", (await has(p, ".gx-ow-clock.is-warn")) && /Night in/.test(await text(p, ".gx-ow-clock")));
    await done(p, "dusk");
    const q = await open(browser, "state=ow_passed");
    check("passed: banner with the reward", /Mission passed/.test(await text(q, ".gx-banner")) && /\+150 Chits/.test(await text(q, ".gx-banner")));
    check("passed: money rises", /\+150/.test(await text(q, ".gx-ow-money")));
    await done(q, "passed");
  }

  // Title with a save: Continue by Enter; New game asks first.
  {
    const p = await open(browser, "state=ow_title");
    check("title: Continue says where it was saved", /Day 3, Harbor Row/.test(await text(p, ".gx-ow-titlemenu")));
    await sleep(p, 400);
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("title: Enter continues", (await log(p))[0] === '{"type":"continue"}' && (await mode(p)) === "playing", (await log(p)).join());
    await done(p, "continue");
    const q = await open(browser, "state=ow_title");
    await sleep(q, 400);
    await q.keyboard.press("ArrowDown");
    await q.keyboard.press("Enter");
    await sleep(q, 250);
    check("title: New game asks before replacing the save", /replaced the next time/.test(await text(q, ".gx-ow-titlemenu")) && (await log(q)).length === 0);
    await q.keyboard.press("Enter");
    await sleep(q, 250);
    check("title: confirming starts a new game", (await log(q))[0] === '{"type":"start"}', (await log(q)).join());
    await done(q, "new game");
  }

  // Gamepad: Back opens the map and closes it again (the input layer's binding).
  {
    const p = await open(browser, "state=ow_city", { pad: true });
    await p.evaluate(() => window.dispatchEvent(new Event("gamepadconnected")));
    const tap = async (b) => {
      await p.evaluate((i) => window.__pad.press(i, true), b);
      await sleep(p, 120);
      await p.evaluate((i) => window.__pad.press(i, false), b);
      await sleep(p, 300);
    };
    await tap(8);
    check("pad: Back opens the map", (await mode(p)) === "menu", await mode(p));
    check("pad: glyphs follow the pad", /Back/.test(await text(p, ".gx-ow-close")), await text(p, ".gx-ow-close"));
    await tap(8);
    check("pad: Back closes the map", (await mode(p)) === "playing", await mode(p));
    // Holding RB opens the weapon wheel.
    await p.evaluate(() => window.__pad.press(5, true));
    await sleep(p, 600);
    await p.evaluate(() => window.__pad.press(5, false));
    await sleep(p, 200);
    check("pad: holding RB opens the weapon wheel", (await log(p)).includes('{"type":"menu","menu":"weapons"}'), (await log(p)).join());
    await done(p, "pad");
  }

  // Keyboard: hold V for the wheel; hint tokens and What now? show the open-world keys.
  {
    const p = await open(browser, "state=ow_city");
    check("tokens: {map} drawn as the M key", (await p.locator(".gx-hint .gx-key").allTextContents()).includes("M"));
    await p.keyboard.down("KeyV");
    await sleep(p, 600);
    await p.keyboard.up("KeyV");
    await sleep(p, 200);
    check("keys: holding V opens the weapon wheel", (await mode(p)) === "menu" && (await p.isVisible(".gx-ow-wheel")), await mode(p));
    await p.keyboard.press("Escape");
    await sleep(p, 300);
    await p.keyboard.press("KeyH");
    await sleep(p, 300);
    const ctl = await text(p, ".gx-controls");
    check("help: open-world controls by situation", /On foot/.test(ctl) && /Driving/.test(ctl) && /Menus/.test(ctl) && /Reload/.test(ctl), ctl.slice(0, 200));
    await done(p, "keys");
  }

  // Touch layouts from the input layer: driving and building.
  {
    const p = await open(browser, "state=ow_drive&kind=touch", { touch: true });
    for (const b of ["Brake", "Drift", "Get out", "Horn"]) check(`touch drive: ${b} button`, await p.isVisible(`.gx-tbtn[aria-label='${b}']`));
    await done(p, "touch drive");
    const q = await open(browser, "state=ow_build&game=survival&kind=touch", { touch: true });
    for (const b of ["Place", "Mine", "Done"]) check(`touch build: ${b} button`, await q.isVisible(`.gx-tbtn[aria-label='${b}']`));
    await q.touchscreen.tap(560, 140);
    await sleep(q, 150);
    const t = await q.evaluate(() => window.__dev.input.touchTarget);
    check("touch build: a tap on the world picks the cell", !!t && Math.abs(t.x - 560) < 2, JSON.stringify(t));
    await done(q, "touch build");
  }

  // Touch: the Map button opens the map, a tap sets a waypoint, Close closes.
  {
    const p = await open(browser, "state=ow_city&kind=touch", { touch: true });
    await p.tap(".gx-ow-mbtn[aria-label='Map']");
    await sleep(p, 300);
    check("touch: Map button opens the map", (await mode(p)) === "menu");
    const box = await p.locator(".gx-ow-mapcanvas").boundingBox();
    await p.touchscreen.tap(box.x + box.width * 0.6, box.y + box.height * 0.5);
    await sleep(p, 200);
    check("touch: a tap sets a waypoint", (await log(p)).some((c) => c.includes('"waypoint"')), (await log(p)).join());
    await p.tap(".gx-ow-close");
    await sleep(p, 300);
    check("touch: Close closes", (await mode(p)) === "playing");
    await done(p, "touch");
  }

  await browser.close();
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

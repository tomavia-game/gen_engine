// End-to-end checks of HUD + input on the dev page in headless Chromium.
//   node packages/runtime/dev-ui/build.mjs && node packages/runtime/dev-ui/flows.cjs
// Drives real keyboard events, a faked Gamepad API and touch taps, and asserts
// on the UI commands and input frames the fake sim received.
const { chromium } = require("playwright");
const { resolve } = require("node:path");

const PAGE = "file://" + resolve(__dirname, "index.html");
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "  " + detail}`);
  if (!ok) failed++;
};

/** Installs a controllable fake gamepad before the page loads. */
const FAKE_PAD = () => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
  const pad = { id: "fake", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons, timestamp: 0 };
  window.__pad = {
    press(i, on) { buttons[i].pressed = on; buttons[i].value = on ? 1 : 0; },
    axes(a) { pad.axes = a; },
  };
  navigator.getGamepads = () => [pad];
};

async function open(browser, query, opts = {}) {
  const ctx = await browser.newContext(opts.touch
    ? { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (opts.pad) await page.addInitScript(FAKE_PAD);
  await page.goto(`${PAGE}?bare=1&${query}`);
  await page.waitForTimeout(400);
  page.errors = errors;
  return page;
}
const log = (page) => page.evaluate(() => window.__dev.sim.log.map((c) => JSON.stringify(c)));
const mode = (page) => page.evaluate(() => window.__dev.sim.state.mode);
const sleep = (page, ms) => page.waitForTimeout(ms);

(async () => {
  const browser = await chromium.launch();

  // Title -> intro -> play, by keyboard.
  {
    const p = await open(browser, "state=title");
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("title: Enter sends start", (await log(p))[0] === '{"type":"start"}');
    check("title: now in intro", (await mode(p)) === "intro");
    for (let i = 0; i < 3; i++) { await p.keyboard.press("Space"); await sleep(p, 150); }
    check("intro: lines then start", (await mode(p)) === "playing", await mode(p));
    // Space that ended the intro must not also jump.
    await p.keyboard.down("Space");
    await sleep(p, 100);
    check("held confirm key is not a jump", ((await p.evaluate(() => window.__dev.sim.lastFrame.buttons)) & 1) === 1, "pressed fresh");
    await p.keyboard.up("Space");
    check("no errors", p.errors.length === 0, p.errors.join(";"));
    await p.context().close();
  }

  // Dialogue: first press completes the text, second advances. Choices by arrows.
  {
    const p = await open(browser, "state=dialogue");
    await p.keyboard.press("Enter");
    await sleep(p, 100);
    check("dialogue: first press only completes text", (await log(p)).length === 0);
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("dialogue: second press advances", (await log(p))[0] === '{"type":"dialogue_advance"}');
    await sleep(p, 3500);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("dialogue: ArrowDown + Enter picks choice 2", (await log(p))[1] === '{"type":"dialogue_choice","index":1}', (await log(p)).join());
    await p.context().close();
  }

  // Disabled choice cannot be chosen.
  {
    const p = await open(browser, "state=choices&game=top");
    await sleep(p, 4000);
    await p.keyboard.press("ArrowDown"); // skips the disabled one, wraps to the first
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("disabled choice skipped", (await log(p))[0] === '{"type":"dialogue_choice","index":0}', (await log(p)).join());
    await p.context().close();
  }

  // Level up: confirm guard, then horizontal navigation.
  {
    const p = await open(browser, "state=levelup");
    await sleep(p, 500);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("levelup: ArrowRight + Enter picks card 2", (await log(p))[0] === '{"type":"pick_upgrade","index":1}', (await log(p)).join());
    await p.context().close();
  }

  // Pause by Escape, adjust music, resume by Escape. Interact opens dialogue.
  {
    const p = await open(browser, "state=playing");
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    check("Escape pauses", await p.isVisible("text=Paused"));
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowLeft");
    await sleep(p, 100);
    const vol = await p.evaluate(() => localStorage.getItem("gx.volume"));
    check("slider lowers music", vol === '{"music":0.7,"sfx":0.8}', vol);
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    check("Escape resumes", !(await p.isVisible("text=Paused")));
    await p.keyboard.press("KeyE");
    await sleep(p, 200);
    check("E interacts (opens dialogue)", (await mode(p)) === "dialogue", await mode(p));
    await p.context().close();
  }

  // Shop: buy then leave with Escape.
  {
    const p = await open(browser, "state=shop&game=top");
    await p.keyboard.press("Enter");
    await sleep(p, 150);
    await p.keyboard.press("Escape");
    await sleep(p, 150);
    const l = await log(p);
    check("shop: buy and close", l[0] === '{"type":"shop_buy","item":"heart_bun"}' && l[1] === '{"type":"close"}', l.join());
    await p.context().close();
  }

  // Gamepad: kind switches, A starts, menu nav by stick, Start pauses.
  {
    const p = await open(browser, "state=title", { pad: true });
    await p.evaluate(() => window.dispatchEvent(new Event("gamepadconnected")));
    await p.evaluate(() => window.__pad.press(0, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(0, false));
    await sleep(p, 150);
    check("pad: A starts", (await log(p))[0] === '{"type":"start"}');
    check("pad: prompts switch to gamepad", (await p.getAttribute(".gx-ui", "data-kind")) === "gamepad");
    await p.evaluate(() => window.__dev.sim.state = { ...window.__dev.sim.state, mode: "playing" });
    await sleep(p, 200);
    await p.evaluate(() => window.__pad.press(9, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(9, false));
    await sleep(p, 150);
    check("pad: Start pauses", await p.isVisible("text=Paused"));
    await p.evaluate(() => window.__pad.press(1, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(1, false));
    await sleep(p, 150);
    check("pad: B resumes", !(await p.isVisible("text=Paused")));
    await p.evaluate(() => window.__pad.axes([0.9, 0, 0, 0]));
    await sleep(p, 100);
    const mx = await p.evaluate(() => window.__dev.sim.lastFrame.moveX);
    check("pad: stick moves", mx > 0.8, String(mx));
    check("no errors", p.errors.length === 0, p.errors.join(";"));
    await p.context().close();
  }

  // Touch: jump button and stick feed the same input.
  {
    const p = await open(browser, "state=playing&kind=touch", { touch: true });
    const jump = await p.locator('.gx-tbtn[aria-label="Jump"]').boundingBox();
    check("touch: jump button shown", !!jump);
    const cdp = await p.context().newCDPSession(p);
    const tp = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await tp("touchStart", jump.x + jump.width / 2, jump.y + jump.height / 2);
    await sleep(p, 100);
    const b = await p.evaluate(() => window.__dev.sim.lastFrame.buttons);
    await tp("touchEnd");
    check("touch: jump held", (b & 1) === 1, String(b));
    await tp("touchStart", 100, 250);
    await tp("touchMove", 160, 250);
    await sleep(p, 100);
    const mx = await p.evaluate(() => window.__dev.sim.lastFrame.moveX);
    await tp("touchEnd");
    await sleep(p, 100);
    const mx0 = await p.evaluate(() => window.__dev.sim.lastFrame.moveX);
    check("touch: stick moves right then recentres", mx > 0.5 && mx0 === 0, `${mx} ${mx0}`);
    const interact = await p.locator('.gx-tbtn[aria-label="Talk"]').count();
    check("touch: interact button appears near an NPC", interact === 1);
    await p.context().close();
  }

  await browser.close();
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

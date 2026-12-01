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

  /* ------------------------------------------------------------- guidance */

  // Briefing at the start of play: goal and first step, closed by Enter, and the opening quest card is folded into it.
  {
    const p = await open(browser, "state=briefing");
    await sleep(p, 400);
    const brief = await p.textContent(".gx-brief").catch(() => "");
    check("briefing: shows goal and first step", /Your goal/.test(brief) && /First/.test(brief) && /Rime Warden/.test(brief), brief);
    await p.keyboard.press("Enter");
    await sleep(p, 200);
    check("briefing: Enter closes it", (await p.locator(".gx-brief").count()) === 0);
    check("briefing: no duplicate New objective card", (await p.locator(".gx-objcard").count()) === 0);
    check("no errors", p.errors.length === 0, p.errors.join(";"));
    await p.context().close();
  }

  // Tracker with a blocked step, the edge arrow, and the camera bringing the target into view.
  {
    const p = await open(browser, "state=guide");
    await sleep(p, 300);
    const next = await p.textContent(".gx-next").catch(() => "");
    check("tracker: Next line with its reason", /Open the chest/.test(next) && /needs the Beacon Key/.test(next), next);
    check("waypoint: edge arrow when off screen", (await p.getAttribute(".gx-wp", "data-mode")) === "edge");
    check("waypoint: label and distance", /Frozen Stair/.test(await p.textContent(".gx-wp-label")) && /\d+ m/.test(await p.textContent(".gx-wp-dist")));
    await p.evaluate(() => window.__dev.pan(25, -5));
    await sleep(p, 200);
    check("waypoint: marker once the camera shows the target", (await p.getAttribute(".gx-wp", "data-mode")) === "on");
    // Keyboard: H and Tab open "What now?", which pauses the game; H closes it.
    await p.keyboard.press("h");
    await sleep(p, 200);
    check("help: H opens What now?", await p.isVisible("text=What now?"));
    const t0 = await p.evaluate(() => window.__dev.sim.state.tick);
    await sleep(p, 200);
    check("help: game paused while open", (await p.evaluate(() => window.__dev.sim.state.tick)) === t0);
    await p.keyboard.press("h");
    await sleep(p, 200);
    check("help: H closes it", !(await p.isVisible("text=What now?")));
    await p.keyboard.press("Tab");
    await sleep(p, 200);
    check("help: Tab opens it", await p.isVisible("text=What now?"));
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    check("help: Escape closes it and play resumes", !(await p.isVisible("text=What now?")) && !(await p.isVisible("text=Paused")));
    await p.keyboard.press("Escape");
    await sleep(p, 200);
    const pause = await p.textContent(".gx-pause").catch(() => "");
    check("pause: shows goal and next step", /Your goal/.test(pause) && /Open the chest/.test(pause), pause.slice(0, 80));
    check("no errors", p.errors.length === 0, p.errors.join(";"));
    await p.context().close();
  }

  // Without a renderer projection the waypoint is skipped.
  {
    const p = await open(browser, "state=guide&noproject=1");
    check("waypoint: absent without project", (await p.locator(".gx-wp").count()) === 0 && (await p.locator(".gx-next").count()) === 1);
    await p.context().close();
  }

  // On-screen marker and the interact prompt's words.
  {
    const p = await open(browser, "state=marker");
    await sleep(p, 300);
    check("waypoint: on-screen marker with label", (await p.getAttribute(".gx-wp", "data-mode")) === "on" && (await p.textContent(".gx-wp-name")) === "the chest");
    await p.context().close();
    const q = await open(browser, "state=playing");
    check("interact: says what and to whom", (await q.textContent(".gx-interact")).includes("Talk to Old Tamsin"));
    await q.context().close();
  }

  // An objective changed during a conversation shows after it closes, not behind it.
  {
    const p = await open(browser, "state=dlgquest");
    await sleep(p, 300);
    check("dialogue: objective card held", (await p.locator(".gx-objcard").count()) === 0);
    for (let i = 0; i < 24 && (await mode(p)) === "dialogue"; i++) {
      await p.keyboard.press("Enter");
      await sleep(p, 150);
    }
    await sleep(p, 300);
    const card = await p.textContent(".gx-objcard").catch(() => "");
    check("dialogue: card appears after it closes", (await mode(p)) === "playing" && /New objective/.test(card) && /Rime Warden/.test(card), card);
    await p.context().close();
  }

  // Hint tokens follow the device: keys, then pad buttons when the pad is used.
  {
    const p = await open(browser, "state=hints", { pad: true });
    await sleep(p, 200);
    const keys = await p.locator(".gx-hint .gx-key").allTextContents();
    check("hint: tokens drawn as keys", keys.includes("Space") && keys.includes("Shift"), keys.join());
    check("hint: unknown token as a word", /Climb the vines/.test(await p.textContent(".gx-hint")) && !/[{}]/.test(await p.textContent(".gx-hint")));
    await p.evaluate(() => window.dispatchEvent(new Event("gamepadconnected")));
    await p.evaluate(() => window.__pad.press(3, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(3, false));
    await sleep(p, 200);
    const pads = await p.locator(".gx-hint .gx-padb").allTextContents();
    check("hint: tokens switch to pad buttons", pads.includes("A") && pads.includes("B"), pads.join());
    // Gamepad: the left stick click opens and closes What now?
    await p.evaluate(() => window.__pad.press(10, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(10, false));
    await sleep(p, 200);
    check("help: pad LS opens it", await p.isVisible("text=What now?"));
    check("help: pad controls listed", (await p.textContent(".gx-controls")).includes("Controller"));
    await p.evaluate(() => window.__pad.press(1, true));
    await sleep(p, 100);
    await p.evaluate(() => window.__pad.press(1, false));
    await sleep(p, 200);
    check("help: pad B closes it", !(await p.isVisible("text=What now?")));
    check("no errors", p.errors.length === 0, p.errors.join(";"));
    await p.context().close();
  }

  // Touch: the ? button opens What now? with touch controls; hint tokens name touch buttons.
  {
    const p = await open(browser, "state=hints&kind=touch", { touch: true });
    await sleep(p, 200);
    check("hint: touch names the button", /Jump/.test(await p.textContent(".gx-hint")) && (await p.locator(".gx-hint .gx-tokchip").count()) >= 2);
    await p.tap(".gx-helpbtn");
    await sleep(p, 250);
    check("touch: ? opens What now?", await p.isVisible("text=What now?"));
    check("touch: touch controls listed", (await p.textContent(".gx-controls")).includes("Touch"));
    await p.tap(".gx-help .gx-btn");
    await sleep(p, 250);
    check("touch: closes", !(await p.isVisible("text=What now?")));
    await p.context().close();
  }

  await browser.close();
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

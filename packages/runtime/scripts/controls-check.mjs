// Prove in the real player (<GamePlayer>: the real sim, world, HUD and keyboard input) that a
// player can rebind a control end to end (docs/feedback/streams/d-controls.md, Acceptance):
// the default key works; Pause, Controls, Change, press a new key; the new key works and the
// old one does not; the hints show the new key; the choice survives a reload; a conflict swaps
// and a needed action keeps its last key; Reset goes back; a game that ships its own controls
// (`spec.controls`, given to the dev page as `&controls=<JSON>`) starts with them and Reset goes
// back to them, not to the engine's; the touch layout options move the stick and keep the
// buttons on screen; a controller button can be rebound by capture (a stubbed
// `navigator.getGamepads`, which the input layer polls); in an open world the Driving rows of
// their own (Get out, Handbrake, Horn) are editable, and Get out rebound to O gets the player out
// of a vehicle while E does not (design review 15). Step 0 checks the handle the study's
// harness reads (`[data-gen-player].__genPlayer`: state, controls, controlsSummary(), saves), and
// step 11d that Undo in the Controls screen puts the last change back.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/controls-check.mjs [--game side_emberwake|open_saltmarrow|all] [--out DIR]
// Options: --renderer 2d|3d|auto for the open world (default 2d: the controls do not depend on the
// renderer and software WebGL is very slow), --port N.
//
// Prints one PASS or FAIL line per step with what was observed and exits non-zero on any FAIL.
// Headless software rendering runs far below real time: every wait is on sim ticks or on what is
// on screen, never on the clock.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const which = arg("game", "all");
const out = arg("out", "/tmp/gen-controls");
const port = Number(arg("port", "5189"));
const openRenderer = arg("renderer", "2d");
// --only main,shipped,touch,pad,vehicle: run some parts (main is steps 0 to 7, shipped 8, touch 9, pad 10, vehicle 11).
const only = arg("only", "main,shipped,touch,pad,vehicle").split(",");

/**
 * One game's check: the action rebound, its default key and the new one, a key another action
 * holds (for the conflict), how to see the action happen, and the words a hint uses for it.
 */
const GAMES = {
  side_emberwake: {
    game: "side_emberwake", query: "game=side_emberwake", action: "jump", name: "Jump",
    oldKey: "Space", oldCap: "Space", newKey: "KeyZ", newCap: "Z", conflictKey: "KeyJ", conflictCap: "J", conflictWith: "attack",
    shipped: { keyboard: { jump: ["KeyX"] } }, shippedKey: "KeyX", shippedCap: "X",
    detect: "jump", hintWords: /jump/i,
    pad: { action: "jump", oldButton: 0, newButton: 11, newName: "RS" },
    phone: "390x844",
  },
  open_saltmarrow: {
    game: "open_saltmarrow", query: `game=open_saltmarrow&renderer=${openRenderer}`, action: "map", name: "Map",
    oldKey: "KeyM", oldCap: "M", newKey: "KeyN", newCap: "N", conflictKey: "KeyC", conflictCap: "C", conflictWith: "craft",
    detect: "map", hintWords: /\bmap\b/i,
    // Every foot extra the touch layout can show (Reload, Swap, Sneak): the widest cluster.
    // The "how" line names the key to talk to the first giver ({interact}): rebind it and read the line.
    hint2: { action: "interact", key: "KeyO", cap: "O", oldCap: "E" },
    touchInject: { items: { smg_item: 1, shotgun_item: 1 }, abilities: ["sneak"] },
    // 11: the vehicle rows of their own; Get out moved to O.
    vehicle: { action: "exit", key: "KeyO", cap: "O", oldKey: "KeyE", oldCap: "E", rows: { exit: ["E"], handbrake: ["Shift", "Space"], horn: ["G"] } },
  },
};
const games = which === "all" ? Object.values(GAMES) : [GAMES[which]].filter(Boolean);
if (!games.length) {
  console.error(`unknown game ${which}`);
  process.exit(2);
}

await mkdir(out, { recursive: true });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const results = [];
const t00 = Date.now();

function step(game, name, ok, observed) {
  results.push({ game, name, ok });
  console.log(`${ok === null ? "N/A " : ok ? "PASS" : "FAIL"} ${game} ${name}: ${observed}`);
}

/** Sharing a key is allowed only for these pairs (CONTROL_SHARED in @gen/spec). */
const SHARED = { open: { keyboard: [["jump", "dash"]], gamepad: [["jump", "dash"], ["option", "attack"], ["option2", "special"], ["option", "place"], ["horn", "view"]] } };
/**
 * Open worlds: where an action is live (`ControlAction.contexts` in @gen/spec, copied here because
 * this script runs without the TypeScript sources); two actions with no context in common may
 * share a key (Talk and Get out on E). Everything not listed is live everywhere.
 */
const CONTEXTS = {
  interact: ["foot", "build"], dash: ["foot", "build"], jump: ["foot", "build"], sneak: ["foot", "build"],
  attack: ["foot", "vehicle"], secondary: ["foot", "vehicle"],
  exit: ["vehicle"], handbrake: ["vehicle"], horn: ["vehicle"], place: ["build"], mine: ["build"],
};
const together = (kind, a, b) => {
  if (kind !== "open") return true;
  const all = ["foot", "vehicle", "build"];
  return (CONTEXTS[a] ?? all).some((c) => (CONTEXTS[b] ?? all).includes(c));
};

/** Everything that drives one page. */
function driver(page, g) {
  const P = (fn, a) => page.evaluate(fn, a);
  const S = () => P(() => {
    const c = document.querySelector("[data-gen-player]")?.__genPlayer;
    const s = c?.state;
    const pe = s?.entities.find((e) => e.id === s.player.entity);
    return {
      mode: s?.mode, tick: s?.tick ?? 0, x: pe?.x, y: pe?.y, vy: pe?.vy, menu: s?.open?.menu ?? null, dlg: !!s?.dialogue,
      overlay: document.querySelector(".gx-intro") ? "intro" : document.querySelector(".gx-brief") ? "brief" : document.querySelector(".gx-prompt") ? "title"
        : document.querySelector(".gx-pause, .gx-help, .gx-ctl") ? "menu" : "",
    };
  });
  const tick = async () => (await S()).tick;
  /** Wait until the sim has run `n` more ticks. */
  const waitTicks = async (n, limit = 180000) => {
    const t0 = await tick();
    await page.waitForFunction((t) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) >= t, t0 + n, { timeout: limit, polling: 100 });
  };
  /** Title, intro, briefing and any opening dialogue: confirm until the game is playing. */
  const start = async () => {
    await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
    await page.waitForSelector(".gx-prompt", { timeout: 300000 }).catch(() => {});
    for (let i = 0; i < 60; i++) {
      const s = await S();
      if (s.mode === "playing" && !s.dlg && !s.overlay) break;
      if (s.overlay === "intro") await page.keyboard.press("Escape");
      else if (s.overlay === "menu") await page.keyboard.press("Escape");
      else await page.keyboard.press(s.dlg ? (g.game.startsWith("open") ? "KeyE" : "Enter") : "Enter");
      await page.waitForTimeout(600);
    }
    const s = await S();
    if (s.mode !== "playing" || s.dlg || s.overlay) throw new Error(`could not start the game: ${JSON.stringify(s)}`);
    await waitTicks(30);
  };
  /** Wait until the player stands still (side view: on the ground). */
  const settle = async () => {
    for (let i = 0; i < 40; i++) {
      const a = await S();
      await waitTicks(4);
      const b = await S();
      if (Math.abs(b.y - a.y) < 0.01 && Math.abs(b.vy ?? 0) < 0.01) return;
    }
  };
  /**
   * Hold a key for a few ticks and report whether the action happened: side view, the player
   * rose (the lowest y over the next ticks); open world, the map opened (and is closed again).
   */
  const tryKey = async (key, { pad } = {}) => {
    if (g.detect === "jump") {
      await settle();
      const watch = P((n) => new Promise((res) => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const pe = () => c.state.entities.find((e) => e.id === c.state.player.entity);
        const y0 = pe().y;
        const t0 = c.state.tick;
        let minY = y0;
        const f = () => {
          minY = Math.min(minY, pe().y);
          if (c.state.tick - t0 >= n) res({ y0, minY, rose: y0 - minY });
          else requestAnimationFrame(f);
        };
        f();
      }), 45);
      if (pad !== undefined) await padPress(pad, 12);
      else {
        await page.keyboard.down(key);
        await waitTicks(12);
        await page.keyboard.up(key);
      }
      const r = await watch;
      return { did: r.rose > 0.5, seen: `rose ${r.rose.toFixed(2)} tiles` };
    }
    // Open world: the map key opens the map screen (state.open.menu === "map").
    await page.keyboard.down(key);
    const opened = await page.waitForFunction(() => document.querySelector("[data-gen-player]").__genPlayer.state.open?.menu === "map", null, { timeout: 20000, polling: 100 }).then(() => true, () => false);
    await page.keyboard.up(key);
    if (!opened) {
      // Give it a fair number of ticks before calling it a no.
      await waitTicks(20);
      const s = await S();
      return { did: s.menu === "map", seen: `menu ${JSON.stringify(s.menu)} after 20 ticks` };
    }
    await page.waitForTimeout(300);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-gen-player]").__genPlayer.state.open?.menu, null, { timeout: 30000, polling: 100 });
    const back = await S();
    if (back.overlay) throw new Error(`closing the map left ${back.overlay} open`);
    await waitTicks(5);
    return { did: true, seen: "map opened (state.open.menu = map), closed with Escape" };
  };
  /** Pad button press on the stubbed controller, held for `ticks` sim ticks (or frames when paused). */
  const padPress = async (button, ticks = 6, paused = false) => {
    await P((b) => { window.__pad.buttons[b] = { pressed: true, touched: true, value: 1 }; }, button);
    if (paused) await page.waitForTimeout(400);
    else await waitTicks(ticks);
    await P((b) => { window.__pad.buttons[b] = { pressed: false, touched: false, value: 0 }; }, button);
    if (paused) await page.waitForTimeout(400);
    else await waitTicks(2);
  };
  const openPause = async () => {
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-pause", { timeout: 60000 });
  };
  const openControls = async () => {
    await openPause();
    await page.click("[data-gx-controls-open]");
    await page.waitForSelector("[data-gx-ctl]", { timeout: 30000 });
  };
  const status = () => P(() => {
    const e = document.querySelector("[data-gx-ctl-status]");
    return e ? { kind: e.getAttribute("data-gx-ctl-status"), text: e.textContent } : null;
  });
  const rowCaps = (action) => P((a) => [...document.querySelectorAll(`[data-gx-ctl-row="${a}"] .gx-ctl-cap .gx-key, [data-gx-ctl-row="${a}"] .gx-ctl-cap .gx-padb, [data-gx-ctl-row="${a}"] .gx-ctl-cap .gx-padpill`)].map((e) => e.textContent), action);
  /** Change on a row, then the key: returns the status line. */
  const capture = async (action, key) => {
    await page.click(`[data-gx-ctl-change="${action}"]`);
    await page.waitForSelector("[data-gx-ctl-waiting]", { timeout: 10000 });
    await page.keyboard.press(key);
    await page.waitForSelector("[data-gx-ctl-waiting]", { state: "detached", timeout: 10000 });
    return status();
  };
  /** Back from Controls, then resume; waits until the game runs. */
  const resume = async () => {
    await page.click("[data-gx-ctl-back]");
    await page.waitForSelector(".gx-pause", { timeout: 10000 });
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-pause", { state: "detached", timeout: 10000 });
    await waitTicks(5);
  };
  /** Bindings in force from the player (`__genPlayer.controls.resolved()`). */
  const resolved = () => P(() => document.querySelector("[data-gen-player]").__genPlayer.controls.resolved());
  /** Read-only controls list (the pause menu's or "What now?"'s): the caps on the row named `name`. */
  const listCaps = (name) => P((n) => {
    const rows = [...document.querySelectorAll(".gx-controls .gx-ctrl-row")].filter((r) => r.firstElementChild?.textContent?.trim() === n);
    return rows.map((r) => [...r.querySelectorAll(".gx-key")].map((e) => e.textContent));
  }, name);
  /** Every token hint on screen in plain words (`.gx-toktext` carries the plain text). */
  const tokenHints = () => P(() => [...document.querySelectorAll(".gx-toktext")].map((e) => e.getAttribute("aria-label") ?? ""));
  /** The same hints with the key caps they draw. */
  const tokenCaps = () => P(() => [...document.querySelectorAll(".gx-toktext")].map((e) => ({ text: e.getAttribute("aria-label") ?? "", caps: [...e.querySelectorAll(".gx-key")].map((k) => k.textContent) })));
  return { P, S, waitTicks, start, tryKey, padPress, openPause, openControls, status, rowCaps, capture, resume, resolved, listCaps, tokenHints, tokenCaps };
}

/** Move the keyboard focus with the arrow keys until it is on `selector` (the menus' own navigation). */
async function focusTo(page, selector, path) {
  const here = () => page.evaluate((sel) => {
    const a = document.activeElement;
    return {
      on: !!a?.matches?.(sel), id: a ? [...document.querySelectorAll("*")].indexOf(a) : -1,
      desc: a ? [...a.attributes].filter((x) => x.name.startsWith("data-gx-ctl")).map((x) => x.value).join(" ") || a.tagName.toLowerCase() : "none",
    };
  }, selector);
  // The menus move through their items in order (wrapping); a long list takes many presses.
  for (const key of ["ArrowDown", "ArrowRight"]) {
    for (let i = 0; i < 200; i++) {
      const h = await here();
      if (h.on) return true;
      await page.keyboard.press(key);
      const now = await here();
      path.push(`${key}>${now.desc}`);
      // Down never stays put in a list that wraps; Right moves only where a row is horizontal.
      if (now.id === h.id) break;
    }
  }
  return (await here()).on;
}

/** Inputs held by two actions that may not share them. */
function clashes(kind, r) {
  const out = [];
  for (const device of ["keyboard", "gamepad"]) {
    const holders = new Map();
    for (const [id, inputs] of Object.entries(r[device])) for (const i of inputs) holders.set(i, [...(holders.get(i) ?? []), id]);
    for (const [input, ids] of holders) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const [a, b] = [ids[i], ids[j]];
          const shared = (SHARED[kind]?.[device] ?? []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
          if (together(kind, a, b) && !shared) out.push(`${device} ${input}: ${a}, ${b}`);
        }
      }
    }
  }
  return out;
}

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, ...opts });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && console.log("   [console]", m.text().slice(0, 300)));
  return { ctx, page };
}

const url = (g, extra = "") => `http://localhost:${port}/player.html?${g.query}${extra}`;
const shot = async (page, name) => {
  const f = join(out, `${name}.png`);
  await page.screenshot({ path: f, timeout: 240000 });
  return f;
};

/** Steps 1 to 7 for one game. */
async function mainSteps(g) {
  const G = g.game;
  const kind = G.startsWith("open") ? "open" : "side";
  const { ctx, page } = await newPage();
  const d = driver(page, g);
  try {
    await page.goto(url(g));
    await d.start();

    // 0. The handle the study's harness reads (design review 31): `[data-gen-player].__genPlayer`
    // is the PlayerController with state, controls, controlsSummary() and saves.
    const handle = await d.P(() => {
      const els = document.querySelectorAll("[data-gen-player]");
      const c = els[0]?.__genPlayer;
      return {
        elements: els.length, has: !!c, state: typeof c?.state?.tick === "number", controls: typeof c?.controls?.resolved === "function",
        summary: c && typeof c.controlsSummary === "function" ? c.controlsSummary()?.kind ?? null : null, saves: !!c?.saves && typeof c.saves === "object",
      };
    });
    step(G, "0 [data-gen-player].__genPlayer has state, controls, controlsSummary() and (open worlds) saves",
      handle.elements === 1 && handle.has && handle.state && handle.controls && handle.summary === kind && (kind !== "open" || handle.saves), JSON.stringify(handle)); // only open worlds have a browser save

    // 1. The default key works.
    let r = await d.tryKey(g.oldKey);
    step(G, `1 default ${g.oldCap} does ${g.action}`, r.did, r.seen);

    // 2. Pause, Controls, Change, the new key.
    await d.openControls();
    const before = await d.rowCaps(g.action);
    await page.click(`[data-gx-ctl-change="${g.action}"]`);
    const waiting = !!(await page.waitForSelector("[data-gx-ctl-waiting]", { timeout: 10000 }).catch(() => null));
    const promptLine = (await d.status())?.text;
    await shot(page, `${G}_2_capture`);
    // Escape during a capture stops only the capture: the Controls screen stays, the game stays paused.
    await page.keyboard.press("Escape");
    await page.waitForSelector("[data-gx-ctl-waiting]", { state: "detached", timeout: 10000 });
    const escStatus = await d.status();
    const escStill = !!(await page.$("[data-gx-ctl]"));
    const escPaused = await d.P(() => document.querySelector("[data-gen-player]").__genPlayer.paused);
    step(G, "2a Escape during capture cancels only the capture", escStill && escPaused === true && /Nothing changed/.test(escStatus?.text ?? "") && (await d.rowCaps(g.action)).join() === before.join(),
      `Controls screen ${escStill ? "still open" : "CLOSED"}, status "${escStatus?.text}", game paused ${escPaused}, row ${JSON.stringify(await d.rowCaps(g.action))}`);
    const st = await d.capture(g.action, g.newKey);
    const caps = await d.rowCaps(g.action);
    const focus = await d.P(() => {
      const a = document.activeElement;
      return a && a !== document.body ? `${a.tagName.toLowerCase()}${[...a.attributes].filter((x) => x.name.startsWith("data-gx")).map((x) => `[${x.name}${x.value ? `=${x.value}` : ""}]`).join("")}` : "body";
    });
    await shot(page, `${G}_2_rebound`);
    step(G, `2 rebind ${g.action} to ${g.newCap} in Pause, Controls`,
      waiting && st?.kind === "ok" && caps.includes(g.newCap) && !caps.includes(g.oldCap),
      `before ${JSON.stringify(before)}, capture shown ${waiting} ("${promptLine}"), status ${st?.kind} "${st?.text}", row now ${JSON.stringify(caps)}, focus on ${focus}`);
    // Keyboard alone: arrows move the focus through the screen and it stays inside it.
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    const navFocus = await d.P(() => !!document.activeElement?.closest("[data-gx-ctl]"));
    step(G, "2b Controls screen keeps keyboard focus after a capture", focus !== "body" && navFocus, `focus after capture ${focus}, after two ArrowDown inside the screen: ${navFocus}`);

    // 2c. The press that ends a capture does nothing else: not the help key, not the pause key, not
    // menu navigation, not Space or Enter on the focused button.
    const leaks = [];
    for (const key of ["KeyH", "KeyP", "ArrowDown", "Space", "Enter"]) {
      await page.click(`[data-gx-ctl-change="${g.action}"]`);
      await page.waitForSelector("[data-gx-ctl-waiting]", { timeout: 10000 });
      await page.keyboard.press(key);
      await page.waitForSelector("[data-gx-ctl-waiting]", { state: "detached", timeout: 10000 });
      await page.waitForTimeout(300);
      const o = await d.P((a) => ({
        screen: !!document.querySelector("[data-gx-ctl]"), help: !!document.querySelector(".gx-help"),
        paused: document.querySelector("[data-gen-player]").__genPlayer.paused,
        focus: document.activeElement?.getAttribute("data-gx-ctl-change") === a,
        status: document.querySelector("[data-gx-ctl-status]")?.textContent,
      }), g.action);
      leaks.push(`${key}: "${o.status}"${o.screen ? "" : " SCREEN CLOSED"}${o.help ? " HELP OPENED" : ""}${o.paused ? "" : " GAME RESUMED"}${o.focus ? "" : " FOCUS MOVED"}`);
      if (!o.screen || o.help || !o.paused || !o.focus) leaks.push("LEAK");
      if (await d.P(() => !!document.querySelector('[data-gx-ctl-reset]:not([aria-disabled="true"])'))) await page.click("[data-gx-ctl-reset]");
      if (!o.screen) break;
    }
    step(G, "2c the key that ends a capture does nothing else", !leaks.includes("LEAK"), leaks.filter((l) => l !== "LEAK").join("; "));

    // 2d. Keyboard alone: Escape back to the pause menu, arrows to Controls, Enter, arrows to the
    // row's Change, Enter, the new key.
    await page.keyboard.press("Escape");
    await page.waitForSelector("[data-gx-ctl]", { state: "detached", timeout: 10000 });
    const pauseShown = !!(await page.$(".gx-pause"));
    const path = [];
    const reached1 = await focusTo(page, "[data-gx-controls-open]", path);
    if (reached1) await page.keyboard.press("Enter");
    const opened = reached1 && !!(await page.waitForSelector("[data-gx-ctl]", { timeout: 10000 }).catch(() => null));
    const reached2 = opened && (await focusTo(page, `[data-gx-ctl-change="${g.action}"]`, path));
    let st2d = null;
    if (reached2) {
      await page.keyboard.press("Enter");
      const w = await page.waitForSelector("[data-gx-ctl-waiting]", { timeout: 10000 }).catch(() => null);
      if (w) {
        await page.keyboard.press(g.newKey);
        await page.waitForSelector("[data-gx-ctl-waiting]", { state: "detached", timeout: 10000 });
        st2d = await d.status();
      }
    }
    const caps2d = opened ? await d.rowCaps(g.action) : [];
    if (process.env.CC_DEBUG) await import("node:fs").then((fs) => fs.writeFileSync(join(out, `${G}_2d_path.txt`), path.join("\n")));
    step(G, "2d keyboard alone: pause, Controls, Change, new key", pauseShown && reached1 && opened && reached2 && st2d?.kind === "ok" && caps2d.includes(g.newCap),
      `Escape went back to the pause menu: ${pauseShown}; arrow presses ${path.length}${path.length > 100 ? ` (${path.slice(0, 30).join(", ")}...)` : ""}; reached Controls ${reached1}, opened ${opened}, reached Change ${reached2}; status "${st2d?.text}", row ${JSON.stringify(caps2d)}`);

    // 3. Back and resume: the new key works, the old one does not. The pause menu's list shows the new key at once.
    await page.click("[data-gx-ctl-back]");
    await page.waitForSelector(".gx-pause", { timeout: 10000 });
    const atOnce = (await d.listCaps(g.name)).flat();
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-pause", { state: "detached", timeout: 10000 });
    await d.waitTicks(5);
    const rNew = await d.tryKey(g.newKey);
    const rOld = await d.tryKey(g.oldKey);
    step(G, `3 new ${g.newCap} does ${g.action}, old ${g.oldCap} does not`, rNew.did && !rOld.did, `${g.newCap}: ${rNew.seen}; ${g.oldCap}: ${rOld.seen}`);

    // 4. Hints show the new key: the controls list in the pause menu and in "What now?", and any token hint on screen.
    const hints = (await d.tokenHints()).filter((h) => g.hintWords.test(h));
    await d.openPause();
    const pauseCaps = await d.listCaps(g.name);
    await shot(page, `${G}_4_pause_list`);
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-pause", { state: "detached", timeout: 10000 });
    await page.keyboard.press("KeyH");
    await page.waitForSelector(".gx-help", { timeout: 30000 });
    const helpCaps = await d.listCaps(g.name);
    await shot(page, `${G}_4_whatnow`);
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-help", { state: "detached", timeout: 10000 });
    const flat = (l) => l.flat();
    const listsOk = [pauseCaps, helpCaps].every((l) => l.length > 0 && flat(l).includes(g.newCap) && !flat(l).includes(g.oldCap));
    const hintsOk = hints.every((h) => h.includes(g.newCap) && !new RegExp(`\\b${g.oldCap}\\b`).test(h));
    step(G, `4 hints show ${g.newCap}`, listsOk && hintsOk && atOnce.includes(g.newCap) && !atOnce.includes(g.oldCap),
      `pause list right after Back ${JSON.stringify(atOnce)}, after resuming ${g.name} ${JSON.stringify(pauseCaps)}, What now? ${JSON.stringify(helpCaps)}, token hints on screen ${hints.length ? JSON.stringify(hints) : "none naming it"}`);

    if (g.hint2) {
      const h = g.hint2;
      const before4 = (await d.tokenCaps()).filter((x) => x.caps.includes(h.oldCap));
      await d.openControls();
      const st4 = await d.capture(h.action, h.key);
      await d.resume();
      await d.waitTicks(10);
      const after4 = await d.tokenCaps();
      const withNew = after4.filter((x) => x.caps.includes(h.cap));
      const withOld = after4.filter((x) => x.caps.includes(h.oldCap));
      await shot(page, `${G}_4b_token_hint`);
      step(G, `4b a token hint shows ${h.action} on ${h.cap}`, st4?.kind === "ok" && before4.length > 0 && withNew.length > 0 && withOld.length === 0,
        `before: ${JSON.stringify(before4)}; status "${st4?.text}"; after: ${JSON.stringify(withNew)}; still showing ${h.oldCap}: ${withOld.length}`);
      await d.openControls();
      await d.capture(h.action, "KeyE");
      await d.resume();
    }

    // 5. Reload: the choice survived.
    await page.reload();
    await d.start();
    const stored = await d.P(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")).map((k) => [k, localStorage.getItem(k)]));
    const summary = await d.P(() => document.querySelector("[data-gen-player]").__genPlayer.controlsSummary());
    const rAfter = await d.tryKey(g.newKey);
    await d.openControls();
    const capsAfter = await d.rowCaps(g.action);
    step(G, "5 survives a reload", rAfter.did && capsAfter.includes(g.newCap) && stored.length === 1 && summary?.player.keyboard.includes(g.action),
      `${g.newCap}: ${rAfter.seen}; row ${JSON.stringify(capsAfter)}; storage ${JSON.stringify(stored)}; summary.player ${JSON.stringify(summary?.player)}`);

    // 6. A conflict swaps; the last key of a needed action stays.
    const st6 = await d.capture(g.action, g.conflictKey);
    const r6 = await d.resolved();
    const cl = clashes(kind, r6);
    const otherGot = r6.keyboard[g.conflictWith];
    step(G, `6a ${g.conflictCap} taken from ${g.conflictWith} swaps`,
      st6?.kind === "ok" && /moved to|has no/.test(st6.text) && r6.keyboard[g.action].includes(g.conflictKey) && !otherGot.includes(g.conflictKey) && cl.length === 0,
      `status ${st6?.kind} "${st6?.text}"; ${g.action} ${JSON.stringify(r6.keyboard[g.action])}, ${g.conflictWith} ${JSON.stringify(otherGot)}; shared keys ${cl.length ? JSON.stringify(cl) : "none"}`);
    const last = r6.keyboard[g.action];
    const rm = `[data-gx-ctl-remove="${g.action}:${last[0]}"]`;
    if (last.length === 1 && (await page.$(rm))) {
      await page.click(rm);
      const st6b = await d.status();
      const r6b = await d.resolved();
      step(G, `6b removing the last key of ${g.action} is refused`, st6b?.kind === "bad" && /needs a key/.test(st6b.text) && JSON.stringify(r6b) === JSON.stringify(r6),
        `status ${st6b?.kind} "${st6b?.text}"; ${g.action} still ${JSON.stringify(r6b.keyboard[g.action])}`);
    } else step(G, `6b removing the last key of ${g.action} is refused`, false, `${g.action} has ${JSON.stringify(last)}, no remove button ${rm}`);
    await shot(page, `${G}_6_conflict`);

    // 7. Reset to this game's controls.
    await page.click("[data-gx-ctl-reset]");
    const st7 = await d.status();
    const caps7 = await d.rowCaps(g.action);
    await d.resume();
    const r7 = await d.tryKey(g.oldKey);
    const stored7 = await d.P(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")).length);
    step(G, `7 reset brings back ${g.oldCap}`, /Back to this game/.test(st7?.text ?? "") && caps7.includes(g.oldCap) && r7.did && stored7 === 0,
      `status "${st7?.text}", row ${JSON.stringify(caps7)}, ${g.oldCap}: ${r7.seen}, stored entries ${stored7}`);
  } catch (e) {
    step(G, "run", false, `stopped: ${e.message.split("\n")[0]}`);
    await shot(page, `${G}_error`).catch(() => {});
  } finally {
    await ctx.close();
  }
}

/** 8. A game that ships its own controls (side view). */
async function shippedSteps(g) {
  const G = g.game;
  const { ctx, page } = await newPage();
  const d = driver(page, g);
  try {
    await page.goto(url(g, `&controls=${encodeURIComponent(JSON.stringify(g.shipped))}`));
    await d.start();
    const empty = await d.P(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")).length === 0);
    const rX = await d.tryKey(g.shippedKey);
    const rOld = await d.tryKey(g.oldKey);
    await d.openPause();
    const caps = (await d.listCaps(g.name)).flat();
    await shot(page, `${G}_8_shipped_pause`);
    await page.keyboard.press("Escape");
    await page.waitForSelector(".gx-pause", { state: "detached", timeout: 10000 });
    step(G, `8a game ships ${g.action} on ${g.shippedCap}`, empty && rX.did && !rOld.did && caps.includes(g.shippedCap) && !caps.includes(g.oldCap),
      `empty storage ${empty}; ${g.shippedCap}: ${rX.seen}; ${g.oldCap}: ${rOld.seen}; pause list ${JSON.stringify(caps)}`);
    await d.openControls();
    const st = await d.capture(g.action, g.newKey);
    await d.resume();
    const rNew = await d.tryKey(g.newKey);
    const rX2 = await d.tryKey(g.shippedKey);
    step(G, `8b a player's ${g.newCap} wins over the game's ${g.shippedCap}`, st?.kind === "ok" && rNew.did && !rX2.did, `status "${st?.text}"; ${g.newCap}: ${rNew.seen}; ${g.shippedCap}: ${rX2.seen}`);
    await d.openControls();
    await page.click("[data-gx-ctl-reset]");
    const caps2 = await d.rowCaps(g.action);
    await d.resume();
    const rX3 = await d.tryKey(g.shippedKey);
    const rOld3 = await d.tryKey(g.oldKey);
    step(G, `8c reset goes back to the game's ${g.shippedCap}, not ${g.oldCap}`, caps2.includes(g.shippedCap) && !caps2.includes(g.oldCap) && rX3.did && !rOld3.did,
      `row ${JSON.stringify(caps2)}; ${g.shippedCap}: ${rX3.seen}; ${g.oldCap}: ${rOld3.seen}`);
  } catch (e) {
    step(G, "8 run", false, `stopped: ${e.message.split("\n")[0]}`);
    await shot(page, `${G}_8_error`).catch(() => {});
  } finally {
    await ctx.close();
  }
}

/** 9. Touch layout options on a phone in portrait. */
async function touchSteps(g) {
  const G = g.game;
  // A phone held upright: the worst case for room. The open world plays upright on the smallest
  // phone (320 px); the side-view game is a landscape game played upright with "Play anyway", whose
  // top-right buttons need more than 320 px, so it uses a common 390 px phone.
  const [W, H] = arg("phone", g.phone ?? "320x568").split("x").map(Number);
  const { ctx, page } = await newPage({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
  const d = driver(page, g);
  try {
    await page.goto(url(g));
    await page.waitForSelector(".gx-prompt", { timeout: 300000 });
    // A landscape game on a phone held upright asks to turn it; "Play anyway" is the worst case for room.
    const anyway = page.getByRole("button", { name: "Play anyway" });
    if (await anyway.count()) await anyway.tap();
    await page.touchscreen.tap(W / 2, H / 2);
    for (let i = 0; i < 40; i++) {
      const s = await d.S();
      if (s.mode === "playing" && !s.dlg && !s.overlay) break;
      await page.touchscreen.tap(W / 2, H * 0.4);
      await page.waitForTimeout(700);
    }
    await page.waitForSelector(".gx-tzone", { timeout: 60000 });
    if (g.touchInject) {
      await d.P((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), g.touchInject);
      await d.waitTicks(10);
    }
    // The touch layer's geometry: the move stick's zone and resting spot, and every button.
    const measure = () => d.P(() => {
      const box = (e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width };
      };
      const move = [...document.querySelectorAll(".gx-tzone")].find((z) => !z.querySelector(".gx-stick.is-aim"));
      return {
        zone: move?.className ?? "", zr: move ? box(move) : null, stick: move ? box(move.querySelector(".gx-stick")) : null,
        btns: [...document.querySelectorAll(".gx-tbtn")].map((b) => ({ label: b.getAttribute("aria-label"), ...box(b) })), W: innerWidth, H: innerHeight,
      };
    });
    const judge = (geo) => {
      const hit = (a, z) => a.l < z.r && a.r > z.l && a.t < z.b && a.b > z.t;
      const c = (a) => [(a.l + a.r) / 2, (a.t + a.b) / 2];
      const off = geo.btns.filter((b) => b.l < -0.5 || b.t < -0.5 || b.r > geo.W + 0.5 || b.b > geo.H + 0.5).map((b) => b.label);
      const inZone = geo.btns.filter((b) => geo.zr && hit(b, geo.zr)).map((b) => b.label);
      // A button over the stick's resting spot (where the ghost stick invites the thumb).
      const onStick = geo.btns.filter((b) => geo.stick && Math.hypot(c(b)[0] - c(geo.stick)[0], c(b)[1] - c(geo.stick)[1]) < (b.w + geo.stick.w) / 2 - 0.5).map((b) => b.label);
      const overlap = [];
      for (let i = 0; i < geo.btns.length; i++) for (let j = i + 1; j < geo.btns.length; j++) {
        const x = geo.btns[i], y = geo.btns[j];
        if (Math.hypot(c(x)[0] - c(y)[0], c(x)[1] - c(y)[1]) < (x.w + y.w) / 2 - 0.5) overlap.push(`${x.label}/${y.label}`);
      }
      return { off, inZone, onStick, overlap };
    };
    const geo0 = await measure();
    const j0 = judge(geo0);
    await shot(page, `${G}_9_touch_default`);
    await page.tap(".gx-pausebtn:not(.gx-helpbtn)");
    await page.waitForSelector(".gx-pause", { timeout: 30000 });
    await page.tap("[data-gx-controls-open]");
    await page.waitForSelector("[data-gx-ctl]", { timeout: 30000 });
    const tab = await d.P(() => document.querySelector("[data-gx-ctl]").getAttribute("data-gx-ctl"));
    if (tab !== "touch") await page.tap('[data-gx-ctl-tab="touch"]');
    await page.tap('[data-gx-ctl-stick="right"]');
    await page.tap('[data-gx-ctl-size="large"]');
    const st = await d.status();
    await shot(page, `${G}_9_touch_options`);
    await page.tap("[data-gx-ctl-back]");
    await page.waitForSelector(".gx-pause", { timeout: 10000 });
    await page.tap(".gx-pause [data-gx-autofocus], .gx-pause .gx-menu .gx-btn");
    await page.waitForSelector(".gx-pause", { state: "detached", timeout: 10000 });
    await page.waitForSelector(".gx-tzone.is-right", { timeout: 10000 }).catch(() => {});
    const geo = await measure();
    const j = judge(geo);
    const f = await shot(page, `${G}_9_touch_right_large`);
    const list = (l) => (l.length ? l.join(", ") : "none");
    step(G, `9 touch (${W}x${H}): stick right, large buttons on screen, apart, off the stick's resting spot (as in the default layout)`,
      /is-left/.test(geo0.zone) && /is-right/.test(geo.zone) && st?.kind === "ok" && geo.btns.length > 0 && !j.off.length && !j.overlap.length && j.onStick.every((l) => j0.onStick.includes(l)),
      `zone ${geo0.zone} -> ${geo.zone}; status "${st?.text}"; ${geo.btns.length} buttons ${JSON.stringify(geo.btns.map((b) => [b.label, Math.round(b.l), Math.round(b.t), Math.round(b.w)]))}; `
      + `off screen ${list(j.off)}; overlapping ${list(j.overlap)}; on the stick's resting spot ${list(j.onStick)} (default layout: ${list(j0.onStick)}); `
      + `reaching into the stick's half: ${list(j.inZone)} (default layout: ${list(j0.inZone)}, off screen ${list(j0.off)}); ${f}`);
  } catch (e) {
    step(G, "9 run", false, `stopped: ${e.message.split("\n")[0]}`);
    await shot(page, `${G}_9_error`).catch(() => {});
  } finally {
    await ctx.close();
  }
}

/** 10. A controller button rebound by capture, with `navigator.getGamepads` stubbed. */
async function padSteps(g) {
  const G = g.game;
  const p = g.pad;
  const { ctx, page } = await newPage();
  await page.addInitScript(() => {
    const blank = () => ({ pressed: false, touched: false, value: 0 });
    window.__pad = { id: "stub pad (STANDARD GAMEPAD)", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, blank) };
    Object.defineProperty(Navigator.prototype, "getGamepads", { configurable: true, value: () => [window.__pad, null, null, null] });
  });
  const d = driver(page, g);
  try {
    await page.goto(url(g));
    await d.start();
    const rA = await d.tryKey(null, { pad: p.oldButton });
    await d.openControls();
    await page.click('[data-gx-ctl-tab="gamepad"]');
    await page.click(`[data-gx-ctl-change="${p.action}"]`);
    await page.waitForSelector("[data-gx-ctl-waiting]", { timeout: 10000 });
    await d.padPress(p.newButton, 0, true);
    await page.waitForSelector("[data-gx-ctl-waiting]", { state: "detached", timeout: 10000 });
    const st = await d.status();
    const caps = await d.rowCaps(p.action);
    const stillOpen = !!(await page.$("[data-gx-ctl]"));
    await shot(page, `${G}_10_pad_rebound`);
    await d.resume();
    const rNew = await d.tryKey(null, { pad: p.newButton });
    const rOld = await d.tryKey(null, { pad: p.oldButton });
    step(G, `10 controller: ${p.action} rebound to ${p.newName} by capture`, rA.did && st?.kind === "ok" && caps.includes(p.newName) && stillOpen && rNew.did && !rOld.did,
      `default A: ${rA.seen}; status "${st?.text}", row ${JSON.stringify(caps)}; ${p.newName}: ${rNew.seen}; A: ${rOld.seen}`);
  } catch (e) {
    step(G, "10 run", false, `stopped: ${e.message.split("\n")[0]}`);
    await shot(page, `${G}_10_error`).catch(() => {});
  } finally {
    await ctx.close();
  }
}

/**
 * 11. Open world: the Driving rows of their own (design review 15). In Pause, Controls, Get out,
 * Handbrake and Horn are editable and show today's keys, Accelerate and Brake follow Move; Get
 * out is rebound to O (stored, shown, Talk and use keeps E); then in a vehicle (the player is put
 * beside a stopped vehicle with the sim's `inject`, as open-beats.mjs does) E does not get out
 * and O does.
 */
async function vehicleSteps(g) {
  const G = g.game;
  const v = g.vehicle;
  const { ctx, page } = await newPage();
  const d = driver(page, g);
  try {
    await page.goto(url(g));
    await d.start();
    await d.openControls();
    if ((await d.P(() => document.querySelector("[data-gx-ctl]").getAttribute("data-gx-ctl"))) !== "keyboard") await page.click('[data-gx-ctl-tab="keyboard"]');
    const rowInfo = (a) => d.P((id) => {
      const r = document.querySelector(`[data-gx-ctl-group="driving"] [data-gx-ctl-row="${id}"]`);
      return r ? { editable: r.getAttribute("data-gx-ctl-editable"), change: !!r.querySelector("[data-gx-ctl-change]") } : null;
    }, a);
    const rows = {};
    let rowsOk = true;
    for (const [id, want] of Object.entries(v.rows)) {
      const info = await rowInfo(id);
      const caps = await d.rowCaps(id);
      rows[id] = { ...info, caps };
      if (!info || info.editable !== "1" || !info.change || want.join() !== caps.join()) rowsOk = false;
    }
    for (const id of ["accelerate", "brake"]) {
      const info = await rowInfo(id);
      rows[id] = info;
      if (!info || info.editable !== "0" || info.change) rowsOk = false;
    }
    const spec = await d.P(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      return { blocks: (c.spec?.blocks ?? c.sim?.spec?.blocks ?? []).length };
    });
    const building = await d.P(() => [...document.querySelectorAll('[data-gx-ctl-group="building"] [data-gx-ctl-row]')].map((r) => [r.getAttribute("data-gx-ctl-row"), r.getAttribute("data-gx-ctl-editable")]));
    await page.locator('[data-gx-ctl-group="driving"]').scrollIntoViewIfNeeded().catch(() => {});
    await shot(page, `${G}_11_driving_rows`);
    step(G, "11a Pause, Controls: Get out, Handbrake and Horn are editable rows on their keys; Accelerate and Brake follow Move",
      rowsOk, `${JSON.stringify(rows)}; Building rows ${JSON.stringify(building)} (the game has ${spec.blocks} block kinds${spec.blocks ? "" : ", so the group is hidden"})`);

    const st = await d.capture(v.action, v.key);
    const exitCaps = await d.rowCaps(v.action);
    const talkCaps = await d.rowCaps("interact");
    const r = await d.resolved();
    const stored = await d.P(() => Object.entries(localStorage).filter(([k]) => k.startsWith("gx.controls:")).map(([, x]) => x));
    await shot(page, `${G}_11_exit_rebound`);
    step(G, `11b Get out rebound to ${v.cap}: stored and shown, Talk and use keeps ${v.oldCap}, no clash`,
      st?.kind === "ok" && exitCaps.join() === v.cap && talkCaps.includes(v.oldCap) && r.keyboard.exit?.join() === v.key && stored.some((x) => x.includes(`"exit":["${v.key}"]`)) && clashes("open", r).length === 0,
      `status "${st?.text}"; Get out ${JSON.stringify(exitCaps)}, Talk and use ${JSON.stringify(talkCaps)}; stored ${JSON.stringify(stored)}; shared keys ${JSON.stringify(clashes("open", r))}`);

    // 11d. Undo in the status line puts the change back, and goes away on the next change.
    const undoShown = !!(await page.$("[data-gx-ctl-undo]"));
    if (undoShown) await page.click("[data-gx-ctl-undo]");
    const stU = await d.status();
    const capsU = await d.rowCaps(v.action);
    const storedU = await d.P(() => Object.keys(localStorage).filter((k) => k.startsWith("gx.controls:")).length);
    const goneAfterUndo = !(await page.$("[data-gx-ctl-undo]"));
    const stAgain = await d.capture(v.action, v.key);
    const undoAgain = !!(await page.$("[data-gx-ctl-undo]"));
    await page.click('[data-gx-ctl-tab="touch"]');
    await page.click('[data-gx-ctl-size="large"]');
    const goneAfterNext = !(await page.$("[data-gx-ctl-undo]"));
    await page.click('[data-gx-ctl-size="medium"]');
    await page.click('[data-gx-ctl-tab="keyboard"]');
    step(G, "11d Undo after a rebind restores the controls, and goes away on the next change",
      undoShown && /Undone/.test(stU?.text ?? "") && capsU.join() === v.oldCap && storedU === 0 && goneAfterUndo && stAgain?.kind === "ok" && undoAgain && goneAfterNext,
      `Undo offered ${undoShown}; status "${stU?.text}"; Get out ${JSON.stringify(capsU)}; stored entries ${storedU}; Undo gone after undoing ${goneAfterUndo}; `
      + `rebound again ("${stAgain?.text}"), Undo offered ${undoAgain}, gone after a touch-size change ${goneAfterNext}`);
    await d.resume();

    // In a vehicle: put the player beside a stopped one and get in with Talk and use (E).
    const driving = () => d.P(() => !!document.querySelector("[data-gen-player]").__genPlayer.state.open?.vehicle);
    let got = false;
    const tried = [];
    for (let i = 0; i < 6 && !got; i++) {
      const car = await d.P((n) => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const s = c.state;
        const pe = s.entities.find((e) => e.id === s.player.entity);
        const cars = s.entities.filter((e) => e.kind === "vehicle" && Math.hypot(e.vx ?? 0, e.vy ?? 0) < 0.3)
          .sort((a, b) => Math.hypot(a.x - pe.x, a.y - pe.y) - Math.hypot(b.x - pe.x, b.y - pe.y));
        const e = cars[n % Math.max(1, cars.length)];
        if (!e) return null;
        c.sim.inject({ pos: { x: e.x + 1.4, y: e.y } });
        return { id: e.id, ref: e.ref, x: e.x, y: e.y };
      }, i);
      if (!car) break;
      await d.waitTicks(6);
      await page.keyboard.down(v.oldKey);
      await d.waitTicks(4);
      await page.keyboard.up(v.oldKey);
      got = await page.waitForFunction(() => !!document.querySelector("[data-gen-player]").__genPlayer.state.open?.vehicle, null, { timeout: 30000, polling: 100 }).then(() => true, () => false);
      tried.push(`${car.ref}#${car.id}${got ? " got in" : ""}`);
    }
    if (!got) {
      step(G, "11c in a vehicle: E does not get out, O does", null, `could not get into a vehicle (${tried.join(", ") || "no stopped vehicle in the state"}); the core tests cover it (situations.test.ts)`);
    } else {
      await d.waitTicks(20);
      await page.keyboard.down(v.oldKey);
      await d.waitTicks(6);
      await page.keyboard.up(v.oldKey);
      await d.waitTicks(20);
      const afterOld = await driving();
      await page.keyboard.down(v.key);
      await d.waitTicks(6);
      await page.keyboard.up(v.key);
      const out = await page.waitForFunction(() => !document.querySelector("[data-gen-player]").__genPlayer.state.open?.vehicle, null, { timeout: 30000, polling: 100 }).then(() => true, () => false);
      await shot(page, `${G}_11_got_out`);
      step(G, `11c in a vehicle: ${v.oldCap} does not get out, ${v.cap} does`, afterOld && out, `${tried.join(", ")}; after ${v.oldCap} still driving ${afterOld}; after ${v.cap} out ${out}`);
    }
    await d.openControls();
    await page.click("[data-gx-ctl-reset]");
    await d.resume();
  } catch (e) {
    step(G, "11 run", false, `stopped: ${e.message.split("\n")[0]}`);
    await shot(page, `${G}_11_error`).catch(() => {});
  } finally {
    await ctx.close();
  }
}

try {
  for (const g of games) {
    const t0 = Date.now();
    if (only.includes("main")) await mainSteps(g);
    if (g.shipped && only.includes("shipped")) await shippedSteps(g);
    if (only.includes("touch")) await touchSteps(g);
    if (g.pad && only.includes("pad")) await padSteps(g);
    if (g.vehicle && only.includes("vehicle")) await vehicleSteps(g);
    console.log(`${g.game}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => r.ok === false);
console.log(`${results.length - failed.length}/${results.length} steps passed in ${((Date.now() - t00) / 1000).toFixed(0)} s; screenshots in ${out}`);
process.exit(failed.length ? 1 : 0);

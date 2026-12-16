// Save a small controls change as a finished game's own defaults, the way its creator would
// (docs/feedback/streams/d-controls.md: POST /api/games/:id/controls { controls } with the token in the x-edit-token header (the route takes it from the header only)), and
// check that a new version came out with that change in its bundle's spec.controls.
//
//   NODE_USE_ENV_PROXY=1 scripts/heavy.sh --browser node scripts/study/controls-save.mjs <run-dir>
//        [--via web|api] [--action interact] [--key KeyN] [--site URL] [--api URL]
//
// <run-dir> is a study run folder: state.json (gameId, site), secret.json (the edit token and,
// from make-web, the creator's localStorage entries). The change is one keyboard action on one
// key (config `controlsSave: { action, key }`, else --action/--key, default interact on KeyN; pick
// a key the game leaves free, docs/study/README.md has the table).
//
//   --via web  (default) the play page as the creator: start the game, pause, Controls, "Change"
//              on the action, press the key, "Save as this game's controls", and read the line the
//              game shows after saving.
//   --via api  POST the game's current controls with that one action changed.
//
// Records into <run-dir>/controls-save.json: the version and spec.controls before and after (read
// from the API's own address and the CDN bundle), what was sent, the response status and body
// verbatim (via api) or the game's line (via web), and whether the new bundle has the change.
// The POST is never retried: it writes a new version. A run that already sent it (sentAt) does not
// send again; it only reads the result again. --again sends a new one on purpose.
// Exit codes: 0 the change is in a new version, 1 it is not (see the file), 2 usage, 6 the site's
// security checkpoint answered a page load.
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { apiBase, checkpoint, pace, sleep } from "./site.mjs";

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const valued = new Set(["via", "action", "key", "site", "api"]);
const dir = args.find((a, i) => !a.startsWith("--") && !(i > 0 && valued.has(args[i - 1].replace(/^--/, ""))));
if (!dir || !existsSync(join(dir, "state.json"))) {
  console.error("usage: controls-save.mjs <run-dir> [--via web|api] [--action ID] [--key CODE] [--site URL] [--api URL] [--again]");
  process.exit(2);
}
const readJson = async (f, def) => (existsSync(f) ? JSON.parse(await readFile(f, "utf8")) : def);
const state = await readJson(join(dir, "state.json"));
const secret = await readJson(join(dir, "secret.json"), {});
const cfg = await readJson(join(dir, "config.json"), {});
const site = opt("site", state.site ?? process.env.STUDY_SITE ?? "https://gen-engine-ten.vercel.app").replace(/\/$/, "");
const api0 = apiBase(site, opt("api"));
const via = opt("via", "web");
const action = opt("action", cfg.controlsSave?.action ?? "interact");
const key = opt("key", cfg.controlsSave?.key ?? "KeyN");
const gameId = state.gameId;
const token = secret.editToken;
const slug = state.slug ?? "game";
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${slug}: ${m}`);
if (!gameId || !token) { log("no game id in state.json or no edit token in secret.json"); process.exit(2); }
const recFile = join(dir, "controls-save.json");
const rec = await readJson(recFile, null);
const save = (r) => writeFile(recFile, JSON.stringify(r, null, 2));

async function getGame() {
  const res = await fetch(`${api0}/api/games/${gameId}`, { headers: { "x-edit-token": token } });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 500) }; }
  return { status: res.status, game: data.game, data };
}
async function bundleControls(game) {
  if (!game?.specUrl) return { error: "no specUrl" };
  const res = await fetch(new URL(game.specUrl, site).href);
  if (!res.ok) return { error: `CDN HTTP ${res.status}` };
  const b = await res.json();
  return { controls: b.spec?.controls ?? null, kind: b.spec?.open ? "open" : b.spec?.meta?.view };
}
const has = (controls) => JSON.stringify(controls?.keyboard?.[action] ?? null) === JSON.stringify([key]) || (controls?.keyboard?.[action] ?? [])[0] === key;

// Result of a save, read back: the version moved and the bundle holds the change.
async function readAfter(r) {
  const g = await getGame();
  r.after = { status: g.status, version: g.game?.version ?? null, published: g.game?.published ?? null };
  const b = await bundleControls(g.game);
  r.after.controls = b.controls ?? null;
  if (b.error) r.after.bundleError = b.error;
  r.newVersion = r.after.version !== null && r.before.version !== null && r.after.version > r.before.version;
  r.changeInBundle = has(b.controls);
  r.ok = r.newVersion && r.changeInBundle;
  r.checkedAt = Date.now();
}

if (rec?.sentAt && !args.includes("--again")) {
  log(`already sent at ${new Date(rec.sentAt).toISOString()}; reading the result again, not sending`);
  await readAfter(rec);
  await save(rec);
  log(`version ${rec.before.version} -> ${rec.after.version}; change in the bundle: ${rec.changeInBundle}`);
  process.exit(rec.ok ? 0 : 1);
}

const g0 = await getGame();
if (!g0.game) { log(`could not read the game: HTTP ${g0.status} ${JSON.stringify(g0.data).slice(0, 300)}`); process.exit(1); }
const b0 = await bundleControls(g0.game);
const r = {
  gameId, via, action, key,
  before: { version: g0.game.version, published: g0.game.published ?? null, controls: b0.controls ?? null, kind: b0.kind },
};
// --again keeps the earlier attempts in the record.
if (rec?.sentAt) r.earlier = [...(rec.earlier ?? []), { ...rec, earlier: undefined }];
log(`before: version ${r.before.version}, ${r.before.kind} game, controls ${JSON.stringify(r.before.controls)}`);

if (via === "api") {
  // The game's current controls with the one action changed: a creator's small edit.
  const controls = { ...(r.before.controls ?? {}), keyboard: { ...(r.before.controls?.keyboard ?? {}), [action]: [key] } };
  r.sent = controls;
  r.sentAt = Date.now();
  await save(r);
  let res;
  try {
    res = await fetch(`${api0}/api/games/${gameId}/controls`, { method: "POST", headers: { "content-type": "application/json", "x-edit-token": token }, body: JSON.stringify({ controls }) });
  } catch (err) {
    r.response = { error: String(err) };
    await save(r);
    log(`the POST did not get an answer (${err}); not retried. Rerun to read the result.`);
    process.exit(1);
  }
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 2000) }; }
  if (body.game) body = { game: { id: body.game.id, version: body.game.version, published: body.game.published } };
  r.response = { status: res.status, body };
  log(`POST /controls -> HTTP ${res.status} ${JSON.stringify(body).slice(0, 400)}`);
} else {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const remote = site.startsWith("https://");
  const proxy = remote ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined;
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    ...(proxy ? { proxy: { server: proxy } } : {}),
  });
  const probe = await browser.newContext();
  const ua = await probe.newPage().then((p) => p.evaluate(() => navigator.userAgent));
  await probe.close();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: `${ua} gen-study-harness` });
  await ctx.addInitScript((entries) => {
    try {
      for (const [k, v] of Object.entries(entries)) {
        let cur = {};
        try { cur = JSON.parse(localStorage.getItem(k) || "{}"); } catch { /* replace */ }
        localStorage.setItem(k, JSON.stringify({ ...cur, ...v }));
      }
    } catch { /* storage blocked */ }
  }, secret.localStorage ?? { "gen.games.v1": { [gameId]: token } });
  const page = await ctx.newPage();
  // The save request the game makes, verbatim.
  page.on("response", async (res) => {
    if (res.request().method() !== "POST" || !/\/api\/games\/[^/]+\/controls$/.test(res.url())) return;
    const text = await res.text().catch(() => "");
    let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 2000) }; }
    if (body.game) body = { game: { id: body.game.id, version: body.game.version, published: body.game.published } };
    r.response = { status: res.status(), body };
    try { r.sent = JSON.parse(res.request().postData() ?? "{}").controls; } catch { /* not JSON */ }
  });
  await mkdir(join(dir, "web"), { recursive: true });
  const shot = (n) => page.screenshot({ path: join(dir, "web", `controls-save-${n}.png`) }).catch(() => {});
  let code = 0;
  try {
    await checkpoint(page, await page.goto(`${site}/g/${gameId}`, { waitUntil: "domcontentloaded", timeout: 60_000 }));
    await page.locator(".gx-title").first().waitFor({ timeout: 180_000 });
    await pace();
    // Start: the title's own button, then through any story cards, as a person reads them.
    await page.locator(".gx-title [data-gx-autofocus]").first().click();
    for (let i = 0; i < 12 && (await page.locator(".gx-intro, .gx-title").count()); i++) {
      await sleep(1200);
      await page.keyboard.press("Enter");
    }
    await sleep(2000);
    await page.keyboard.press("Escape");
    // The pause menu's entry (the play bar has a "Controls" button of its own that only explains).
    const ctlBtn = page.locator("button", { hasText: "change keys and buttons" });
    await ctlBtn.first().waitFor({ timeout: 20_000 });
    await shot("1-pause");
    await ctlBtn.first().click();
    await page.locator("[data-gx-ctl]").waitFor({ timeout: 10_000 });
    const change = page.locator(`[data-gx-ctl-change="${action}"]`);
    if (!(await change.count())) throw new Error(`the game's Controls screen has no "Change" for ${action}`);
    await change.click();
    await sleep(300);
    await page.keyboard.press(key);
    await sleep(400);
    r.gameStatus = (await page.locator("[data-gx-ctl-status]").innerText().catch(() => "")).trim();
    await shot("2-changed");
    const saveBtn = page.locator("[data-gx-ctl-save]");
    if (!(await saveBtn.count())) throw new Error("the game's Controls screen offers no \"Save as this game's controls\" (not the creator?)");
    r.sentAt = Date.now();
    await save(r);
    await saveBtn.click();
    await page.locator('[data-gx-ctl-saved="ok"], [data-gx-ctl-saved="bad"]').first().waitFor({ timeout: 60_000 });
    const line = page.locator("[data-gx-ctl-saved]");
    r.savedLine = { kind: await line.getAttribute("data-gx-ctl-saved"), text: (await line.innerText()).trim() };
    await shot("3-saved");
    log(`the game said: ${r.savedLine.text}${r.response ? ` (HTTP ${r.response.status})` : ""}`);
  } catch (err) {
    r.webError = String(err.message ?? err).slice(0, 500);
    log(`web: ${r.webError}`);
    await shot("error");
    code = err.exit ?? 0;
  }
  // Leave as a closing tab does, so telemetry batches are sent.
  await page.goto("about:blank").catch(() => {});
  await sleep(1000);
  await browser.close();
  if (code) { await save(r); process.exit(code); }
}
if (r.sentAt) await readAfter(r);
await save(r);
log(`version ${r.before.version} -> ${r.after?.version}; change in the bundle: ${r.changeInBundle ?? false}`);
process.exit(r.ok ? 0 : 1);

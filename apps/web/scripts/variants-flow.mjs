import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg("base", "http://localhost:3000").replace(/\/$/, "");
const out = resolve(arg("out", "/tmp/gen-variants"));
const data = arg("data");
const SET = "example-levels";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const repo = join(out, "repo");
mkdirSync(out, { recursive: true });

let failed = false;
const step = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failed = true;
};
const finish = async (browser) => {
  await browser?.close();
  process.exit(failed ? 1 : 0);
};

if (!data) {
  step("the flow knows the site's data folder", false, "pass --data <folder>: the folder the site keeps its games in");
  await finish();
}

function run(pkg, args, env = {}) {
  try {
    return { ok: true, text: execFileSync("pnpm", ["--filter", pkg, "variants", ...args], { cwd: root, encoding: "utf8", env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] }) };
  } catch (err) {
    return { ok: false, text: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}
const store = { STORAGE: "local", DATA_DIR: resolve(data), PUBLIC_BASE_URL: base };
const publish = (...flags) => run("@gen/server", ["publish", SET, "--root", repo, "--examples", ...flags], store);
const api = async (path) => (await fetch(`${base}${path}`)).json();
const liveSet = async () => (await api("/api/variants")).sets.find((s) => s.set === SET);
const count = (text, word) => text.split(word).length - 1;

rmSync(repo, { recursive: true, force: true });
mkdirSync(join(repo, "variants", SET), { recursive: true });
copyFileSync(join(root, "variants", SET, "set.json"), join(repo, "variants", SET, "set.json"));

const built = run("@gen/pipeline", ["build", SET, "--root", repo, "--unjudged"]);
step("the build proves every variant of the example set with the bots", built.ok && /3 of 3 proved and written/.test(built.text), built.text.trim().split("\n").slice(-1)[0]);
step("and writes one built file per variant", ["A", "B", "C"].every((k) => existsSync(join(repo, "variants", SET, "built", `${k}.json`))));
if (failed) await finish();

run("@gen/server", ["unpublish", SET, "--apply"], store);
const dry = publish();
step("a dry run says what it would publish", dry.ok && count(dry.text, "would publish: ") === 3, dry.text.trim().split("\n").slice(-1)[0]);
step("and publishes nothing", !(await liveSet()));

const applied = publish("--apply");
step("publishing makes three games", applied.ok && count(applied.text, "  published: ") === 3, applied.text.trim().split("\n").slice(-1)[0]);
const set = await liveSet();
step("the API lists the set with its question and the variants in key order", !!set && set.question.length > 0 && set.games.map((g) => g.variant.key).join("") === "ABC", set ? set.games.map((g) => g.title).join(" | ") : "no set");
if (failed) await finish();
const [a, b, c] = set.games;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded", timeout: 180_000 });
await page.waitForSelector('[data-testid="gallery-variants"]', { timeout: 60_000 }).catch(() => undefined);
step("each variant is titled with the set's tag, its key and its label", [a, b, c].every((g) => g.title.endsWith(` · ${set.tag} ${g.variant.key} · ${g.variant.label}`)), b.title);
const shelf = await page.locator("article h3 a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
step("the gallery keeps the variants off its shelves", ![a, b, c].some((g) => shelf.includes(`/g/${g.id}`)), `${shelf.length} games on the shelf`);
const row = page.locator(`[data-testid="gallery-set"][data-set="${SET}"]`);
const rowText = (await row.count()) === 1 ? (await row.innerText()).replace(/\s+/g, " ") : "";
const rowLink = (await row.count()) === 1 ? await row.locator("a").getAttribute("href") : null;
step("and lists the set once, with its name, its question and the number of versions", rowText.includes(set.name) && rowText.includes(set.question) && rowText.includes("3 versions"), rowText || `${await row.count()} rows`);
await page.screenshot({ path: join(out, "gallery.png"), fullPage: true });
if (rowLink) await row.locator("a").click();
await page.waitForURL(/\/variants#set-/, { timeout: 60_000 }).catch(() => undefined);
step("the set's row opens its block on the variants page", rowLink === `/variants#set-${SET}` && page.url().endsWith(`/variants#set-${SET}`), page.url());
await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded", timeout: 180_000 });
await page.waitForSelector('[data-testid="gallery-variants"]', { timeout: 60_000 }).catch(() => undefined);

await page.locator('[data-testid="gallery-variants"]').click();
await page.waitForURL(/\/variants$/, { timeout: 60_000 }).catch(() => undefined);
const block = page.locator(`[data-testid="variant-set"][data-set="${SET}"]`);
await block.waitFor({ timeout: 60_000 }).catch(() => undefined);
step("the gallery links to the variants page", new URL(page.url()).pathname === "/variants" && (await block.count()) === 1, page.url());
step("the set's block asks its question", ((await block.locator("h2").textContent().catch(() => "")) ?? "").trim() === set.question, set.question);
const keys = await block.locator('[data-testid="variant-card"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-key")));
const labels = (await block.locator('[data-testid="variant-play"]').allTextContents()).map((t) => t.replace(/^[A-Z][0-9]?: /, "").trim());
step("with one card per variant, in key order, each with its label", keys.join("") === "ABC" && labels.join("|") === set.games.map((g) => g.variant.label).join("|"), `${keys.join(",")} ${labels.join(" | ")}`);
await page.screenshot({ path: join(out, "variants.png"), fullPage: true });

const thumb = await fetch(b.thumbUrl);
const svg = await thumb.text();
step("a variant's picture shows its tag and key", thumb.ok && (thumb.headers.get("content-type") ?? "").includes("svg") && svg.includes(`>${b.variant.key}</text>`) && svg.includes(`>${set.tag}</text>`), thumb.headers.get("content-type") ?? "");

await block.locator('[data-testid="variant-card"][data-key="B"] [data-testid="variant-play"]').click();
await page.waitForURL(new RegExp(`/g/${b.id}$`), { timeout: 60_000 }).catch(() => undefined);
step("a card opens that variant's own game", new URL(page.url()).pathname === `/g/${b.id}`, page.url());
await page.waitForSelector('[data-testid="variant-tag"]', { timeout: 60_000 }).catch(() => undefined);
const barTitle = (await page.locator("header span").first().textContent().catch(() => "")) ?? "";
const mark = page.locator('[data-testid="variant-tag"]');
step("the play page names the variant and marks it", barTitle.trim() === b.title && (await mark.count()) === 1, barTitle);
step("the mark links back to the set's block", (await mark.count()) === 1 && (await mark.getAttribute("href")) === `/variants#set-${SET}`);
const nav = await page.locator('[data-testid="variant-nav"] [aria-current], [data-testid="variant-nav"] a[href^="/g/"]').evaluateAll((els) => els.map((e) => `${e.textContent.trim()}${e.getAttribute("aria-current") ? "*" : ""}`));
step("and offers the other variants of the set", nav.join(" ") === "A B* C", nav.join(" "));

const bundleOf = async (g) => (await fetch(g.specUrl)).json();
const bb = await bundleOf(b);
const slot = bb.assets?.slots?.player;
const art = slot ? bb.assets.assets?.[slot.asset] : undefined;
const picture = art ? await fetch(`${bb.assets.base.replace(/\/$/, "")}/${String(art.file).replace(/^\//, "")}`) : undefined;
step("the published game holds the variant's own spec", bb.spec?.meta?.difficulty === "standard" && (await bundleOf(c)).spec?.meta?.difficulty === "tough" && (await bundleOf(a)).spec?.meta?.difficulty === "relaxed", `B ${bb.spec?.meta?.difficulty}`);
step("its art comes from the library and loads", !!picture?.ok && (picture.headers.get("content-type") ?? "").startsWith("image/"), art ? `${bb.assets.base}/${art.file} ${picture?.status}` : "no player picture in the bundle");
step("the proof travels with it: the balance and the test player's line", Object.keys(bb.balance ?? {}).length > 0 && typeof bb.human?.line === "string" && bb.human.line.length > 20, bb.human?.line?.slice(0, 80) ?? "");

await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 180_000 }).catch(() => undefined);
await page.focus("[data-gen-player]").catch(() => undefined);
const stateOf = () => page.evaluate(() => {
  const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
  return s ? { mode: s.mode, tick: s.tick } : null;
});
for (let i = 0; i < 20 && (await stateOf())?.mode !== "playing"; i++) {
  const t = (await stateOf())?.tick ?? 0;
  await page.keyboard.press("Enter");
  await page.waitForFunction((t0) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) > t0 + 3, t, { timeout: 60_000 }).catch(() => undefined);
}
const playing = await stateOf();
step("the variant starts and plays", playing?.mode === "playing", JSON.stringify(playing));
await page.screenshot({ path: join(out, "play-b.png") });

await page.locator('[data-testid="variant-nav"] a', { hasText: /^C$/ }).click();
await page.waitForURL(new RegExp(`/g/${c.id}$`), { timeout: 60_000 }).catch(() => undefined);
step("the switcher on the play page goes to another variant", new URL(page.url()).pathname === `/g/${c.id}`, page.url());
step("no page error on the way", errors.length === 0, errors.slice(0, 2).join(" | "));

const again = publish("--apply");
const versions = (await liveSet())?.games.map((g) => g.version).join(",");
step("publishing again changes nothing", again.ok && count(again.text, "  unchanged: ") === 3 && versions === set.games.map((g) => g.version).join(","), `versions ${versions}`);
step("a variant leaves no reference card", [a, b, c].every((g) => !existsSync(join(resolve(data), "db", "refs", `${g.id}.json`))));

const down = run("@gen/server", ["unpublish", SET, "--apply"], store);
step("taking the set down says which games left the gallery", down.ok && count(down.text, "  taken down: ") === 3, down.text.trim().split("\n").slice(-2)[0]);
step("the API no longer lists the set", !(await liveSet()));
await page.goto(`${base}/variants`, { waitUntil: "domcontentloaded", timeout: 180_000 });
await page.waitForSelector("h1", { timeout: 60_000 }).catch(() => undefined);
step("and the variants page no longer shows it", (await page.locator(`[data-testid="variant-set"][data-set="${SET}"]`).count()) === 0);
await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded", timeout: 180_000 });
await page.waitForSelector("h1", { timeout: 60_000 }).catch(() => undefined);
step("nor does the gallery list the set", (await page.locator(`[data-testid="gallery-set"][data-set="${SET}"]`).count()) === 0);

await finish(browser);

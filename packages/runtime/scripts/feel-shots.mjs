import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const game = arg("game", "open_saltmarrow");
const out = arg("out", join(root, "dev/dist/feel"));
const port = Number(arg("port", "5197"));
const models = arg("models", "none,heavy,arcade,tactical,momentum,gunslinger,brawler,steady").split(",");
const camera = arg("camera", "first");
const items = arg("items", "pistol_item:1,shotgun_item:1,pistol_ammo:3,shells:3");
const gun = arg("gun", "pistol");
const yaw = arg("yaw", "0");
const at = arg("at", "");
const W = Number(arg("w", "640")), H = Number(arg("h", "360"));
const B = { attack: 2, secondary: 4, dash: 16, jump: 1, next: 256, sneak: 2048 };

if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) throw new Error(`no bundle for ${game}: run scripts/build-open3d.ts ${game} first`);
await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

const play = (frames, input = {}) => page.evaluate(([n, i]) => window.__play(n, i), [frames, { every: 2, ...input }]);
const shot = async () => (await page.screenshot({ timeout: 300000 })).toString("base64");

async function moment(model) {
  const feel = model === "none" ? "" : `&feel=${model}`;
  const where = at ? `&at=${at}` : "";
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&hour=12&t=0.2&pre=6&freeze=1&camera=${camera}&yaw=${yaw}&items=${items}${where}${feel}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  const bits = await page.evaluate(() => window.__buttons);
  Object.assign(B, bits);
  const shots = [];
  const row = { model };
  let s = await play(30);
  for (let i = 0; i < 8 && s.weapon !== gun; i++) {
    await play(2, { buttons: B.next });
    s = await play(70);
  }
  row.weapon = s.weapon;
  s = await play(20);
  row.fovStand = s.fov;
  row.eyeStand = s.eye;
  shots.push(["standing", await shot()]);

  s = await play(50, { forward: 1 });
  row.walk = s.speed;
  shots.push(["walking", await shot()]);

  s = await play(90, { forward: 1, buttons: B.dash });
  row.sprint = s.speed;
  row.fovSprint = s.fov;
  shots.push(["sprinting", await shot()]);

  await play(1, { forward: 1, buttons: B.dash | B.sneak });
  s = await play(14, { forward: 1, buttons: B.sneak });
  row.low = s.feel ? s.feel.stance : "stand";
  row.eyeLow = s.eye;
  shots.push([s.feel && s.feel.stance === "slide" ? "sliding" : s.feel && s.feel.stance === "crouch" ? "crouching" : "sneak key: nothing", await shot()]);
  await play(70, {});

  s = await play(40, { buttons: B.secondary });
  row.fovAim = s.fov;
  row.aim = s.feel ? s.feel.aim : 0;
  shots.push([row.aim > 0.5 ? "sights" : "aim key: no sights", await shot()]);
  await play(30, {});

  const before = await play(2, {});
  const fired = await play(3, { buttons: B.attack, every: 1 });
  row.kickPitch = fired.pitch - before.pitch;
  row.bloom = fired.feel ? fired.feel.bloom : 0;
  shots.push(["just after a shot", await shot()]);
  await play(60, {});

  const sw = await play(2, { buttons: B.next, every: 1 });
  let frames = 2;
  let t = await play(7, { every: 1 });
  frames += 7;
  shots.push(["swap, 0.15 s in", await shot()]);
  let ready = t.feel ? t.feel.draw >= 1 : true;
  let at15 = ready;
  let swap = ready ? frames / 60 : 0;
  for (let i = 0; i < 80 && !ready; i++) {
    t = await play(1, { every: 1 });
    frames++;
    ready = t.feel ? t.feel.draw >= 1 : true;
    if (ready) swap = frames / 60;
    if (frames === 27) shots.push(["swap, 0.45 s in", await shot()]);
  }
  if (frames < 27) {
    await play(27 - frames, { every: 1 });
    shots.push(["swap, 0.45 s in", await shot()]);
  }
  row.swap = model === "none" ? 0 : swap;
  row.swapEvents = sw.events.concat(t.events).filter((e) => e.startsWith("feel")).join(" ");
  row.readyAt15 = at15;
  await play(60, {});

  await play(2, { forward: 1, buttons: B.jump, every: 1 });
  s = await play(10, { forward: 1, every: 1 });
  row.hop = s.feel ? s.feel.z : 0;
  shots.push([row.hop > 0.02 ? "in the air" : "jump key: no hop", await shot()]);
  await play(60, {});

  s = await play(40, { strafe: 1 });
  row.strafeRoll = s.roll;
  row.strafe = s.speed;
  shots.push(["strafing right", await shot()]);
  return { row, shots };
}

async function strip(model, title, shots) {
  const data = await page.evaluate(async ([title, shots, W, H]) => {
    const pad = 6, head = 34, cap = 22;
    const c = document.createElement("canvas");
    c.width = shots.length * (W + pad) + pad;
    c.height = head + H + cap + pad;
    const g = c.getContext("2d");
    g.fillStyle = "#14161a";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#f2f2f2";
    g.font = "600 20px system-ui, sans-serif";
    g.fillText(title, pad, 24);
    g.font = "14px system-ui, sans-serif";
    for (let i = 0; i < shots.length; i++) {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${shots[i][1]}`)).blob());
      const x = pad + i * (W + pad);
      g.drawImage(img, x, head, W, H);
      g.fillStyle = "#c8ccd2";
      g.fillText(shots[i][0], x + 2, head + H + 16);
    }
    return c.toDataURL("image/png").split(",")[1];
  }, [title, shots, W / 2, H / 2]);
  await writeFile(join(out, `strip-${camera}-${model}.png`), Buffer.from(data, "base64"));
  return data;
}

const NAMES = {
  none: "No handling model (every stored game)", heavy: "Heavy and deliberate", arcade: "Fast and loose", tactical: "Careful and precise",
  momentum: "Running and vaulting", gunslinger: "Slow draw, hard kick", brawler: "Close and punchy", steady: "Natural and steady",
};
const rows = [];
const strips = [];
for (const model of models) {
  const t0 = Date.now();
  const { row, shots } = await moment(model);
  rows.push(row);
  strips.push(await strip(model, `${NAMES[model] ?? model} (${model})`, shots));
  console.log(`${model}: ${Math.round((Date.now() - t0) / 1000)}s ${JSON.stringify(row)}`);
}
const sheet = await page.evaluate(async (strips) => {
  const imgs = [];
  for (const s of strips) imgs.push(await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()));
  const c = document.createElement("canvas");
  c.width = Math.max(...imgs.map((i) => i.width));
  c.height = imgs.reduce((h, i) => h + i.height, 0);
  const g = c.getContext("2d");
  g.fillStyle = "#14161a";
  g.fillRect(0, 0, c.width, c.height);
  let y = 0;
  for (const i of imgs) {
    g.drawImage(i, 0, y);
    y += i.height;
  }
  return c.toDataURL("image/png").split(",")[1];
}, strips);
await writeFile(join(out, `sheet-${camera}.png`), Buffer.from(sheet, "base64"));
const cols = ["model", "weapon", "fovStand", "fovSprint", "fovAim", "eyeStand", "eyeLow", "low", "walk", "sprint", "strafe", "strafeRoll", "swap", "kickPitch", "bloom", "hop", "swapEvents"];
const fmt = (v) => (typeof v === "number" ? (Math.round(v * 100) / 100).toString() : String(v ?? ""));
await writeFile(join(out, `browser-${camera}.tsv`), [cols.join("\t"), ...rows.map((r) => cols.map((c) => fmt(r[c])).join("\t"))].join("\n") + "\n");
if (logs.length) console.log(logs.join("\n"));
await browser.close();
server.close();
console.log(logs.length ? "FAIL page errors" : `PASS ${rows.length} models, files in ${out}`);
process.exit(logs.length ? 1 : 0);

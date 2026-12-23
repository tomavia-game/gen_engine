import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/wave4/mount-first-person"));
const port = Number(arg("port", "5197"));
const W = 960, H = 540;

for (const g of ["dry_gulch", "redline_canyon"])
  if (!existsSync(join(root, `dev/dist/open3d/${g}.json`))) throw new Error(`no bundle dev/dist/open3d/${g}.json: build it first (see the header)`);

await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: W, height: H } });
const libDir = join(repo, "library");
await context.route(/^https:\/\//, async (route) => {
  const url = new URL(route.request().url());
  if (url.hostname.endsWith(".cloudfront.net") && url.pathname.startsWith("/lib/")) {
    const file = join(libDir, decodeURIComponent(url.pathname.slice(5)));
    if (file.startsWith(libDir) && existsSync(file)) return route.fulfill({ body: await readFile(file), contentType: url.pathname.endsWith(".json") ? "application/json" : "image/webp" });
  }
  return route.abort();
});
const page = await context.newPage();
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

const shot = async (file) => {
  const png = await page.screenshot({ timeout: 300000 });
  const webp = await page.evaluate(async (data) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const s = document.createElement("canvas");
    s.width = 640;
    s.height = Math.round((img.height * 640) / img.width);
    s.getContext("2d").drawImage(img, 0, 0, s.width, s.height);
    return s.toDataURL("image/webp", 0.72).split(",")[1];
  }, png.toString("base64"));
  await writeFile(join(out, file), Buffer.from(webp, "base64"));
};

const ride = async (game, veh, q) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&camera=first&veh=${veh}&hour=11&t=0&pre=40&freeze=1&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  return page.evaluate(() => {
    const r = window.__r3;
    for (let i = 0; i < 30; i++) window.__frames(1);
    const vm = r.vm;
    const st = window.__sim.state;
    let neckTop = null;
    if (vm?.neck) {
      vm.neck.updateMatrixWorld();
      const p = vm.neck.geometry.boundingBox ?? (vm.neck.geometry.computeBoundingBox(), vm.neck.geometry.boundingBox);
      const top = p.max.clone().applyMatrix4(vm.neck.matrixWorld).project(vm.camera);
      neckTop = Math.round((0.5 - top.y / 2) * 1000) / 1000;
    }
    return { vehicle: st.open?.vehicle ? { ref: st.open.vehicle.ref, kind: st.open.vehicle.kind } : null, held: vm?.kind ?? null, wheel: !!vm?.wheel, neck: !!vm?.neck, neckTopFromTop: neckTop };
  });
};

const report = { rule: "on a mount: held kind 'reins', no wheel, the neck card drawn low (its top below the middle of the view); in a car: the wheel as before", shots: [] };
let ok = true;
try {
  const cases = [
    { file: "before_horse_dry_gulch.webp", game: "dry_gulch", veh: "dusty_mare", q: "seatview=0", want: (r) => r.held === "wheel" },
    { file: "after_horse_dry_gulch.webp", game: "dry_gulch", veh: "dusty_mare", q: "", want: (r) => r.held === "reins" && !r.wheel && r.neck && r.neckTopFromTop > 0.5 },
    { file: "after_horse2_dry_gulch.webp", game: "dry_gulch", veh: "ranch_horse", q: "", want: (r) => r.held === "reins" && !r.wheel && r.neck },
    { file: "after_car_redline_canyon.webp", game: "redline_canyon", veh: "rust_runner", q: "", want: (r) => r.held === "wheel" && r.wheel },
  ];
  for (const c of cases) {
    const r = await ride(c.game, c.veh, c.q);
    await shot(c.file);
    const pass = !!r.vehicle && c.want(r);
    ok &&= pass;
    report.shots.push({ file: c.file, game: c.game, vehicle: c.veh, ...r, pass });
    console.log(`  ${pass ? "PASS" : "FAIL"} ${c.file} ${JSON.stringify(r)}`);
  }
} finally {
  report.logs = logs;
  report.ok = ok;
  await writeFile(join(out, "check.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
  server.close();
}
console.log(ok ? "seat shots: PASS" : "seat shots: FAIL");
process.exit(ok ? 0 : 1);

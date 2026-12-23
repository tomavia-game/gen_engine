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
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/labels"));
const port = Number(arg("port", "5199"));
const W = 960, H = 540;
const BODY_SAME = 10;
const GAMES = ["redline_canyon", "dry_gulch", "open_saltmarrow"];
const only = arg("only", "");
const bundles = {};
for (const g of GAMES) {
  const f = join(root, `dev/dist/open3d/${g}.json`);
  if (!existsSync(f)) throw new Error(`no bundle ${f}: build it first (see the header)`);
  bundles[g] = JSON.parse(readFileSync(f, "utf8"));
}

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

const load = async (game, q) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&hour=11&t=0&pre=4&freeze=1&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};

const signDoors = (g) => {
  const b = bundles[g], pois = b.world.areas.open.open.pois;
  const ids = [...new Set([...(b.spec.properties ?? []).map((p) => p.at), ...(b.spec.jobs ?? []).map((j) => j.at).filter(Boolean)])];
  return ids.map((id) => pois.find((p) => p.id === id)).filter(Boolean).map((p) => ({ id: p.id, x: (p.door ?? p).x, y: (p.door ?? p).y, cx: p.x, cy: p.y }));
};

const pose = (x, y, fx, fy, pitch, frames = 40, turn = 0) =>
  page.evaluate(({ x, y, fx, fy, pitch, frames, turn }) => {
    const r = window.__r3, o = r.open, sim = window.__sim;
    sim.inject({ pos: { x, y } });
    for (let i = 0; i < 2; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    sim.drainEvents();
    r.needSnap = true;
    r.frame(sim.state, [], 1, 1 / 60);
    const yaw = Math.atan2(fx - x, -(fy - y)) + turn;
    r.turnCameraBy(Math.atan2(Math.sin(yaw - o.cam.yaw), Math.cos(yaw - o.cam.yaw)));
    if (pitch && o.cam.mode !== "overhead") o.cam.lookBy(0, pitch - (o.cam.lookPitch - (o.cam.mode === "chase" ? -0.2 : -0.06)));
    for (let i = 0; i < frames; i++) r.frame(sim.state, [], 1, 1 / 60);
    for (let i = 0; i < 200 && o.pending(o.cam.fx, o.cam.fy) > 0; i++) r.frame(sim.state, [], 1, 1 / 60);
    r.frame(sim.state, [], 1, 1 / 60);
    const cam = o.cam.cam, cv = document.getElementById("c"), cw = cv.clientWidth, ch = cv.clientHeight;
    const toCss = (v) => ({ x: (v.x * 0.5 + 0.5) * cw, y: (0.5 - v.y * 0.5) * ch });
    const city = o.group.getObjectByName("city");
    const signs = city.children.filter((c) => c.isSprite && c.material.map && c.scale.x > 2);
    const target = signs.reduce((a, s) => (Math.hypot(s.position.x - fx, s.position.z - fy) < Math.hypot(a.position.x - fx, a.position.z - fy) ? s : a));
    const mv = target.position.clone().applyMatrix4(cam.matrixWorldInverse);
    const xs = [], ys = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const p = mv.clone();
      p.x += (u - target.center.x) * target.scale.x;
      p.y += (v - target.center.y) * target.scale.y;
      const q = toCss(p.applyMatrix4(cam.projectionMatrix));
      xs.push(q.x);
      ys.push(q.y);
    }
    const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    const pe = sim.state.entities.find((e) => e.id === sim.state.player.entity);
    const g = o.stand(pe.x, pe.y);
    const inBox = (q) => q.x > box.left + 4 && q.x < box.right - 4 && q.y > box.top + 4 && q.y < box.bottom - 4;
    const pts = [1.0, 0.9, 0.8, 0.7, 0.6].map((k) => ({ k, q: toCss(cam.position.clone().set(pe.x, g + k, pe.y).project(cam)) }));
    const hit = pts.find((p) => inBox(p.q));
    const mid = (hit ?? pts[2]).q;
    const signDepth = -mv.z, bodyDepth = -cam.position.clone().set(pe.x, g + (hit?.k ?? 0.8), pe.y).applyMatrix4(cam.matrixWorldInverse).z;
    const covers = !!hit;
    const up = cam.up.clone().applyQuaternion(cam.quaternion).normalize();
    let blocked = 0;
    for (const k of [0.15, 0.5, 0.85]) {
      const p = target.position.clone().addScaledVector(up, target.scale.y * k), c = cam.position;
      const len = p.distanceTo(c);
      for (let d = 0.5; d < len - 1; d += 0.5) {
        const q = c.clone().lerp(p, d / len);
        if (o.solidAt(q.x, q.y, q.z)) {
          blocked++;
          break;
        }
      }
    }
    return { player: [+pe.x.toFixed(2), +pe.y.toFixed(2)], mid, at: hit?.k ?? null, box, covers, signDepth: +signDepth.toFixed(2), bodyDepth: +bodyDepth.toFixed(2), visible: target.visible, occluded: +(blocked / 3).toFixed(2), depthTest: target.material.depthTest, depthWrite: target.material.depthWrite, transparent: target.material.transparent, opacity: +target.material.opacity.toFixed(2) };
  }, { x, y, fx, fy, pitch, frames, turn });

const grab = async (file, mark) => {
  const png = await page.screenshot({ timeout: 300000 });
  const r = await page.evaluate(async ([data, webp, mark]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const u = g.getImageData(0, 0, c.width, c.height).data;
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    let small = null;
    if (webp) {
      const s = document.createElement("canvas");
      s.width = 640;
      s.height = Math.round((img.height * 640) / img.width);
      const sg = s.getContext("2d");
      sg.drawImage(img, 0, 0, s.width, s.height);
      if (mark) {
        const k = s.width / img.width;
        sg.strokeStyle = "#ffe04a";
        sg.lineWidth = 2;
        sg.strokeRect((mark.x - 14) * k, (mark.y - 14) * k, 28 * k, 28 * k);
      }
      small = s.toDataURL("image/webp", 0.72).split(",")[1];
    }
    return { w: c.width, h: c.height, data: btoa(bin), small };
  }, [png.toString("base64"), !!file, mark ?? null]);
  if (file) await writeFile(join(out, file), Buffer.from(r.small, "base64"));
  return { w: r.w, h: r.h, data: new Uint8Array(Buffer.from(r.data, "base64")) };
};
const diffAt = (a, b, p, R = 6) => {
  let s = 0, n = 0;
  for (let y = Math.max(0, Math.round(p.y) - R); y < Math.min(a.h, Math.round(p.y) + R); y++)
    for (let x = Math.max(0, Math.round(p.x) - R); x < Math.min(a.w, Math.round(p.x) + R); x++) {
      const i = (y * a.w + x) * 4;
      s += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      n += 3;
    }
  return n ? s / n : 0;
};
const hideSigns = (on) => page.evaluate((on) => {
  const r = window.__r3, sim = window.__sim;
  r.open.group.getObjectByName("city").visible = !on;
  r.frame(sim.state, [], 1, 1 / 60);
}, on);

const report = { rule: `player between the chase camera and a sign, the sign's box over the player's middle: after, the mean colour difference there against the same frame without signs is under ${BODY_SAME} (the body is drawn over the sign); before, it is larger`, body: null, dimmed: null };
let ok = true;
try {
  const g = "redline_canyon";
  let found = null;
  if (only !== "dimmed") await load(g, "camera=chase");
  for (const d of only === "dimmed" ? [] : signDoors(g)) {
    const ox = d.x - d.cx, oy = d.y - d.cy, ol = Math.hypot(ox, oy) || 1, ux = ox / ol, uy = oy / ol;
    const rx = uy, ry = -ux;
    for (const k of [15, 13])
      for (const pitch of [0.7])
        for (const turn of [0.09, 0.12, 0.06]) {
        const side = 1, sd = (0.55 * k * side) / 6.2;
        const x = d.x + ux * k + rx * sd, y = d.y + uy * k + ry * sd;
        const m = await pose(x, y, d.x, d.y, pitch, 16, turn);
        console.log(`  try ${d.id} k=${k} turn=${turn}: sign ${m.visible ? "shown" : "hidden"} box ${Math.round(m.box.left)}..${Math.round(m.box.right)} x ${Math.round(m.box.top)}..${Math.round(m.box.bottom)} body ${Math.round(m.mid.x)},${Math.round(m.mid.y)} covers=${m.covers}`);
        if (m.visible && m.covers && m.bodyDepth < m.signDepth) {
          found = { d, at: [x, y], pitch, turn, m };
          break;
        }
        }
    if (found) break;
  }
  if (only === "dimmed") report.body = "not run";
  else if (!found) {
    console.log("  body in front of a sign: no pose found");
    ok = false;
  } else {
    const rows = {};
    for (const [label, q] of [["before", "camera=chase&signbody=0"], ["after", "camera=chase"]]) {
      await load(g, q);
      const m = await pose(found.at[0], found.at[1], found.d.x, found.d.y, found.pitch, 40, found.turn);
      const img = await grab(`${label}_chase_body_${g}.webp`, m.mid);
      await hideSigns(true);
      const ref = await grab();
      await hideSigns(false);
      const d = diffAt(img, ref, m.mid);
      rows[label] = { ...m, bodyDiff: +d.toFixed(1) };
      console.log(`  ${label} body: diff ${d.toFixed(1)} covers=${m.covers} sign ${m.signDepth} body ${m.bodyDepth} depthWrite=${m.depthWrite} transparent=${m.transparent}`);
    }
    const pass = rows.after.covers && rows.after.bodyDiff < BODY_SAME && rows.before.bodyDiff > rows.after.bodyDiff;
    ok &&= pass;
    report.body = { game: g, sign: found.d.id, at: found.at.map((v) => +v.toFixed(2)), pitch: found.pitch, turn: found.turn, before: rows.before, after: rows.after, pass };
  }

  let best = null;
  for (const gg of only === "body" ? [] : GAMES) {
    await load(gg, "camera=overhead");
    for (const d of signDoors(gg))
      for (const [ux, uy] of [[0, 1], [0, -1], [1, 0], [-1, 0]])
        for (const k of [3, 6, 9]) {
          const m = await pose(d.x + ux * k, d.y + uy * k, d.x, d.y, 0, 3);
          if (m.visible && m.occluded > 0 && (!best || m.occluded > best.m.occluded)) best = { game: gg, d, at: [d.x + ux * k, d.y + uy * k], m };
        }
    console.log(`  ${gg}: ${best && best.game === gg ? `occluded ${best.d.id} share ${best.m.occluded}` : "no occluded sign"}`);
  }
  if (best) {
    await load(best.game, "camera=overhead");
    const m = await pose(best.at[0], best.at[1], best.d.x, best.d.y, 0, 60);
    await grab(`after_overhead_dimmed_${best.game}.webp`);
    report.dimmed = { game: best.game, sign: best.d.id, at: best.at, occluded: m.occluded, opacity: m.opacity, drawnOver: !m.depthTest, box: m.box };
    console.log(`  dimmed picture: ${JSON.stringify(report.dimmed)}`);
  } else report.dimmed = only === "body" ? "not run" : "none found";
} finally {
  report.logs = logs;
  report.ok = ok;
  await writeFile(join(out, only ? `sign-body-${only}.json` : "sign-body.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
  server.close();
}
console.log(ok ? "sign body shots: PASS" : "sign body shots: FAIL");
process.exit(ok ? 0 : 1);

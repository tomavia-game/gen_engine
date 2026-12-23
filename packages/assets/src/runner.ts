import { freeFile, readLock } from "./lock";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AnimName, Asset, AssetManifest } from "@gen/spec";
import { packAtlas } from "./atlas";
import { BudgetExceeded, type ImageClient } from "./client";
import { buildManifest, validateManifest } from "./manifest";
import { MAX_SIZE, assetFrom, footCenter, pivotOf, processRaster } from "./process";
import { type Box, type Raster, alphaBox, blank, blit, crop, decode, encodeWebp, fit, resize, trim } from "./raster";
import { calm, checkSeams, matchEdges, repairAxis } from "./seams";
import { describeProblems, sliceSheet } from "./slice";
import type { Entry, Job } from "./taxonomy/jobs";

export interface RunPaths {
  library: string;
  work: string;
}

export interface JobRecord {
  job: string;
  group: string;
  attempt: number;
  problems: string[];
  assets: Asset[];
  finishedAt: string;
}

export const recordPath = (p: RunPaths, jobId: string) => join(p.library, "_jobs", `${jobId}.json`);

export function loadRecords(p: RunPaths): JobRecord[] {
  const dir = join(p.library, "_jobs");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as JobRecord);
}

interface Output {
  asset: Asset;
  file: Uint8Array;
}

export interface Processed {
  outputs: Output[];
  hard: string[];
  soft: string[];
}

const source = (job: Job, attempt: number): Asset["source"] => ({ model: job.model, sheet: `${job.id}#${attempt}`, batch: job.group });

export function fileFor(e: Entry): string {
  const sub = e.roles.includes("object") ? "objects" : e.biomes.length === 1 && ["prop", "texture", "cap", "backdrop"].includes(e.kind) ? e.biomes[0] : "";
  return [e.kind, sub, `${e.id}.webp`].filter(Boolean).join("/");
}

const meta = (e: Entry, job: Job, attempt: number) => ({ ...e, file: fileFor(e), source: source(job, attempt) });

async function processSheet(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const { sprites, problems } = sliceSheet(img, { count: job.entries.length, cols: job.cols, rows: job.rows });
  const hard = problems.filter((p) => p.kind !== "rows").map((p) => describeProblems([p]));
  const soft = problems.filter((p) => p.kind === "rows").map((p) => describeProblems([p]));
  if (sprites.length !== job.entries.length) return { outputs: [], hard, soft };
  const outputs = await Promise.all(
    sprites.map(async (s, i) => {
      const e = job.entries[i];
      const r = await processRaster(s.img, meta(e, job, attempt));
      for (const a of e.alias ?? []) r.asset.frames[a] = r.asset.frames.idle;
      return { asset: r.asset, file: r.file };
    }),
  );
  return { outputs, hard, soft };
}

export const DIR_HEIGHT_SPREAD = 0.3;
export const DIR_SIDE_SPREAD = 0.45;

export async function processDirs(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const { sprites, problems } = sliceSheet(img, { count: 6, cols: 3, rows: 2 });
  const hard = problems.filter((p) => p.kind !== "rows").map((p) => describeProblems([p]));
  const soft = problems.filter((p) => p.kind === "rows").map((p) => describeProblems([p]));
  if (sprites.length !== 6) return { outputs: [], hard: hard.length ? hard : [`found ${sprites.length} views`], soft };
  sprites.forEach((s, i) => {
    const col = Math.min(2, Math.floor(((s.box.x + s.box.w / 2) / img.w) * 3));
    const row = Math.min(1, Math.floor(((s.box.y + s.box.h / 2) / img.h) * 2));
    if (row * 3 + col !== i) hard.push(`view ${i + 1} is not in its cell`);
  });
  const hs = sprites.slice(0, 5).map((s) => s.box.h);
  const tallest = Math.max(...hs);
  const off = hs.some((h, i) => h < tallest * (1 - (i === 2 ? DIR_SIDE_SPREAD : DIR_HEIGHT_SPREAD)));
  if (off) hard.push(`view heights ${hs.join("/")} differ too much`);
  const e = job.entries[0];
  const cells = sprites.map((s) => trim(s.img, 1));
  const scale = Math.min(1, (e.maxSize ?? MAX_SIZE.vehicle) / Math.max(...cells.flatMap((c) => [c.w, c.h])));
  const poses = cells.map((c, i) => ({ anim: (i < 5 ? "dir" : "top") as AnimName, img: c }));
  const { img: atlas, frames } = await packAtlas(poses, { height: Math.max(1, Math.round(cells[0].h * scale)), pivot: "bottom" });
  const top = frames.top![0];
  frames.top = [{ ...top, px: Math.round(top.w / 2), py: Math.round(top.h / 2) }];
  frames.idle = [frames.dir![0]];
  for (const a of e.alias ?? []) frames[a] = [frames.dir![1]];
  const asset = assetFrom(meta(e, job, attempt), atlas, frames, { dirs: 5 });
  return { outputs: [{ asset, file: await encodeWebp(atlas, 72) }], hard, soft };
}

const FLIP_BORDER = 0.04;

export async function processFlipbook(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const flip = job.flip!;
  const e = job.entries[0];
  const hard: string[] = [], soft: string[] = [];
  const cw = Math.floor(img.w / job.cols), ch = Math.floor(img.h / job.rows);
  const n = job.cols * job.rows;
  const cells: { img: Raster; box: Box }[] = [];
  for (let i = 0; i < n; i++) {
    const cell = crop(img, { x: (i % job.cols) * cw, y: Math.floor(i / job.cols) * ch, w: cw, h: ch });
    const box = alphaBox(cell, 24);
    if (!box) { hard.push(`cell ${i + 1} is empty`); continue; }
    let edge = 0;
    for (let x = 0; x < cw; x++) for (const y of [0, ch - 1]) if (cell.data[(y * cw + x) * 4 + 3] > 96) edge++;
    for (let y = 0; y < ch; y++) for (const x of [0, cw - 1]) if (cell.data[(y * cw + x) * 4 + 3] > 96) edge++;
    if (edge > (cw + ch) * 2 * FLIP_BORDER) hard.push(`cell ${i + 1} runs over its edge`);
    cells.push({ img: cell, box });
  }
  if (cells.length !== n) return { outputs: [], hard, soft };
  const anchors = cells.map(({ img: c, box }) => {
    if (flip.anchor === "center") return { x: cw / 2, y: ch / 2 };
    if (flip.anchor === "each") return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    const base = crop(c, box);
    return { x: box.x + footCenter(base, 0.2), y: box.y + box.h };
  });
  let left = 1, right = 1, up = 1, down = flip.anchor === "bottom" ? 0 : 1;
  cells.forEach(({ box }, i) => {
    const a = anchors[i];
    left = Math.max(left, a.x - box.x);
    right = Math.max(right, box.x + box.w - a.x);
    up = Math.max(up, a.y - box.y);
    down = Math.max(down, box.y + box.h - a.y);
  });
  const halfW = Math.ceil(Math.max(left, right)) + 2;
  const top = Math.ceil(up) + 2, bottom = flip.anchor === "bottom" ? 0 : Math.ceil(Math.max(up, down)) + 2;
  const winW = halfW * 2, winH = flip.anchor === "bottom" ? top : bottom * 2;
  const [fw, fh] = flip.cell;
  const scale = Math.min(fw / winW, fh / winH);
  const rows = Math.ceil(n / flip.cols);
  const atlas = blank(flip.cols * fw, rows * fh);
  const frames: Asset["frames"] = { idle: [] };
  for (let i = 0; i < n; i++) {
    const a = anchors[i];
    const win = crop(cells[i].img, { x: Math.round(a.x - halfW), y: Math.round(a.y - (flip.anchor === "bottom" ? top : bottom)), w: winW, h: winH });
    const scaled = await resize(win, Math.max(1, Math.round(winW * scale)), Math.max(1, Math.round(winH * scale)));
    if (flip.gray) for (let k = 0; k < scaled.data.length; k += 4) {
      const l = Math.round(scaled.data[k] * 0.3 + scaled.data[k + 1] * 0.59 + scaled.data[k + 2] * 0.11);
      scaled.data[k] = scaled.data[k + 1] = scaled.data[k + 2] = l;
    }
    const x = (i % flip.cols) * fw, y = Math.floor(i / flip.cols) * fh;
    const ox = x + Math.round((fw - scaled.w) / 2), oy = y + (flip.anchor === "bottom" ? fh - scaled.h : Math.round((fh - scaled.h) / 2));
    blit(atlas, scaled, ox, oy);
    frames.idle!.push({ x, y, w: fw, h: fh, px: Math.round(fw / 2), py: flip.anchor === "bottom" ? fh : Math.round(fh / 2) });
  }
  const asset = assetFrom(meta(e, job, attempt), atlas, frames);
  return { outputs: [{ asset, file: await encodeWebp(atlas, 76) }], hard, soft };
}

async function processPoses(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const anims = job.anims!;
  const { sprites, problems } = sliceSheet(img, { count: anims.length, cols: job.cols, rows: job.rows });
  const hard = problems.filter((p) => p.kind !== "rows").map((p) => describeProblems([p]));
  const soft = problems.filter((p) => p.kind === "rows").map((p) => describeProblems([p]));
  if (sprites.length !== anims.length) return { outputs: [], hard, soft };
  const hs = sprites.map((s) => s.box.h);
  const walk = anims.map((a, i) => (a === "walk" ? hs[i] : 0)).filter(Boolean);
  if (!job.entries[0].roles.includes("flying") && walk.some((h) => h < hs[0] * 0.7 || h > hs[0] * 1.4)) hard.push(`walk heights ${walk.join("/")} vs idle ${hs[0]}`);
  const { img: atlas, frames } = await packAtlas(sprites.map((s, i) => ({ anim: anims[i], img: s.img })), { height: job.height ?? 320 });
  const asset = assetFrom(meta(job.entries[0], job, attempt), atlas, frames);
  return { outputs: [{ asset, file: await encodeWebp(atlas, 70) }], hard, soft };
}

async function processStates(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const n = job.entries.length;
  const { sprites, problems } = sliceSheet(img, { count: n * 2, cols: n, rows: 2 });
  const hard = problems.filter((p) => p.kind !== "rows").map((p) => describeProblems([p]));
  const soft = problems.filter((p) => p.kind === "rows").map((p) => describeProblems([p]));
  if (sprites.length !== n * 2) return { outputs: [], hard, soft };
  const outputs: Output[] = [];
  for (let i = 0; i < n; i++) {
    const e = job.entries[i];
    const [a, b] = e.states!;
    const top = sprites[i], bottom = sprites[n + i];
    const dx = Math.abs(top.box.x + top.box.w / 2 - (bottom.box.x + bottom.box.w / 2));
    if (dx > img.w / n / 2) hard.push(`column ${i} misaligned`);
    const height = Math.min(e.tiles >= 2 ? 448 : 320, top.img.h);
    const { img: atlas, frames } = await packAtlas([{ anim: a, img: top.img }, { anim: b, img: bottom.img }], { height, pivot: "bottom" });
    frames.idle = frames[a];
    outputs.push({ asset: assetFrom(meta(e, job, attempt), atlas, frames), file: await encodeWebp(atlas, 70) });
  }
  return { outputs, hard, soft };
}

async function processTexture(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const hard: string[] = [], soft: string[] = [];
  let clear = 0;
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] < 250) clear++;
  if (clear > img.w * img.h * 0.02) hard.push("texture has transparent areas");
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  const { img: calmed, std } = calm(img, 0.11);
  if (std > 0.2) soft.push(`busy texture (std ${std.toFixed(2)})`);
  const fixed = job.seam === "match" ? matchEdges(matchEdges(calmed, "x"), "y") : repairAxis(repairAxis(calmed, "x", 0.35), "y", 0.35);
  const small = await resize(fixed, 512, 512);
  const after = checkSeams(small, "xy", 1.6);
  if (!after.ok) hard.push(`seams x ${after.x.toFixed(2)} y ${after.y?.toFixed(2)}`);
  const asset = assetFrom(meta(job.entries[0], job, attempt), small, { idle: [{ x: 0, y: 0, w: 512, h: 512, px: 0, py: 0 }] }, { tile: "xy" });
  return { outputs: [{ asset, file: await encodeWebp(small, 74) }], hard, soft };
}

async function processStrip(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const hard: string[] = [], soft: string[] = [];
  const box = alphaBox(img, 24);
  if (!box) return { outputs: [], hard: ["empty"], soft };
  if (box.w < img.w * 0.7) hard.push(`strip spans only ${Math.round((box.w / img.w) * 100)}%`);
  if (box.h > img.h * 0.6) hard.push(`strip too tall (${Math.round((box.h / img.h) * 100)}%)`);
  const inset = Math.round(box.w * 0.06);
  const strip = repairAxis(crop(img, { x: box.x + inset, y: box.y, w: box.w - inset * 2, h: box.h }), "x", 0.3);
  const { img: out } = await fit(strip, 1024, "max");
  const sc = checkSeams(out, "x", 1.8);
  if (!sc.ok) hard.push(`seam x ${sc.x.toFixed(2)}`);
  const asset = assetFrom(meta(job.entries[0], job, attempt), out, { idle: [{ x: 0, y: 0, w: out.w, h: out.h, ...pivotOf(out, "top") }] }, { tile: "x" });
  return { outputs: [{ asset, file: await encodeWebp(out, 72) }], hard, soft };
}

async function processBackdrop(img: Raster, job: Job, attempt: number): Promise<Processed> {
  const hard: string[] = [], soft: string[] = [];
  const rowShare = (y: number) => {
    let n = 0;
    for (let x = 0; x < img.w; x++) if (img.data[(y * img.w + x) * 4 + 3] > 128) n++;
    return n / img.w;
  };
  const colShare = (x: number) => {
    let n = 0;
    for (let y = 0; y < img.h; y++) if (img.data[(y * img.w + x) * 4 + 3] > 128) n++;
    return n / img.h;
  };
  const bottom = rowShare(img.h - 3), top = rowShare(Math.round(img.h * 0.04));
  if (bottom < 0.8) hard.push(`bottom not filled (${Math.round(bottom * 100)}%)`);
  if (top > 0.25) hard.push(`sky not transparent (${Math.round(top * 100)}%)`);
  if (colShare(2) < 0.05 || colShare(img.w - 3) < 0.05) hard.push("layer does not reach the side edges");
  let out = repairAxis(img, "x", 0.3);
  const box = alphaBox(out, 16);
  if (box && box.y > 0) out = crop(out, { x: 0, y: box.y, w: out.w, h: out.h - box.y });
  const sc = checkSeams(out, "x", 1.8);
  if (!sc.ok) hard.push(`seam x ${sc.x.toFixed(2)}`);
  const asset = assetFrom(meta(job.entries[0], job, attempt), out, { idle: [{ x: 0, y: 0, w: out.w, h: out.h, px: Math.round(out.w / 2), py: out.h }] }, { tile: "x" });
  return { outputs: [{ asset, file: await encodeWebp(out, 72) }], hard, soft };
}

export const FAINT_ALPHA = 20;

function clearFaint(img: Raster): void {
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] < FAINT_ALPHA) img.data[i] = 0;
}

export async function processJobImage(png: Uint8Array, job: Job, attempt: number): Promise<Processed> {
  const img = await decode(png);
  if (job.type !== "texture") clearFaint(img);
  switch (job.type) {
    case "sheet": return processSheet(img, job, attempt);
    case "poses": return processPoses(img, job, attempt);
    case "states": return processStates(img, job, attempt);
    case "texture": return processTexture(img, job, attempt);
    case "strip": return processStrip(img, job, attempt);
    case "backdrop": return processBackdrop(img, job, attempt);
    case "dirs": return processDirs(img, job, attempt);
    case "flipbook": return processFlipbook(img, job, attempt);
  }
}

export interface RunOptions {
  maxAttempts?: number;
  note?: string;
  log?: (m: string) => void;
}

const rawDir = (p: RunPaths) => join(p.work, "raw");
const rawPath = (p: RunPaths, jobId: string, attempt: number) => join(rawDir(p), `${jobId}__${attempt}.png`);
const rejectedPath = (p: RunPaths) => join(p.work, "rejected.json");

function readRejectedAll(p: RunPaths): Record<string, number[]> {
  return existsSync(rejectedPath(p)) ? JSON.parse(readFileSync(rejectedPath(p), "utf8")) : {};
}

function addRejected(p: RunPaths, jobId: string, attempts: number[]) {
  const all = readRejectedAll(p);
  all[jobId] = [...new Set([...(all[jobId] ?? []), ...attempts])];
  mkdirSync(p.work, { recursive: true });
  writeFileSync(rejectedPath(p), JSON.stringify(all));
}

function cachedAttempts(p: RunPaths, jobId: string): number[] {
  if (!existsSync(rawDir(p))) return [];
  const pre = `${jobId}__`;
  return readdirSync(rawDir(p))
    .filter((f) => f.startsWith(pre) && /^\d+\.png$/.test(f.slice(pre.length)))
    .map((f) => Number(f.slice(pre.length, -4)));
}

function nextAttempt(p: RunPaths, jobId: string): number {
  const rejected = new Set(readRejectedAll(p)[jobId] ?? []);
  const done = cachedAttempts(p, jobId);
  const usable = done.filter((n) => !rejected.has(n)).sort((a, b) => a - b);
  if (usable.length) return usable[0];
  const all = [...done, ...rejected];
  return all.length ? Math.max(...all) + 1 : 0;
}

export const isRefusal = (e: unknown): boolean => /HTTP 400/.test(String((e as Error)?.message)) && /safety|policy|rejected/i.test(String((e as Error)?.message));

export async function runJob(job: Job, client: ImageClient, paths: RunPaths, opts: RunOptions = {}): Promise<JobRecord | null> {
  const log = opts.log ?? (() => {});
  const max = opts.maxAttempts ?? 3;
  let best: { res: Processed; attempt: number } | null = null;
  for (let tries = 0; tries < max; tries++) {
    const attempt = nextAttempt(paths, job.id);
    const rp = rawPath(paths, job.id, attempt);
    let png: Uint8Array;
    if (existsSync(rp)) png = new Uint8Array(readFileSync(rp));
    else {
      try {
        const prompt = opts.note ? `${job.prompt} ${opts.note}` : job.prompt;
        png = (await client.generate({ model: job.model, prompt, size: job.size, quality: job.quality, transparent: job.type !== "texture" }, `${job.id}#${attempt}`)).png;
      } catch (e) {
        if (e instanceof BudgetExceeded) throw e;
        log(`${job.id}: generation failed: ${(e as Error).message}`);
        addRejected(paths, job.id, [attempt]);
        if (isRefusal(e)) break;
        continue;
      }
      mkdirSync(dirname(rp), { recursive: true });
      writeFileSync(rp, png);
    }
    let res: Processed;
    try {
      res = await processJobImage(png, job, attempt);
    } catch (e) {
      res = { outputs: [], hard: [`processing error: ${(e as Error).message}`], soft: [] };
    }
    if (!res.hard.length && res.outputs.length) {
      best = { res, attempt };
      break;
    }
    log(`${job.id}#${attempt}: rejected: ${res.hard.join("; ")}`);
    addRejected(paths, job.id, [attempt]);
    if (res.outputs.length && (!best || res.hard.length < best.res.hard.length)) best = { res, attempt };
  }
  if (!best) {
    log(`${job.id}: FAILED after ${max} attempts`);
    return null;
  }
  const lock = readLock(paths.library);
  for (const o of best.res.outputs) {
    const file = freeFile(paths.library, o.asset.file, o.file, lock);
    if (file !== o.asset.file) log(`${job.id}: ${o.asset.file} is locked, written as ${file}`);
    o.asset.file = file;
    const f = join(paths.library, file);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, o.file);
  }
  const rec: JobRecord = {
    job: job.id,
    group: job.group,
    attempt: best.attempt,
    problems: [...best.res.hard, ...best.res.soft],
    assets: best.res.outputs.map((o) => o.asset),
    finishedAt: new Date().toISOString(),
  };
  mkdirSync(join(paths.library, "_jobs"), { recursive: true });
  writeFileSync(recordPath(paths, job.id), JSON.stringify(rec, null, 1));
  log(`${job.id}: ok #${best.attempt}${rec.problems.length ? ` (notes: ${rec.problems.join("; ")})` : ""}`);
  return rec;
}

export function resetJob(p: RunPaths, jobId: string, reject: boolean): void {
  const rp = recordPath(p, jobId);
  if (existsSync(rp)) {
    const rec = JSON.parse(readFileSync(rp, "utf8")) as JobRecord;
    const lock = readLock(p.library);
    for (const a of rec.assets) if (!lock.has(a.file)) rmSync(join(p.library, a.file), { force: true });
    rmSync(rp);
    if (reject) addRejected(p, jobId, [rec.attempt]);
  } else if (reject) addRejected(p, jobId, cachedAttempts(p, jobId));
}

export function writeManifest(p: RunPaths): { manifest: AssetManifest; issues: ReturnType<typeof validateManifest> } {
  const manifest = buildManifest(loadRecords(p).flatMap((r) => r.assets));
  const issues = validateManifest(manifest, p.library);
  writeFileSync(join(p.library, "manifest.json"), JSON.stringify(manifest, null, 1) + "\n");
  return { manifest, issues };
}

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Asset } from "@gen/spec";
import { BIOMES, CREATURE_KINDS, DECOR_CATEGORIES, ENEMY_ARCHETYPES, ITEM_KINDS, OBJECT_TYPES, available } from "@gen/spec";
import { packAtlas } from "./atlas";
import { measureColors } from "./color";
import { contactSheet } from "./contact";
import { buildManifest, loadManifest, validateManifest } from "./manifest";
import { processSprite } from "./process";
import { blank, decode } from "./raster";
import { searchLibrary } from "./search";
import { checkSeams, makeTileable, repairAxis, seamScore } from "./seams";
import { sliceSheet } from "./slice";
import { allJobs, categoriesCovered } from "./taxonomy/jobs";
import { usageCost } from "./client";
import { processDirs } from "./runner";

const spike = (f: string) => new Uint8Array(readFileSync(join(__dirname, "../../../library/_spike", f)));

describe("slicing", () => {
  it("finds nine props in reading order", async () => {
    const img = await decode(spike("props_sheet.webp"));
    const { sprites, problems } = sliceSheet(img, { count: 9, cols: 3, rows: 3 });
    expect(problems).toEqual([]);
    expect(sprites).toHaveLength(9);
    // Reading order: the first three are on the top row, left to right.
    expect(sprites[0].box.x).toBeLessThan(sprites[1].box.x);
    expect(sprites[2].box.y + sprites[2].box.h).toBeLessThan(sprites[4].box.y + sprites[4].box.h);
  });

  it("finds six poses and sixteen icons", async () => {
    expect(sliceSheet(await decode(spike("pose_sheet.webp")), { count: 6, cols: 3, rows: 2 }).problems).toEqual([]);
    expect(sliceSheet(await decode(spike("icons_sheet.webp")), { count: 16, cols: 4, rows: 4 }).problems).toEqual([]);
  });

  it("reports a wrong count and an opaque background", async () => {
    const img = await decode(spike("props_sheet.webp"));
    expect(sliceSheet(img, { count: 8, cols: 3, rows: 3 }).problems.some((p) => p.kind === "count")).toBe(true);
    const tex = await decode(spike("tex_floor.webp"));
    expect(sliceSheet(tex, { count: 1, cols: 1, rows: 1 }).problems.some((p) => p.kind === "background")).toBe(true);
  });

  it("reports a sprite cut off at the border", () => {
    const img = blank(200, 100);
    for (let y = 20; y < 60; y++) for (let x = 0; x < 40; x++) img.data[(y * 200 + x) * 4 + 3] = 255;
    for (let y = 20; y < 60; y++) for (let x = 120; x < 160; x++) img.data[(y * 200 + x) * 4 + 3] = 255;
    const { problems } = sliceSheet(img, { count: 2, cols: 2, rows: 1 });
    expect(problems).toContainEqual({ kind: "cutoff", index: 0, edge: "left" });
  });
});

describe("processSprite", () => {
  it("trims, pivots at bottom centre and measures colour", async () => {
    const { file, asset } = await processSprite(spike("hero_single.webp"), { kind: "character", id: "chr_test", name: "Test", tags: ["a"] });
    expect(file.byteLength).toBeGreaterThan(1000);
    expect(asset.h).toBeLessThanOrEqual(320);
    const f = asset.frames.idle![0];
    expect(f.py).toBe(asset.h);
    expect(Math.abs(f.px - asset.w / 2)).toBeLessThanOrEqual(1);
    expect(asset.colors.length).toBeGreaterThan(1);
    expect(asset.hue).toBeGreaterThanOrEqual(0);
  });

  it("finds the dominant hue of a flat colour", () => {
    const img = blank(10, 10);
    for (let i = 0; i < 100; i++) img.data.set([200, 40, 40, 255], i * 4);
    const c = measureColors(img);
    expect(c.hue < 10 || c.hue > 350).toBe(true);
    expect(c.hueShare).toBeGreaterThan(0.9);
  });
});

describe("atlas", () => {
  it("puts all poses on a common baseline at one scale", async () => {
    const img = await decode(spike("pose_sheet.webp"));
    const { sprites } = sliceSheet(img, { count: 6, cols: 3, rows: 2 });
    const anims = ["idle", "walk", "walk", "jump", "attack", "hurt"] as const;
    const { frames, scale } = await packAtlas(sprites.map((s, i) => ({ anim: anims[i], img: s.img })), { height: 320 });
    expect(frames.walk).toHaveLength(2);
    expect(frames.idle![0].h).toBe(320);
    for (const list of Object.values(frames)) for (const f of list!) expect(f.py).toBe(f.h);
    expect(scale).toBeLessThan(1);
  });
});

describe("directional sheets", () => {
  const job = allJobs().find((j) => j.type === "dirs")!;
  /** A 3 x 2 sheet with one opaque block per cell; `h` gives each block's height. */
  const sheet = (h: number[], skip = -1) => {
    const W = 600, H = 400, img = blank(W, H);
    h.forEach((bh, i) => {
      if (i === skip) return;
      const cx = (i % 3) * 200 + 100, by = Math.floor(i / 3) * 200 + 180;
      for (let y = by - bh; y < by; y++) for (let x = cx - 60; x < cx + 60; x++) img.data.set([120, 60, 40, 255], (y * W + x) * 4);
    });
    return img;
  };

  it("slices five angled views and a top view at one scale", async () => {
    const { outputs, hard } = await processDirs(sheet([120, 110, 80, 110, 120, 70]), job, 0);
    expect(hard).toEqual([]);
    const a = outputs[0]!.asset;
    expect(a.kind).toBe("vehicle");
    expect(a.dirs).toBe(5);
    expect(a.frames.dir).toHaveLength(5);
    expect(a.frames.top).toHaveLength(1);
    expect(a.frames.idle![0]).toEqual(a.frames.dir![0]);
    for (const f of a.frames.dir!) expect([f.px, f.py]).toEqual([Math.round(f.w / 2), f.h]);
    const top = a.frames.top![0]!;
    expect([top.px, top.py]).toEqual([Math.round(top.w / 2), Math.round(top.h / 2)]);
    // One common scale: the drawn heights keep their ratios.
    expect(a.frames.dir![2]!.h / a.frames.dir![0]!.h).toBeCloseTo(80 / 120, 1);
    expect(validateManifest(buildManifest([a]))).toEqual([]);
  });

  it("rejects an empty cell and views of very different heights", async () => {
    expect((await processDirs(sheet([120, 110, 80, 110, 120, 70], 4), job, 0)).hard.length).toBeGreaterThan(0);
    expect((await processDirs(sheet([120, 60, 80, 110, 120, 70]), job, 0)).hard.some((p) => p.includes("heights"))).toBe(true);
  });
});

describe("seams", () => {
  it("repairs a texture with a hard edge", async () => {
    const img = blank(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) img.data.set([x * 2, y * 2, 100, 255], (y * 128 + x) * 4);
    expect(checkSeams(img, "xy").ok).toBe(false);
    const fixed = makeTileable(img, "xy");
    expect(seamScore(fixed, "x")).toBeLessThan(1.6);
    expect(seamScore(fixed, "y")).toBeLessThan(1.6);
    expect(seamScore(repairAxis(img, "x"), "x")).toBeLessThan(1.6);
  });
});

const fake = (over: Partial<Asset>): Asset => ({
  id: "x", kind: "prop", name: "X", tags: ["a", "b", "c", "d", "e", "f", "g", "h"], desc: "x", biomes: [], file: "prop/x.webp", w: 10, h: 10,
  frames: { idle: [{ x: 0, y: 0, w: 10, h: 10, px: 5, py: 10 }] }, tiles: 1, facing: "front", hue: 0, hueShare: 0, colors: ["#000000"], roles: [], source: { model: "m", sheet: "s", batch: "b" }, ...over,
});

describe("manifest and search", () => {
  const assets = [
    fake({ id: "prop_forest_oak", name: "Oak Tree", tags: ["oak", "tree", "forest", "green", "tall", "woodland", "leafy", "nature"], biomes: ["forest"], roles: ["tall", "tree"], desc: "A broad oak tree." }),
    fake({ id: "prop_snow_pine", name: "Snowy Pine", tags: ["pine", "tree", "snow", "white", "tall", "winter", "cold", "frost"], biomes: ["snow"], roles: ["tall", "tree"], desc: "A pine heavy with snow." }),
    fake({ id: "prop_forest_lantern", name: "Lantern Post", tags: ["lantern", "light", "post", "forest", "warm", "glow", "wood", "iron"], biomes: ["forest"], roles: ["light"], desc: "A post with a glowing lantern." }),
    fake({ id: "enm_ice_beetle", kind: "enemy", name: "Ice Beetle", tags: ["ice", "beetle", "enemy", "blue", "walker", "insect", "cold", "small"], biomes: ["snow"], roles: ["insect", "walker"], desc: "A small blue ice beetle." }),
  ];
  const m = buildManifest(assets);

  it("validates", () => {
    expect(validateManifest(m)).toEqual([]);
    expect(validateManifest(buildManifest([fake({ tags: ["A"] })])).length).toBeGreaterThan(0);
  });

  it("ranks by text, kind, biome and role", () => {
    expect(searchLibrary(m, { text: "blue ice beetle" }, 1)[0].asset.id).toBe("enm_ice_beetle");
    expect(searchLibrary(m, { text: "tree", biome: "snow" }, 1)[0].asset.id).toBe("prop_snow_pine");
    expect(searchLibrary(m, { text: "glowing lanterns" }, 1)[0].asset.id).toBe("prop_forest_lantern");
    expect(searchLibrary(m, { text: "tree", kinds: ["enemy"] }, 5).every((r) => r.asset.kind === "enemy")).toBe(true);
    expect(searchLibrary(m, { text: "", biome: "forest", role: "light" }, 1)[0].asset.id).toBe("prop_forest_lantern");
  });
});

describe("the generated library", () => {
  const root = join(__dirname, "../../../library");
  const m = loadManifest(join(root, "manifest.json"));

  it("validates with every file present", () => {
    expect(validateManifest(m, root)).toEqual([]);
    expect(m.assets.length).toBeGreaterThan(1000);
  });

  it("answers typical asset-stage queries", () => {
    const tree = searchLibrary(m, { text: "tree", biome: "forest", role: "tall" }, 3);
    expect(tree.every((r) => r.asset.biomes.includes("forest") && r.asset.roles.includes("tall"))).toBe(true);
    expect(searchLibrary(m, { text: "frost-covered boar with tusks", kinds: ["enemy"] }, 1)[0].asset.id).toBe("enm_rime_boar");
    expect(searchLibrary(m, { text: "small armored knight with a red plume", kinds: ["character"] }, 1)[0].asset.id).toBe("chr_knight_pim");
    expect(searchLibrary(m, { text: "small fireball", kinds: ["projectile"] }, 1)[0].asset.id).toBe("prj_fireball");
    const chest = m.assets.find((a) => a.id === "obj_chest_wood")!;
    expect(chest.frames.closed).toHaveLength(1);
    expect(chest.frames.open).toHaveLength(1);
  });

  it("has art for every item kind, every creature kind and crops", () => {
    for (const k of available(ITEM_KINDS)) expect(m.assets.some((a) => a.kind === "item" && a.roles.includes(k)), k).toBe(true);
    const animals = m.assets.filter((a) => a.kind === "creature");
    for (const k of Object.keys(CREATURE_KINDS)) expect(animals.filter((a) => a.roles.includes(k)).length, k).toBeGreaterThanOrEqual(4);
    // One side view per file, so a renderer can show the whole image as a card; animated ones
    // (role `animated`) are a strip of idle and two walk frames, which the 3D layer plays.
    for (const a of animals) {
      expect(Object.keys(a.frames), a.id).toEqual(a.roles.includes("animated") ? ["idle", "walk"] : ["idle"]);
      expect(a.facing, a.id).toBe("right");
    }
    expect(m.assets.filter((a) => a.kind === "prop" && a.roles.includes("crop") && a.roles.includes("block")).length).toBeGreaterThanOrEqual(8);
    expect(searchLibrary(m, { text: "red deer", kinds: ["creature"] }, 1)[0].asset.id).toBe("crt_red_deer");
  });
});

describe("contact sheet", () => {
  it("renders a labelled montage", async () => {
    const png = await contactSheet([{ label: "hero", image: spike("hero_single.webp") }, { label: "props", image: spike("props_sheet.webp") }], { cell: 96, title: "t" });
    expect(png.byteLength).toBeGreaterThan(1000);
  });
});

describe("taxonomy", () => {
  const jobs = allJobs();
  const entries = jobs.flatMap((j) => j.entries);

  it("has unique ids and valid tags", () => {
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of entries) {
      expect(e.tags.length, e.id).toBeGreaterThanOrEqual(8);
      expect(e.tags.length, e.id).toBeLessThanOrEqual(15);
    }
    expect(new Set(jobs.map((j) => j.id)).size).toBe(jobs.length);
  });

  it("covers the vocabulary", () => {
    const cats = categoriesCovered();
    // Enabled vocabulary only: open-world ids need their art (docs/OPENWORLD-ASSETS.md) before they are enabled.
    for (const b of available(BIOMES)) expect(cats[b], b).toEqual(Object.keys(DECOR_CATEGORIES));
    const roles = new Set(entries.filter((e) => e.kind === "enemy").flatMap((e) => e.roles));
    for (const a of available(ENEMY_ARCHETYPES)) expect(roles.has(a), a).toBe(true);
    const itemRoles = new Set(entries.filter((e) => e.kind === "item").flatMap((e) => e.roles));
    for (const k of available(ITEM_KINDS)) expect(itemRoles.has(k), k).toBe(true);
    const objRoles = new Set(entries.flatMap((e) => (e.roles.includes("object") ? e.roles : [])));
    for (const o of available(OBJECT_TYPES)) expect(objRoles.has(o), o).toBe(true);
    expect(entries.filter((e) => e.kind === "enemy").length).toBeGreaterThanOrEqual(130);
    expect(entries.filter((e) => e.kind === "boss").length).toBeGreaterThanOrEqual(30);
    expect(entries.filter((e) => e.kind === "item").length).toBeGreaterThanOrEqual(220);
  });

  it("prices usage like the API", () => {
    expect(usageCost({ input_tokens: 100, output_tokens: 1000, input_tokens_details: { text_tokens: 100 }, output_tokens_details: { image_tokens: 1000 } })).toBeCloseTo(0.0305, 4);
  });
});

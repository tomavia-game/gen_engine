import { describe, expect, it } from "vitest";
import type { Asset, ResolvedAssets } from "@gen/spec";
import { RETIRED_FILES, replaceRetiredFiles } from "./retired";

/** `assets.assets.chr_chef` as stored in docs/study/2026-12-14/bundles/sky-shepherd.json (the first chef sheet). */
const SKY_SHEPHERD_CHEF: Asset = {
  id: "chr_chef", kind: "character", name: "Chef Hero",
  tags: ["chef", "hero", "player", "cooking", "village", "funny", "humanoid", "melee", "white", "round", "tall", "hat", "swinging", "chibi", "character"],
  desc: "Playable hero: a round chef with a tall white hat swinging a frying pan.",
  biomes: ["village"], file: "character/chr_chef.webp", w: 1627, h: 320,
  frames: {
    idle: [{ x: 0, y: 0, w: 249, h: 320, px: 102, py: 320 }],
    walk: [{ x: 251, y: 3, w: 243, h: 317, px: 97, py: 317 }, { x: 496, y: 4, w: 245, h: 316, px: 101, py: 316 }],
    jump: [{ x: 743, y: 29, w: 252, h: 291, px: 119, py: 291 }],
    attack: [{ x: 997, y: 21, w: 346, h: 299, px: 101, py: 299 }],
    hurt: [{ x: 1345, y: 16, w: 282, h: 304, px: 164, py: 304 }],
  },
  tiles: 1.5, facing: "right", hue: 25, hueShare: 0.906, colors: ["#fbe4c4", "#4a230a", "#784428", "#f9ba86", "#d8b6a6"],
  roles: ["hero", "humanoid", "melee"], source: { model: "gpt-image-2.6-sunburst", sheet: "chr_chef#0", batch: "heroes" },
};

/** `assets.assets.chr_chef` as stored in docs/study/2026-12-14-b/bundles/drowned-archive.json (the redrawn sheet, old file name). */
const DROWNED_ARCHIVE_CHEF: Asset = {
  id: "chr_chef", kind: "character", name: "Chef Hero",
  tags: ["chef", "hero", "player", "cooking", "village", "funny", "humanoid", "melee", "green", "white", "grey", "dark", "tall", "thin", "adult"],
  desc: "Playable hero: a tall thin adult woman cook, clean-shaven face, dark hair tied back under a tall white hat, in a white jacket, a striped green apron and checked grey trousers, swinging a frying pan.",
  biomes: ["village"], file: "character/chr_chef.webp", w: 1258, h: 320,
  frames: {
    idle: [{ x: 0, y: 0, w: 167, h: 320, px: 62, py: 320 }],
    walk: [{ x: 169, y: 6, w: 173, h: 314, px: 69, py: 314 }, { x: 344, y: 7, w: 177, h: 313, px: 74, py: 313 }],
    jump: [{ x: 523, y: 59, w: 203, h: 261, px: 74, py: 261 }],
    attack: [{ x: 728, y: 17, w: 315, h: 303, px: 94, py: 303 }],
    hurt: [{ x: 1045, y: 15, w: 213, h: 305, px: 139, py: 305 }],
  },
  tiles: 1.5, facing: "right", hue: 28, hueShare: 0.745, colors: ["#382619", "#f9ead5", "#573a28", "#f7c896", "#797848"],
  roles: ["hero", "humanoid", "melee"], source: { model: "gpt-image-2.6-sunburst", sheet: "chr_chef#1", batch: "heroes" },
};

const OTHER: Asset = {
  id: "chr_knight", kind: "character", name: "Knight", tags: ["knight"], desc: "A knight.", biomes: [],
  file: "character/chr_knight.webp", w: 400, h: 300, frames: { idle: [{ x: 0, y: 0, w: 120, h: 300, px: 60, py: 300 }] },
  tiles: 1.5, facing: "right", hue: 200, hueShare: 0.5, colors: ["#334455"], roles: ["hero"], source: { model: "m", sheet: "chr_knight#0", batch: "b" },
};

const game = (chef: Asset): ResolvedAssets => ({
  base: "https://cdn.example/library/",
  slots: { player: { asset: "chr_chef" }, "npc:guard": { asset: "chr_knight", hue: 40 } },
  assets: { chr_chef: chef, chr_knight: OTHER },
});

const NEW_FRAMES = DROWNED_ARCHIVE_CHEF.frames;

describe("replaceRetiredFiles", () => {
  it.each([
    ["sky-shepherd (old sheet)", SKY_SHEPHERD_CHEF],
    ["drowned-archive (new sheet, old file name)", DROWNED_ARCHIVE_CHEF],
  ])("points the stored chef of %s at the new file with the new frames", (_name, chef) => {
    const before = structuredClone(chef);
    const out = replaceRetiredFiles(game(chef));
    const a = out.assets.chr_chef!;
    expect(a.id).toBe("chr_chef");
    expect(a.file).toBe("character/chr_chef_r1.webp");
    expect(a.w).toBe(1258);
    expect(a.h).toBe(320);
    expect(a.frames).toEqual(NEW_FRAMES);
    expect(a.hue).toBe(28);
    expect(a.source.sheet).toBe("chr_chef#1");
    // Slots and base are carried over; the input is not mutated.
    expect(out.slots).toEqual(game(chef).slots);
    expect(out.base).toBe("https://cdn.example/library/");
    expect(chef).toEqual(before);
  });

  it("leaves entries for other files untouched", () => {
    const g = game(SKY_SHEPHERD_CHEF);
    const out = replaceRetiredFiles(g);
    expect(out.assets.chr_knight).toBe(OTHER);
    const plain: ResolvedAssets = { base: "", slots: { player: { asset: "chr_knight" } }, assets: { chr_knight: OTHER } };
    expect(replaceRetiredFiles(plain)).toBe(plain);
  });

  it("is idempotent", () => {
    const once = replaceRetiredFiles(game(SKY_SHEPHERD_CHEF));
    const twice = replaceRetiredFiles(once);
    expect(twice).toBe(once);
    expect(twice).toEqual(once);
  });

  it("maps no file to another retired file", () => {
    for (const r of Object.values(RETIRED_FILES)) expect(Object.keys(RETIRED_FILES)).not.toContain(r.file);
  });

  it("tolerates a bundle without assets", () => {
    const empty = { base: "", slots: {} } as unknown as ResolvedAssets;
    expect(replaceRetiredFiles(empty)).toBe(empty);
  });
});

import { readFileSync as readLibraryFile } from "node:fs";
import nodePath from "node:path";
import { fileURLToPath as toPath } from "node:url";

describe("the retired-file table against the library", () => {
  it("every replacement is the manifest's entry for a file the library holds, and the old file is no entry's file", () => {
    const library = nodePath.resolve(nodePath.dirname(toPath(import.meta.url)), "../../../../library");
    const manifest = JSON.parse(readLibraryFile(nodePath.join(library, "manifest.json"), "utf8")) as { assets: { file: string; w: number; h: number; frames: unknown }[] };
    for (const [old, entry] of Object.entries(RETIRED_FILES)) {
      const now = manifest.assets.find((a) => a.file === entry.file);
      expect(now, entry.file).toBeDefined();
      expect({ w: now!.w, h: now!.h, frames: now!.frames }).toEqual({ w: entry.w, h: entry.h, frames: entry.frames });
      expect(manifest.assets.some((a) => a.file === old), old).toBe(false);
      expect(() => readLibraryFile(nodePath.join(library, entry.file))).not.toThrow();
    }
  });
});

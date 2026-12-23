import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { blank, blit, crop, decode, encodePng, encodeWebp, trim, type Raster } from "@gen/assets/raster";
import { checkStateImage } from "./imageCheck";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../docs/feedback/streams/b-visuals/plan");

async function split(name: string): Promise<{ base: Uint8Array; pose: Uint8Array }> {
  const r = await decode(new Uint8Array(readFileSync(path.join(dir, `${name}-states.webp`))));
  const clearCol = (x: number) => {
    for (let y = 0; y < r.h; y++) if (r.data[(y * r.w + x) * 4 + 3]! > 8) return false;
    return true;
  };
  let x = 0;
  while (clearCol(x)) x++;
  let run = 0;
  for (; x < r.w; x++) {
    run = clearCol(x) ? run + 1 : 0;
    if (run >= 3) break;
  }
  const at = x - run + 1;
  const base = trim(crop(r, { x: 0, y: 0, w: at, h: r.h }), 2);
  const pose = trim(crop(r, { x: at, y: 0, w: r.w - at, h: r.h }));
  return { base: await encodeWebp(base, 84), pose: await encodePng(onCanvas(pose)) };
}

function onCanvas(img: Raster): Raster {
  const side = Math.round(Math.max(img.w, img.h) * 1.3);
  const out = blank(side, side);
  blit(out, img, Math.round((side - img.w) / 2), Math.round((side - img.h) / 2));
  return out;
}

function filled(w: number, h: number, alpha: (x: number, y: number) => number): Raster {
  const r = blank(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) r.data.set([120, 140, 90, alpha(x, y)], (y * w + x) * 4);
  return r;
}

describe("the stored run's three state images", () => {
  it("the paste pot's hurt pose, which grew arms and legs on a legless jar, is rejected as another body", async () => {
    const { base, pose } = await split("enemy_paste_pot");
    const v = await checkStateImage(pose, base);
    expect(v.rejected).toMatch(/another body/);
    expect(v.pose!.aspect / v.base!.aspect).toBeGreaterThan(0.9);
    expect(v.pose!.area / v.base!.area).toBeGreaterThan(0.7);
  });

  it.each(["player", "enemy_parcel_ram"])("%s: accepted", async (name) => {
    const { base, pose } = await split(name);
    const v = await checkStateImage(pose, base);
    expect(v.rejected).toBeUndefined();
  });
});

describe("pictures that are not a sprite", () => {
  it("an opaque picture (a backdrop, no transparency) is rejected", async () => {
    const { base } = await split("player");
    const v = await checkStateImage(await encodePng(filled(256, 256, () => 255)), base);
    expect(v.rejected).toMatch(/background is not transparent/);
  });

  it("an opaque rectangle behind the figure, with a clear margin, is rejected", async () => {
    const { base } = await split("player");
    const v = await checkStateImage(await encodePng(filled(256, 256, (x, y) => (x > 40 && x < 216 && y > 30 && y < 226 ? 255 : 0))), base);
    expect(v.rejected).toMatch(/background is not transparent|another/);
  });

  it("an empty picture is rejected", async () => {
    const { base } = await split("player");
    expect((await checkStateImage(await encodePng(filled(256, 256, () => 0)), base)).rejected).toMatch(/empty/);
    expect((await checkStateImage(await encodePng(filled(256, 256, (x, y) => (x === 100 && y < 20 ? 255 : 0))), base)).rejected).toMatch(/empty/);
  });

  it("the base sprite itself passes against itself", async () => {
    const { base } = await split("enemy_parcel_ram");
    const r = trim(await decode(base));
    expect((await checkStateImage(await encodePng(onCanvas(r)), base)).rejected).toBeUndefined();
  });
});

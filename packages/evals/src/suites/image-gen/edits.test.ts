import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { blank, blit, decode, encodePng, resize, type Raster } from "@gen/assets";
import { statePrompt } from "@gen/pipeline/visuals/stateImages";
import { EvalRun } from "../../record";
import { runSuite } from "../../runner";
import type { Roots } from "../../store";
import { findSubject } from "../../subjects";
import { EDITS, EDIT_VIEW, baseFile, earnedOf } from "./edits";
import { MIN_CHANGED_SHARE, measureEdit, productCheckPresent } from "./edit-measure";
import { suite } from "./index";
import { METRICS } from "./metrics";
import { syntheticEdit } from "./synthetic";

function scratch(): Roots {
  const results = mkdtempSync(path.join(tmpdir(), "evals-edit-"));
  return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
}

const fill = (img: Raster, x0: number, y0: number, w: number, h: number, rgb: [number, number, number]) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) img.data.set([...rgb, 255], (y * img.w + x) * 4);
};
const ellipse = (img: Raster, cx: number, cy: number, rx: number, ry: number, rgb: [number, number, number]) => {
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) img.data.set([...rgb, 255], (y * img.w + x) * 4);
};

/** A small hand-made figure: a head, a two-colour body and two legs, on a transparent ground. */
function figure(): Raster {
  // Colours sit inside their 3-bit bins, so the stand-in edit's small tint does not move them across a bin edge.
  const img = blank(90, 120);
  ellipse(img, 45, 18, 20, 16, [228, 180, 140]);
  fill(img, 20, 34, 50, 30, [164, 44, 44]);
  fill(img, 20, 64, 50, 26, [68, 76, 172]);
  fill(img, 22, 90, 16, 30, [100, 76, 44]);
  fill(img, 52, 90, 16, 30, [100, 76, 44]);
  return img;
}

/** `src` scaled by `k` and placed bottom-centre on a 1024 square (transparent unless `ground` is given). */
async function onCanvas(srcs: Raster[], k: number, ground?: [number, number, number]): Promise<Uint8Array> {
  const out = blank(1024, 1024);
  if (ground) fill(out, 0, 0, 1024, 1024, ground);
  const big = await Promise.all(srcs.map((s) => resize(s, s.w * k, s.h * k)));
  const total = big.reduce((s, b) => s + b.w, 0) + 80 * (big.length - 1);
  let x = Math.round((1024 - total) / 2);
  for (const b of big) {
    blit(out, b, x, 1024 - 60 - b.h);
    x += b.w + 80;
  }
  return encodePng(out);
}

describe("state-picture edit items", () => {
  it("leaves the nine sheet items' ids and inputs byte-identical", () => {
    const sheets = suite.items.slice(0, 9);
    const hash = createHash("sha256").update(sheets.map((i) => `${i.id}\n${i.input}\n`).join("")).digest("hex");
    expect(hash).toBe("3b413fb085cc9d85919f92298df2b2bef1d030cafdcb1fd45a5c086ed950515c");
  });

  it("has six edits, three bases in the two poses the product makes, each brief in the product's own prompt words", () => {
    expect(suite.items.slice(9).map((i) => i.id)).toEqual(["edit-hero-hurt", "edit-hero-tell", "edit-jar-hurt", "edit-jar-tell", "edit-wolf-hurt", "edit-wolf-tell"]);
    for (const e of EDITS) {
      const input = suite.items.find((i) => i.id === e.id)!.input;
      expect(input).toContain("The left picture is the input");
      expect(input).toContain(statePrompt(earnedOf(e), EDIT_VIEW));
      expect(input).toContain(e.base.assetId);
      expect(Buffer.from(baseFile(e.base).subarray(8, 12)).toString()).toBe("WEBP");
    }
    expect(METRICS.find((m) => m.id === "editsPassed")!.category).toBeUndefined();
    expect(METRICS.find((m) => m.id === "stateCheckPassed")!.category).toBeUndefined();
  });

  it("fails an edit that hands the input back unchanged", async () => {
    const base = await encodePng(figure());
    const m = await measureEdit(await onCanvas([figure()], 5), base);
    expect(m.metrics.changedShare!).toBeLessThan(MIN_CHANGED_SHARE);
    expect(m.problems).toEqual(["unchanged"]);
    expect(m.ok).toBe(false);
  });

  it("fails two figures and an opaque background", async () => {
    const base = await encodePng(figure());
    const two = await measureEdit(await onCanvas([figure(), figure()], 3), base);
    expect(two.metrics.spritesFound).toBe(2);
    expect(two.problems).toContain("figures");
    expect(two.ok).toBe(false);
    const opaque = await measureEdit(await onCanvas([figure()], 5, [240, 240, 240]), base);
    expect(opaque.metrics.backgroundOk).toBe(0);
    expect(opaque.problems).toContain("background");
    expect(opaque.ok).toBe(false);
  });

  it("passes a leaned, tinted copy (the dry run's stand-in edit), and the real fixtures too", async () => {
    const base = await encodePng(figure());
    const m = await measureEdit(await syntheticEdit(base), base);
    expect(m.problems).toEqual([]);
    expect(m.ok).toBe(true);
    expect(m.metrics.changedShare!).toBeGreaterThan(MIN_CHANGED_SHARE);
    expect(m.metrics.limbGain).toBe(0);
    for (const e of EDITS.filter((x) => x.frame === "hurt")) {
      const r = await measureEdit(await syntheticEdit(baseFile(e.base)), baseFile(e.base));
      expect(r.problems, e.id).toEqual([]);
    }
  });

  it("reports limbs a legless body grows, without failing it on that alone", async () => {
    const blob = blank(120, 100);
    ellipse(blob, 60, 50, 56, 46, [90, 160, 90]);
    const legs = blank(120, 130);
    ellipse(legs, 60, 50, 56, 46, [90, 160, 90]);
    for (const x of [22, 46, 70, 94]) fill(legs, x, 90, 5, 40, [90, 160, 90]);
    fill(legs, 0, 40, 4, 4, [90, 160, 90]);
    const m = await measureEdit(await onCanvas([legs], 5), await encodePng(blob));
    expect(m.metrics.limbGain!).toBeGreaterThanOrEqual(3);
    expect(m.metrics.solidityRatio!).toBeLessThan(0.95);
    expect(m.problems).not.toContain("limbs");
  });

  it("lets the product's check decide when it is given one", async () => {
    const base = await encodePng(figure());
    const good = await syntheticEdit(base);
    const rejected = await measureEdit(good, base, async () => ({ rejected: "another body: solidity 0.5 against the base's 0.8" }));
    expect(rejected).toMatchObject({ ok: false, independentOk: true, product: { passed: false } });
    expect(rejected.metrics.stateCheckPassed).toBe(0);
    expect(rejected.problems).toEqual(["product_body"]);
    const accepted = await measureEdit(good, base, async () => ({}));
    expect(accepted.ok).toBe(true);
    expect(accepted.metrics.stateCheckPassed).toBe(1);
    // The product's check does not look for an unchanged picture; the suite still fails it.
    const same = await measureEdit(await onCanvas([figure()], 5), base, async () => ({}));
    expect(same.ok).toBe(false);
  });
});

describe("state-picture edits, dry runs", () => {
  const opts = { dry: true, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234", reps: 1, items: EDITS.map((e) => e.id) };

  it("runs the six edits through the product's edit call and the same measures, identically twice", async () => {
    const roots = scratch();
    const a = await runSuite(suite, findSubject("gpt-image-2.6-sunburst"), { ...opts, roots });
    const b = await runSuite(suite, findSubject("gpt-image-2.6-sunburst"), { ...opts, roots: scratch(), date: "2026-12-15T09:00:00.000Z" });
    const strip = (s: string) => s.replace(/"(date|id)": "[^"]*"/g, "");
    expect(strip(readFileSync(a.file, "utf8"))).toBe(strip(readFileSync(b.file, "utf8")));
    const run = a.run;
    expect(EvalRun.parse(JSON.parse(readFileSync(a.file, "utf8")))).toEqual(run);
    expect(run.items.map((i) => i.item)).toEqual(EDITS.map((e) => e.id));
    expect(run.items.every((i) => i.ok && i.usd === 0)).toBe(true);
    expect(run.summary.editsPassed).toMatchObject({ mean: 1, n: 6 });
    expect(run.summary.checksPassed).toMatchObject({ mean: 1, n: 6 });
    for (const it of run.items) {
      expect(it.flags!.stateCheck).toBe(productCheckPresent() ? "product" : "independent");
      expect(it.metrics.changedShare!).toBeGreaterThan(MIN_CHANGED_SHARE);
      const bytes = readFileSync(path.join(roots.samples, "image-gen", "gpt-image-2.6-sunburst", `${it.item}-r1.webp`));
      expect(bytes.length).toBeLessThan(60_000);
      expect((await decode(bytes)).w).toBeLessThanOrEqual(512);
      expect(readFileSync(path.join(roots.raw, "image-gen", "gpt-image-2.6-sunburst", `${it.item}-r1`, "raw.png")).subarray(1, 4).toString()).toBe("PNG");
    }
  });
});

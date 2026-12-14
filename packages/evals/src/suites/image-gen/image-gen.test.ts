import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { blank, encodePng, type Raster, type SlicedSprite } from "@gen/assets";
import { EvalRun } from "../../record";
import { runSuite } from "../../runner";
import type { Roots } from "../../store";
import { findSubject } from "../../subjects";
import { BRIEFS } from "./briefs";
import { suite, priceImage } from "./index";
import { consistency, measureImage, problemName } from "./measure";
import { METRICS } from "./metrics";
import { libraryPalette, paletteDistance, poolStats, reduceColors, spriteStats } from "./palette";

function scratch(): Roots {
  const results = mkdtempSync(path.join(tmpdir(), "evals-image-"));
  return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
}

const box = (w: number, h: number, rgb: [number, number, number]): Raster => {
  const r = blank(w, h);
  for (let i = 0; i < w * h; i++) r.data.set([...rgb, 255], i * 4);
  return r;
};
const sprite = (x: number, y: number, w: number, h: number, rgb: [number, number, number] = [200, 80, 40]): SlicedSprite => ({ box: { x, y, w, h }, img: box(w, h, rgb), area: w * h });

describe("image-gen pieces", () => {
  it("has nine briefs, one per library category, with unique ids and one leaderboard entry per category", () => {
    expect(suite.items.slice(0, 9).map((i) => i.id)).toEqual(["character", "enemy", "boss", "vehicle", "props", "texture", "effects", "items", "backdrop"]);
    expect(new Set(BRIEFS.map((b) => b.kind)).size).toBe(9);
    expect(suite.items.every((i) => i.input.includes("Hand-painted storybook"))).toBe(true);
    const cats = METRICS.filter((m) => m.category).map((m) => `${m.category}:${m.id}`).sort();
    expect(cats).toEqual(["complexity:complexity", "cost:usdPerUsable", "speed_generation:generationSeconds", "validity:checksPassed"]);
    expect(new Set(METRICS.map((m) => m.id)).size).toBe(METRICS.length);
  });

  it("names the library's problems", () => {
    expect(problemName("count 5/9")).toBe("count");
    expect(problemName("cutoff #0 left")).toBe("cutoff");
    expect(problemName("opaque background (border 100%)")).toBe("background");
    expect(problemName("view heights 300/200/250/300/310 differ too much")).toBe("frame_heights");
    expect(problemName("walk heights 200/210 vs idle 320")).toBe("frame_heights");
    expect(problemName("seams x 1.97 y 2.05")).toBe("seam");
    expect(problemName("something new")).toBe("other");
  });

  it("prices from usage and says when the model has no list price", () => {
    const u = { input_tokens: 200, output_tokens: 1450, output_tokens_details: { image_tokens: 1450 } };
    expect(priceImage("gpt-image-2.6-sunburst", u).usd).toBeCloseTo(0.0445, 4);
    expect(priceImage("gpt-image-2.6-sunburst", u).source).toBe("list");
    expect(priceImage("gpt-image-2", u).source).toBe("fallback:gpt-image-2.6-sunburst");
    expect(priceImage("gpt-image-2.6-flare", {})).toEqual({ usd: 0.045, source: "list:per-image" });
  });

  it("scores identical frames as fully consistent and measures height, palette and foot-line spread", () => {
    const same = [sprite(0, 10, 20, 40), sprite(30, 10, 20, 40), sprite(60, 10, 20, 40)];
    expect(consistency(same, 3)).toEqual({ heightSpread: 0, framePaletteDistance: 0, footSpread: 0, frameConsistency: 1 });
    // Heights 40, 40, 20; third frame blue; its foot line 10 px higher (bottoms 50, 50, 40).
    const off = [sprite(0, 10, 20, 40), sprite(30, 10, 20, 40), sprite(60, 20, 20, 20, [40, 80, 200])];
    const c = consistency(off, 3);
    expect(c.heightSpread).toBe(0.5);
    expect(c.framePaletteDistance).toBeCloseTo(2 / 3, 10);
    expect(c.footSpread).toBe(10 / 40);
    expect(c.frameConsistency).toBeCloseTo(1 - (0.5 + 2 / 3 + 0.25) / 3, 10);
    // A jump frame is left out of the foot line; frames in different rows are not compared.
    expect(consistency(off, 3, (i) => i === 2).footSpread).toBe(0);
    expect(consistency(off, 1).footSpread).toBe(0);
  });

  it("measures palette distance against the committed library reference", () => {
    const ref = libraryPalette().kinds.prop!;
    expect(ref.n).toBeGreaterThan(10);
    expect(paletteDistance(ref, ref).distance).toBe(0);
    const red = poolStats([spriteStats(box(8, 8, [255, 0, 0]))]);
    expect(paletteDistance(red, ref).distance).toBeGreaterThan(0.4);
    expect(reduceColors([["#101010", "#111111", "#f0f0f0"], ["#121212"]], 1)).toEqual(["#111111"]);
  });

  it("fails an opaque picture on the library's checks and still measures it", async () => {
    const brief = BRIEFS.find((b) => b.id === "props")!;
    const m = await measureImage(await encodePng(box(256, 256, [90, 140, 60])), brief.job("x"), brief);
    expect(m.checksPassed).toBe(false);
    expect(m.usable).toBe(0);
    expect(m.metrics).toMatchObject({ checksPassed: 0, backgroundOk: 0, backgroundClean: 0, usablePerImage: 0 });
    expect(m.hard.map(problemName)).toContain("background");
    expect(m.preview.w).toBe(256);
  });
});

describe("image-gen dry runs", () => {
  const opts = { dry: true, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234", reps: 1 };

  it("runs every brief through the library's processing for an image model and saves small WebP samples", async () => {
    const roots = scratch();
    const { run, file } = await runSuite(suite, findSubject("gpt-image-2.6-flare"), { ...opts, roots, items: BRIEFS.map((b) => b.id) });
    expect(EvalRun.parse(JSON.parse(readFileSync(file, "utf8")))).toEqual(run);
    expect(run.items).toHaveLength(9);
    expect(run.items.every((i) => i.ok && i.usd === 0)).toBe(true);
    for (const it of run.items) {
      const b = BRIEFS.find((x) => x.id === it.item)!;
      expect(it.metrics.usablePerImage).toBe(b.expected);
      expect(it.metrics.complexity).toBeGreaterThan(0);
      expect(it.metrics.paletteDistance).toBeGreaterThan(0);
      expect(it.samples).toEqual([`/eval-samples/image-gen/gpt-image-2.6-flare/${it.item}-r1.webp`]);
      const bytes = readFileSync(path.join(roots.samples, "image-gen", "gpt-image-2.6-flare", `${it.item}-r1.webp`));
      expect(bytes.subarray(0, 4).toString()).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
      expect(bytes.length).toBeLessThan(60_000);
      expect(readFileSync(path.join(roots.raw, "image-gen", "gpt-image-2.6-flare", `${it.item}-r1`, "raw.png")).length).toBeGreaterThan(0);
    }
    const veh = run.items.find((i) => i.item === "vehicle")!;
    expect(veh.metrics.frameConsistency).toBe(1);
    expect(run.items.find((i) => i.item === "texture")!.metrics.seamOk).toBe(1);
    expect(run.summary.checksPassed).toMatchObject({ mean: 1, min: 1, max: 1, n: 9 });
  });

  it("gives identical results twice and runs another image model", async () => {
    const a = await runSuite(suite, findSubject("gpt-image-2"), { ...opts, roots: scratch(), items: ["character", "texture", "items"] });
    const b = await runSuite(suite, findSubject("gpt-image-2"), { ...opts, roots: scratch(), items: ["character", "texture", "items"], date: "2026-12-15T09:00:00.000Z" });
    const strip = (s: string) => s.replace(/"(date|id)": "[^"]*"/g, "");
    expect(strip(readFileSync(a.file, "utf8"))).toBe(strip(readFileSync(b.file, "utf8")));
    expect(a.run.subject.id).toBe("gpt-image-2");
    expect(a.run.usdEstimated).toBe(true);
    expect(a.run.items.every((i) => i.ok)).toBe(true);
  });

  it("refuses a text model", async () => {
    await expect(runSuite(suite, findSubject("gpt-6.2-sol"), { ...opts, roots: scratch() })).rejects.toThrow(/measures image/);
  });
});

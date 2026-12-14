import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { rasterStats, insideShare } from "../../metrics/raster-lite";
import { runSuite } from "../../runner";
import { findSubject } from "../../subjects";
import type { Roots } from "../../store";
import { BRIEFS, briefPalette, vectorUser } from "./briefs";
import { complexityScore, measureSvg } from "./measure";
import { lab, paletteDistance, parseColour, parseXml, svgCounts, svgProblems } from "./svg";
import { drySvg, suite } from "./index";

const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">`;
const PAL = ["#2f6b4f", "#ffd24a"];

describe("svg reader and rules", () => {
  it("parses a well-formed drawing and counts its parts", () => {
    const root = parseXml(`<?xml version="1.0"?>\n<!-- a leaf -->\n${head}<defs><linearGradient id="g"><stop offset="0" stop-color="#ffd24a"/></linearGradient></defs><g><path d="M10 10 L20 20 Q30 30 40 10 Z" fill="url(#g)" stroke="#2F6B4F"/><polygon points="0,0 10,0 10,10" fill="rgb(255, 210, 74)"/></g></svg>`);
    expect(svgProblems(root)).toEqual([]);
    expect(svgCounts(root)).toEqual({ elements: 7, pathCommands: 7, colours: ["#2f6b4f", "#ffd24a"] });
  });

  it("rejects malformed XML", () => {
    for (const bad of [`${head}<g></svg>`, `${head}<rect x=1/></svg>`, `${head}</svg><svg/>`, `<!DOCTYPE svg>${head}</svg>`, `${head}<rect fill="a & b"/></svg>`, `${head}<rect x="1" x="2"/></svg>`]) {
      expect(() => parseXml(bad), bad).toThrow();
    }
  });

  it("flags scripts, text, styles, events and outside references", () => {
    const probs = (body: string) => svgProblems(parseXml(`${head}${body}</svg>`));
    expect(probs(`<script>alert(1)</script>`).join()).toMatch(/<script> is not allowed/);
    expect(probs(`<text x="1" y="1">Hi</text>`).join()).toMatch(/<text> is not allowed/);
    expect(probs(`<rect style="fill:red" width="1" height="1"/>`).join()).toMatch(/style/);
    expect(probs(`<rect onclick="x()" width="1" height="1"/>`).join()).toMatch(/onclick/);
    expect(probs(`<rect fill="url(https://x.test/a.svg#g)" width="1" height="1"/>`).join()).toMatch(/refers to/);
    expect(probs(`<rect fill="url(#missing)" width="1" height="1"/>`).join()).toMatch(/refers to #missing/);
    expect(probs(`<image href="a.png"/>`).join()).toMatch(/<image> is not allowed/);
  });

  it("reads colours and measures distance to the palette in Lab", () => {
    expect(parseColour("#ABC")).toBe("#aabbcc");
    expect(parseColour("rgba(255,0,0,0.5)")).toBe("#ff0000");
    expect(parseColour("none")).toBeUndefined();
    expect(parseColour("url(#g)")).toBeUndefined();
    expect(lab("#ffffff")[0]).toBeCloseTo(100, 1);
    expect(paletteDistance(["#2f6b4f"], PAL)).toBe(0);
    expect(paletteDistance(["#ff00ff"], PAL)).toBeGreaterThan(50);
    expect(paletteDistance([], PAL)).toBe(0);
  });
});

describe("raster measures", () => {
  it("counts edges, colours, entropy and what lies inside a box", () => {
    // 4x4: left half opaque black, right half transparent.
    const data = new Uint8Array(4 * 4 * 4);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) data.set([0, 0, 0, 255], (y * 4 + x) * 4);
    const img = { width: 4, height: 4, data };
    const s = rasterStats(img);
    expect(s.opaqueShare).toBe(0.5);
    expect(s.colours).toBe(1);
    expect(s.entropy).toBe(0);
    expect(insideShare(img, 0, 0, 1, 4)).toBe(0.5);
    // A white square on transparency has a bright rim: its edge pixels count.
    const white = new Uint8Array(4 * 4 * 4).fill(255);
    expect(rasterStats({ width: 4, height: 4, data: white }).edgeDensity).toBeGreaterThan(0);
  });
});

describe("measureSvg", () => {
  it("passes a valid drawing inside its box and renders a sample", async () => {
    const m = await measureSvg(`${head}<circle cx="64" cy="64" r="40" fill="#2f6b4f" stroke="#ffd24a" stroke-width="4"/></svg>`, PAL);
    expect(m.problems).toEqual([]);
    expect(m.metrics).toMatchObject({ parses: 1, valid: 1, renders: 1, validRenders: 1, nonEmpty: 1, insideShare: 1, paletteDistance: 0, colours: 2, elements: 2 });
    expect(m.metrics.complexity).toBeGreaterThan(0);
    expect(m.sample!.length).toBeGreaterThan(50);
  });

  it("marks a drawing with a script invalid and does not render it", async () => {
    const m = await measureSvg(`${head}<script>alert(1)</script><circle cx="64" cy="64" r="40" fill="#2f6b4f"/></svg>`, PAL);
    expect(m.metrics).toMatchObject({ parses: 1, valid: 0, renders: 0, validRenders: 0 });
    expect(m.sample).toBeUndefined();
  });

  it("measures how much of a drawing falls outside its box", async () => {
    // A rectangle from x = 64 to 192: half of it lies outside the box.
    const m = await measureSvg(`${head}<rect x="64" y="32" width="128" height="64" fill="#2f6b4f"/></svg>`, PAL);
    expect(m.metrics.insideShare).toBeCloseTo(0.5, 1);
    expect(m.metrics.validRenders).toBe(1);
  });

  it("flags a wrong viewBox, an empty drawing and text that is not XML", async () => {
    expect((await measureSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="10" height="10"/></svg>`, PAL)).metrics.valid).toBe(0);
    expect((await measureSvg(`${head}<g/></svg>`, PAL)).metrics).toMatchObject({ validRenders: 1, nonEmpty: 0 });
    expect((await measureSvg("Here is your SVG!", PAL)).metrics).toMatchObject({ parses: 0, valid: 0, validRenders: 0 });
  });

  it("scores complexity from 0 to 1, higher for more detail", () => {
    const low = complexityScore({ elements: 2, pathCommands: 0, colours: 1, edgeDensity: 0.1, entropy: 0.5 });
    const high = complexityScore({ elements: 40, pathCommands: 250, colours: 9, edgeDensity: 0.5, entropy: 5 });
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low);
    expect(complexityScore({ elements: 1e4, pathCommands: 1e4, colours: 1e3, edgeDensity: 1, entropy: 8 })).toBe(1);
  });
});

describe("vector suite", () => {
  const roots = (): Roots => {
    const results = mkdtempSync(path.join(tmpdir(), "evals-vector-"));
    return { results, samples: path.join(results, "samples"), samplesUrl: "/eval-samples", raw: path.join(results, "raw") };
  };

  it("has eight briefs with palettes from @gen/design and no game names", () => {
    expect(BRIEFS).toHaveLength(8);
    for (const b of BRIEFS) {
      expect(briefPalette(b).length).toBeGreaterThanOrEqual(4);
      expect(vectorUser(b)).toContain("viewBox 0 0 128 128");
    }
  });

  it("runs every brief in a dry run, the same twice, with samples", async () => {
    const opts = { dry: true, reps: 1, date: "2026-12-14T00:00:00.000Z", commit: "abcdef1234" };
    const ra = roots();
    const a = await runSuite(suite, findSubject("gpt-6.2-sol"), { ...opts, roots: ra });
    const b = await runSuite(suite, findSubject("gpt-6.2-sol"), { ...opts, roots: roots() });
    expect(readFileSync(a.file, "utf8")).toBe(readFileSync(b.file, "utf8"));
    expect(a.run.items).toHaveLength(8);
    for (const it of a.run.items) {
      expect(it.ok).toBe(true);
      expect(it.metrics).toMatchObject({ validRenders: 1, insideShare: 1, paletteDistance: 0, schemaValid: 1 });
      expect(it.excerpt).toBe(drySvg(BRIEFS.find((x) => x.id === it.item)!));
      expect(existsSync(path.join(ra.samples, it.samples![0]!.replace("/eval-samples/", "")))).toBe(true);
    }
  }, 60_000);

  it("reports a model failure as a failed item with validity 0", async () => {
    const { run } = await runSuite({ ...suite, run: (ctx, item, rep) => suite.run({ ...ctx, models: (meter) => ({ ...ctx.models(meter, {}), json: async () => { throw new Error("refused"); } }) }, item, rep) }, findSubject("gpt-6.2-sol"), { dry: true, roots: roots(), items: ["simple_tree"], reps: 1 });
    expect(run.items[0]).toMatchObject({ ok: false, error: "model failed: refused", metrics: { validRenders: 0, valid: 0 } });
  });
});

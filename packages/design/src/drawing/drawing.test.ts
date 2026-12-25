import { describe, expect, it } from "vitest";
import { Drawing, SCAR_KINDS, type ArtFamily, type GameSpec, type ScarKind } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { DRAWING_EXAMPLE, DRAWING_GUIDE, SCAR_PIECES, coverSvg, drawFallback, drawingIssues, hasDrawnCover, iconSvg, portraitSvg } from "./index";

const FAMILIES: ArtFamily[] = ["grit", "ink", "minimal"];
const drawn = (spec: GameSpec, family: ArtFamily): GameSpec => ({ ...spec, look: { ...spec.look, art: { family } } }) as GameSpec;

function refs(spec: GameSpec): string[] {
  return [
    "player", ...spec.npcs.map((n) => `npc:${n.id}`), ...spec.enemies.map((e) => `enemy:${e.id}`), ...spec.bosses.map((b) => `boss:${b.id}`), ...spec.items.map((i) => `item:${i.id}`),
    ...spec.weapons.flatMap((w) => [`weapon:${w.id}`, `proj:${w.id}`]), ...spec.objects.map((o) => `object:${o.id}`), ...(spec.vehicles ?? []).flatMap((v) => [`vehicle:${v.id}`, `vehicle:${v.id}#top`, `vehicle:${v.id}#wreck`]),
    ...spec.regions.flatMap((r) => ["tall", "bush", "rock", "small", "light", "structure", "container", "sign", "furniture", "hanging", "water"].flatMap((c) => [`prop:${r.biome}:${c}`, `prop:${r.biome}:${c}:room`])),
    ...spec.regions.flatMap((r) => r.landmarks.map((l) => `landmark:${l.id}`)),
  ];
}

const scarRefs = (Object.keys(SCAR_KINDS) as ScarKind[]).flatMap((k) => ["house", "tree", ...SCAR_PIECES[k].flat, ...SCAR_PIECES[k].upright].map((p) => `scar:${k}:${p}`));

describe("drawings made by code", () => {
  for (const [name, base] of Object.entries(FIXTURES)) for (const family of FAMILIES) {
    it(`${name} in ${family}: every drawing is valid, inside its own rules and the same each time`, () => {
      const spec = drawn(base, family), wrong: string[] = [];
      for (const ref of [...refs(spec), ...scarRefs]) {
        const d = drawFallback(ref, spec);
        if (!d) {
          if (!ref.startsWith("proj:")) wrong.push(`${ref}: nothing drawn`);
          continue;
        }
        const read = Drawing.safeParse(d);
        if (!read.success) wrong.push(`${ref}: ${read.error.issues.slice(0, 2).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
        expect(JSON.stringify(drawFallback(ref, spec))).toBe(JSON.stringify(d));
      }
      expect(wrong).toEqual([]);
    });
  }

  it("two people in one game do not look alike", () => {
    const spec = drawn(FIXTURES.side_emberwake!, "grit");
    const all = spec.npcs.map((n) => JSON.stringify(drawFallback(`npc:${n.id}`, spec)));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("the check for drawings a model wrote", () => {
  it("passes the worked example, which the guide shows", () => {
    expect(drawingIssues(DRAWING_EXAMPLE)).toEqual([]);
    expect(DRAWING_GUIDE).toContain(JSON.stringify(DRAWING_EXAMPLE).slice(0, 60));
  });

  it("names what is wrong with a bad one", () => {
    const bad = structuredClone(DRAWING_EXAMPLE);
    bad.parts = bad.parts.filter((p) => p.id !== "head");
    expect(drawingIssues(bad).join(" ")).toContain("head");
    expect(drawingIssues({ v: 1 }).length).toBeGreaterThan(0);
    const floating = structuredClone(DRAWING_EXAMPLE);
    floating.parts = floating.parts.filter((p) => !p.id.startsWith("leg"));
    expect(drawingIssues(floating).join(" ")).toMatch(/lowest point|needs these parts/);
  });
});

describe("covers, portraits and icons", () => {
  const plain = FIXTURES.top_lanternfox!;
  it("exist only for a drawn game", () => {
    expect(hasDrawnCover(plain)).toBe(false);
    expect(hasDrawnCover(drawn(plain, "ink"))).toBe(true);
  });

  for (const family of FAMILIES) it(`${family}: one SVG document, the same each time, with the title escaped`, () => {
    const spec = drawn({ ...plain, meta: { ...plain.meta, title: `Salt & "Ash" <1>` } } as GameSpec, family);
    const svg = coverSvg(spec);
    expect(svg).toBe(coverSvg(spec));
    expect(svg).toMatch(/^<svg[^>]*xmlns=/);
    expect(svg.match(/<svg/g)).toHaveLength(1);
    expect(svg).toMatch(/&amp;/i);
    expect(svg).not.toMatch(/<1>|https?:\/\/(?!www\.w3\.org)|NaN|undefined/);
    for (const other of [portraitSvg(spec, "player"), iconSvg(spec, `item:${spec.items[0]!.id}`)]) expect(other).toMatch(/^<svg/);
  });
});

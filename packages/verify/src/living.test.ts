import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { livingSpec } from "./living";
import { hasSource, unkeptPromiseHits } from "./promises";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url), "utf8")).spec);

describe("what the player can bring about (#300)", () => {
  it("a gift behind a line nobody ever says is no source: the Cat Bell of the stored game", () => {
    const s = stored();
    expect(hasSource(s, "cat_bell")).toBe(true);
    expect(hasSource(livingSpec(s), "cat_bell")).toBe(false);
    const hits = unkeptPromiseHits(s).filter((h) => h.names.includes("Cat Bell"));
    expect(hits.some((h) => h.text.includes("Use the Cat Bell to fetch pickups"))).toBe(true);
  });

  it("the same gift is a source once her first lines can be reached", () => {
    const s = stored();
    const d = s.dialogues.find((x) => x.id === "tia_talk")!;
    d.starts = d.starts.filter((x) => x.node !== "tia_done");
    expect(hasSource(livingSpec(s), "cat_bell")).toBe(true);
    expect(unkeptPromiseHits(s).filter((h) => h.names.includes("Cat Bell"))).toEqual([]);
  });

  it("the reference games lose nothing", () => {
    for (const [name, raw] of Object.entries(REGIONAL_FIXTURES)) {
      const s = parseSpec(raw);
      const l = livingSpec(s);
      expect(l.rules.map((r) => r.id), name).toEqual(s.rules.map((r) => r.id));
      expect(l.dialogues.map((d) => d.id), name).toEqual(s.dialogues.map((d) => d.id));
    }
    const open = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    expect(livingSpec(open)).toBe(open);
  });
});

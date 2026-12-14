/**
 * The change list is complete (cover.ts): for each stored live edit of the study of 2026-12-14-b (v1 to v2 and v2
 * to v3 of Tick Tock Climb, Fog and Rye and Straw Sentinel), the list built fresh from the two bundles leaves no
 * differing path silent, and the changes the old build never said (#204, #205, #206) now have a line.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { capChangeLines, parseSpec, REVISION_LIMITS, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { diffSpecs } from "./diff";
import { changesOf, coverLines, silentPaths } from "./cover";

const DATA = new URL("../../../../docs/study/2026-12-14-b/data/", import.meta.url).pathname;
interface Stored { spec: GameSpec; balance: Record<string, number> }
const load = (game: string, file: string): Stored => {
  const b = JSON.parse(readFileSync(`${DATA}${game}/${file}`, "utf8"));
  return { spec: parseSpec(b.spec), balance: b.balance ?? {} };
};
const EDITS = ["clockwork-mouse", "cannery-row", "pumpkin-watch"].flatMap((g) => {
  const vs = ["bundle.json", "bundle-v2.json", "bundle-v3.json"].filter((f) => existsSync(`${DATA}${g}/${f}`));
  return vs.slice(1).map((v, i) => ({ game: g, from: vs[i]!, to: v }));
});
const listFor = (a: Stored, b: Stored) => {
  const o = { balanceBefore: a.balance, balanceAfter: b.balance };
  const own = diffSpecs(a.spec, b.spec);
  return { own, extra: coverLines(a.spec, b.spec, own, o), o };
};

describe("every stored edit's change list covers every differing path", () => {
  it("finds the five stored edits", () => expect(EDITS.length).toBe(5));
  for (const e of EDITS) {
    it(`${e.game} ${e.from} -> ${e.to}`, () => {
      const a = load(e.game, e.from);
      const b = load(e.game, e.to);
      const { own, extra, o } = listFor(a, b);
      expect(changesOf(a.spec, b.spec, o).length).toBeGreaterThan(0);
      expect(silentPaths(a.spec, b.spec, [...own, ...extra], o)).toEqual([]);
      // Directions, counts and names, never figures.
      for (const l of extra) expect(l).not.toMatch(/\d+\.\d|x\d|%/);
    });
  }
});

describe("the silent changes of the study now have a line", () => {
  it("Tick Tock Climb v2: hazards in the old rooms and the owl's and beetles' lower damage (#204, #205)", () => {
    const { own, extra } = listFor(load("clockwork-mouse", "bundle.json"), load("clockwork-mouse", "bundle-v2.json"));
    expect(own).toEqual(["Added 2 places: Escapement Hall and the Mainspring Loft."]);
    expect(extra).toContain("The Brass Owl: damage lower.");
    expect(extra).toContain("The Tick Beetle: damage lower.");
    expect(extra.find((l) => /Gear Works: .*hazard.*added/.test(l))).toBeTruthy();
    expect(extra.find((l) => /^Pendulum Shaft: 2 hazards and 2 platforms added\.$/.test(l))).toBeTruthy();
  });

  it("Tick Tock Climb v3: 'easier' does not hide the owl's higher damage multiplier (#206)", () => {
    const { own, extra } = listFor(load("clockwork-mouse", "bundle-v2.json"), load("clockwork-mouse", "bundle-v3.json"));
    expect(own).toContain("The Brass Owl is easier to beat.");
    expect(extra).toEqual(["The Brass Owl: damage higher."]);
  });

  it("Straw Sentinel v3: the pumpkins added to the Pumpkin Patch are named", () => {
    const { extra } = listFor(load("pumpkin-watch", "bundle-v2.json"), load("pumpkin-watch", "bundle-v3.json"));
    expect(extra).toEqual(["Pumpkin Patch: 3 objects added."]);
  });

  it("Fog and Rye v2: what the old lines said covers it, so nothing generic is added", () => {
    const { extra } = listFor(load("cannery-row", "bundle.json"), load("cannery-row", "bundle-v2.json"));
    expect(extra).toEqual([]);
  });

  it("an unknown kind of change still gets a line naming the thing and the direction", () => {
    const before = FIXTURES.side_emberwake!;
    const after = structuredClone(before) as GameSpec;
    const it0 = after.items.find((i) => i.n > 0) ?? after.items[0]!;
    it0.n = it0.n + 5;
    const lines = coverLines(before, after, diffSpecs(before, after));
    expect(silentPaths(before, after, [...diffSpecs(before, after), ...lines])).toEqual([]);
    expect(lines.join(" ")).toContain(it0.name);
    expect(lines.join(" ")).not.toMatch(/\d/);
  });
});

describe("the cap says how many changes it left out (#203)", () => {
  it("keeps short lists and counts the rest in the last line", () => {
    const max = REVISION_LIMITS.changeLines;
    expect(capChangeLines(["A.", "B.", "A."])).toEqual(["A.", "B."]);
    const many = Array.from({ length: max + 3 }, (_, i) => `Line ${String.fromCharCode(65 + i)}.`);
    const capped = capChangeLines(many);
    expect(capped.length).toBe(max);
    expect(capped[max - 1]).toBe("And 4 more changes.");
    expect(capChangeLines(capped)).toEqual(capped);
    expect(capChangeLines(["x".repeat(400)])[0]!.length).toBeLessThanOrEqual(REVISION_LIMITS.changeChars);
  });
});

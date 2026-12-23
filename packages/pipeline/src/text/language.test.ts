import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { TEXT_LIMITS, overLimit, type GameSpec } from "@gen/spec";
import { keepStrongLanguage } from "./language";
import { written } from "./written.testkit";

const LONG = "Well. The watch sent the small one. Nobody has come down from the top in weeks. Damn this cold, it bites to the bone.";

function pair(style: "lean" | "bare" | null): { before: GameSpec; after: GameSpec; at: [number, number] } {
  const base = style ? written(FIXTURES.side_emberwake!, style) : structuredClone(FIXTURES.side_emberwake!);
  const d = base.dialogues.findIndex((x) => x.nodes.some((n) => n.who !== "player"));
  const n = base.dialogues[d]!.nodes.findIndex((x) => x.who !== "player");
  const before = structuredClone(base);
  before.dialogues[d]!.nodes[n]!.text = LONG;
  const after = structuredClone(base);
  after.dialogues[d]!.nodes[n]!.text = "Well. The watch sent the small one.";
  return { before, after, at: [d, n] };
}

describe("strong language a creator confirmed", () => {
  for (const density of ["lean", "bare"] as const) {
    it(`${density}: the line keeps it inside its limit`, () => {
      const { before, after } = pair(density);
      const fixes = Object.values(keepStrongLanguage(before, after));
      expect(fixes).toHaveLength(1);
      expect(fixes[0]).toMatch(/Damn this cold, it bites to the bone\.$/);
      expect(overLimit(fixes[0]!, TEXT_LIMITS[density].byKind.dialogue)).toBeNull();
    });
  }

  it("lean: the shortest sentence goes first", () => {
    const { before, after } = pair("lean");
    expect(Object.values(keepStrongLanguage(before, after))).toEqual(["The watch sent the small one. Damn this cold, it bites to the bone."]);
  });

  it("a stored game keeps the line as it was built before", () => {
    const { before, after } = pair(null);
    expect(Object.values(keepStrongLanguage(before, after))).toEqual(["Well. The watch sent the small one. Damn this cold, it bites to the bone."]);
  });
});

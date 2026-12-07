import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { goneNames, staleNameIssues, staticCheck } from "@gen/verify";
import { bareRegionsFix, layoutFix, openFix, spineFix, trimFix, weaponFix } from "./fixes";
import { mergeSection } from "./repair";
import { dropStale, refreshText } from "../text/stale";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;
const errors = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");

describe("repair replies merge by id", () => {
  it("keeps the entries a reply leaves out", () => {
    const cur = { regions: [{ id: "a", n: 1 }, { id: "b", n: 1 }, { id: "c", n: 1 }], start: "a" };
    const out = mergeSection(cur, { regions: [{ id: "b", n: 2 }, { id: "d", n: 1 }], start: "b" });
    expect(out.regions).toEqual([{ id: "a", n: 1 }, { id: "b", n: 2 }, { id: "c", n: 1 }, { id: "d", n: 1 }]);
    expect(out.start).toBe("b");
  });
  it("merges encounter entries by boss and region", () => {
    const cur = { bosses: [{ boss: "x", p: 1 }, { boss: "y", p: 1 }] };
    expect(mergeSection(cur, { bosses: [{ boss: "y", p: 3 }] }).bosses).toEqual([{ boss: "x", p: 1 }, { boss: "y", p: 3 }]);
  });
  it("replaces arrays without ids and plain fields", () => {
    expect(mergeSection({ intro: ["a", "b"] }, { intro: ["c"] }).intro).toEqual(["c"]);
  });
});

describe("simplification ladder", () => {
  for (const [name, spec] of [["side", side], ["top", top]] as const) {
    it(`${name}: every step keeps a valid game with its start and final boss`, () => {
      let s = spec;
      for (const f of [trimFix, openFix, layoutFix, bareRegionsFix(spec.regions.map((r) => r.id)), spineFix(false)]) {
        s = f.apply(s).spec;
        expect(() => parseSpec(s)).not.toThrow();
        expect(errors(s)).toEqual([]);
      }
      expect(s.start).toBe(spec.start);
      const boss = spec.regions[spec.regions.length - 1]!.boss;
      if (boss) expect(s.regions.some((r) => r.boss === boss)).toBe(true);
      expect(s.regions.length).toBeLessThanOrEqual(2);
      expect(s.regions.flatMap((r) => r.connections).some((c) => c.gate)).toBe(false);
      const single = spineFix(true).apply(s).spec;
      expect(single.regions.length).toBe(1);
      expect(errors(single)).toEqual([]);
    });
  }

  it("cutting the middle regions re-tiers the survivors: no cliff from the start to the final region (#19)", () => {
    // Emberwake runs 2, 5, 7; with the middle cut the summit would stand 5 above the pinewood.
    const s = clone(side);
    expect(s.regions.map((r) => r.difficulty)).toEqual([2, 5, 7]);
    const out = spineFix(false).apply(s);
    expect(out.spec.regions.map((r) => [r.id, r.difficulty])).toEqual([["pinewood", 2], ["summit", 5]]);
    expect(out.changes[0]).toMatch(/re-tiered: summit difficulty 7 -> 5/);
    expect(errors(out.spec)).toEqual([]);
  });

  it("trim keeps the main quest and cuts side quests and optional beats", () => {
    const out = trimFix.apply(side).spec;
    expect(out.quests.every((q) => q.main || q.id === out.win.ref)).toBe(true);
    expect(out.regions.flatMap((r) => r.beats).some((b) => ["secret", "maze", "ambush"].includes(b.beat) && !b.ref)).toBe(false);
  });

  it("layouts become the simplest kind", () => {
    const s = clone(side);
    s.regions[0]!.layout = "side_hub";
    expect(layoutFix.apply(s).spec.regions[0]!.layout).toBe("side_linear");
  });

  it("gives a player who must fight a weapon that hurts", () => {
    const s = clone(side);
    s.weapons.find((w) => w.id === s.player.primary)!.kind = "none";
    s.player.secondary = "";
    expect(staticCheck(s).issues.some((i) => i.code === "player.cannot_damage")).toBe(true);
    const out = weaponFix.apply(s).spec;
    expect(staticCheck(out).issues.some((i) => i.code === "player.cannot_damage")).toBe(false);
  });
});

describe("text after structural repair", () => {
  // The live case: a four-region adventure cut down to one region kept its intro, win text and dialogue.
  const cut = () => {
    const authored = clone(top);
    const final = spineFix(true).apply(authored).spec;
    return { authored, final };
  };

  it("finds the names of removed regions, bosses and people", () => {
    const { authored, final } = cut();
    const gone = goneNames(authored, final);
    const removed = authored.regions.filter((r) => !final.regions.some((x) => x.id === r.id)).map((r) => r.name);
    expect(removed.length).toBeGreaterThan(0);
    for (const n of removed) expect(gone).toContain(n);
  });

  it("flags every readable line naming a removed thing as text.stale_name", () => {
    const { authored, final } = cut();
    const gone = goneNames(authored, final);
    const r0 = gone[0]!;
    final.text.intro = [`Start in ${r0}.`, ...final.text.intro];
    final.win.text = `You saved ${r0}.`;
    const issues = staleNameIssues(final, gone);
    expect(issues.map((i) => i.path)).toEqual(expect.arrayContaining(["text.intro[0]", "win.text"]));
    expect(issues.every((i) => i.code === "text.stale_name" && i.severity === "error")).toBe(true);
  });

  it("rewrites them from the final game, leaving none", () => {
    const { authored, final } = cut();
    const gone = goneNames(authored, final);
    final.text.intro = [`Defeat the boss in ${gone[0]}.`, `Start in ${gone[1] ?? gone[0]}. Then look around.`];
    final.win.text = `You saved ${gone[0]}.`;
    final.meta.tagline = `Travel to ${gone[0]}.`;
    const res = refreshText(final, authored);
    expect(res.left).toEqual([]);
    expect(staleNameIssues(final, gone)).toEqual([]);
    expect(final.text.intro.length).toBeGreaterThan(0);
    expect(final.text.intro.join(" ")).toContain("Then look around.");
    expect(final.win.text).not.toContain(gone[0]!);
    expect(() => parseSpec(final)).not.toThrow();
  });

  it("rebuilds the opening and the ending when the main quest was rebuilt", () => {
    const { authored, final } = cut();
    final.text.intro = ["Bring every lost page to the shelf.", "Then wait."];
    refreshText(final, authored, { restructured: true });
    expect(final.text.intro.join(" ")).not.toContain("lost page");
    expect(final.text.intro.length).toBeGreaterThan(0);
    expect(final.win.text).toMatch(/^You (defeated|did it)/);
  });

  it("drops only the sentences that name removed things", () => {
    expect(dropStale("Go to Gull Harbor. Bring a lamp.", ["Gull Harbor"])).toBe("Bring a lamp.");
    expect(dropStale("Visit the gull harbor now", ["Gull Harbor"])).toBe("");
  });

  it("leaves text alone when nothing was removed", () => {
    const s = clone(side);
    const before = JSON.stringify(s.text);
    const res = refreshText(s, clone(side));
    expect(res.gone).toEqual([]);
    expect(JSON.stringify(s.text)).toBe(before);
  });
});

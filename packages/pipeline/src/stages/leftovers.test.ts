/**
 * Dead parts a cut leaves (#96), on the two shipped study games that show them and on a fixture
 * cut by the spine: every enemy placed or removed, no key to nothing, no item without a source
 * and a use, no dark place without light, no line naming a cut quest.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { goneNames, staticCheck } from "@gen/verify";
import { usedEnemies } from "@gen/verify/structure";
import { spineFix } from "./fixes";
import { tidyAfterCut } from "./tidy";
import { tidyLeftovers } from "./leftovers";
import { deadLocks } from "./locks";

const bundle = (slug: string): GameSpec => {
  const j = JSON.parse(readFileSync(fileURLToPath(new URL(`../../../../docs/study/2026-12-14/bundles/${slug}.json`, import.meta.url)), "utf8"));
  return parseSpec(j.spec ?? j);
};
const codes = (s: GameSpec) => staticCheck(s).issues.filter((i) => !i.fixed).map((i) => i.code);

describe("leftovers of a cut (#96)", () => {
  it("Tick Tock Climb: the beetles placed nowhere and the unobtainable Brass Wings go", () => {
    const s = bundle("clockwork-mouse");
    expect(codes(s).filter((c) => c === "enemy.unused").length).toBe(2);
    const out = tidyLeftovers(s).spec;
    expect(codes(out)).not.toContain("enemy.unused");
    expect(out.items.some((i) => i.id === "brass_wings")).toBe(false);
    expect(staticCheck(out).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail").length)
      .toBeLessThanOrEqual(staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail").length);
  });

  it("Pearls in the Snow: the Cellar Key to nothing goes, and the cellar is no longer dark without its lantern", () => {
    const s = bundle("hotel-heron");
    expect(codes(s)).toContain("item.key_unused");
    expect(s.regions.find((r) => r.id === "cold_cellar")!.lighting).toBe("dark");
    const out = tidyLeftovers(deadLocks(s).spec).spec;
    expect(codes(out)).not.toContain("item.key_unused");
    expect(codes(out)).not.toContain("item.unobtainable");
    expect(out.regions.find((r) => r.id === "cold_cellar")!.lighting).not.toBe("dark");
    expect(out.regions.flatMap((r) => r.beats).some((b) => b.beat === "teach" && b.ref === "light")).toBe(false);
  });

  it("after the spine and its tidy, every enemy is placed or removed", () => {
    for (const fx of [FIXTURES.side_emberwake!, FIXTURES.top_lanternfox!]) {
      const s = structuredClone(fx);
      const out = tidyAfterCut(s, spineFix(false).apply(s).spec).spec;
      const used = usedEnemies(out);
      for (const e of out.enemies) expect(used.has(e.id), e.id).toBe(true);
    }
  });

  it("a cut quest's title counts as a removed name, so lines naming it are refreshed", () => {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    const side = s.quests.find((q) => q.title.length >= 4)!;
    const cut = { ...s, quests: s.quests.filter((q) => q !== side) };
    expect(goneNames(s, cut)).toContain(side.title);
  });

  it("changes nothing in a game that lost nothing", () => {
    for (const fx of [FIXTURES.side_emberwake!, FIXTURES.top_lanternfox!]) expect(tidyLeftovers(fx, fx).changes).toEqual([]);
  });
});

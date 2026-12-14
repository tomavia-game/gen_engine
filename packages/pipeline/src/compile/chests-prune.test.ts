/**
 * A cut must never leave a chest that holds nothing (#98 review): pruneDangling blanks a chest's
 * item when the item is cut, and object.chest_empty is an error. After every prune (compile, the
 * ladder fixes' finish, tidyAfterCut) such a chest is refilled from the unsourced item its name
 * names, or removed with what named it.
 */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { layoutFix } from "../stages/fixes";
import { collectRefs, refExists } from "./refs";
import { pruneDangling } from "./prune";

const chest = (s: GameSpec, id: string, name: string, item: string): GameSpec["objects"][number] =>
  ({ ...s.objects[0]!, id, type: "chest", name, item, flag: "", gate: undefined, region: s.start, text: "", hidden: false } as GameSpec["objects"][number]);

function withCutItem(): GameSpec {
  const s = structuredClone(FIXTURES.top_lanternfox!);
  s.items.push({ ...s.items[0]!, id: "silver_bell", name: "Silver Bell", kind: "collectible" });
  s.objects.push(chest(s, "bell_box", "Bell Box", "silver_bell"));
  // An earlier ladder step cut the item the chest held.
  s.items = s.items.filter((i) => i.id !== "silver_bell");
  return s;
}

describe("chests after a cut", () => {
  it("a ladder fix that prunes leaves no empty chest and no dangling reference", () => {
    const { spec } = layoutFix.apply(withCutItem());
    expect(spec.objects.some((o) => o.id === "bell_box")).toBe(false);
    expect(staticCheck(spec).issues.filter((i) => i.code === "object.chest_empty")).toEqual([]);
    expect(collectRefs(spec).filter((u) => !refExists(spec, u.table, u.ref))).toEqual([]);
  });

  it("a chest whose item was cut is refilled when its name names an item nothing else gives", () => {
    const s = withCutItem();
    s.items.push({ ...s.items[0]!, id: "brass_bell", name: "Brass Bell", kind: "quest" });
    const log: string[] = [];
    pruneDangling(s, (m) => log.push(m));
    expect(s.objects.find((o) => o.id === "bell_box")?.item).toBe("brass_bell");
    expect(staticCheck(s).issues.filter((i) => i.code === "object.chest_empty")).toEqual([]);
  });

  it("an empty chest a quest opens is kept and not an error", () => {
    const s = withCutItem();
    pruneDangling(s, () => {});
    s.objects.push(chest(s, "plain_box", "Plain Box", ""));
    s.quests[0]!.stages.unshift({ text: "Open the box", objective: { type: "activate", ref: "plain_box", to: "", n: 1 }, then: [] });
    pruneDangling(s, () => {});
    expect(s.objects.some((o) => o.id === "plain_box")).toBe(true);
    expect(staticCheck(s).issues.filter((i) => i.code === "object.chest_empty")).toEqual([]);
  });
});

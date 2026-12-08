/**
 * Every gun the player can hold can be loaded (arsenal.ts, issue #4): the reference games are
 * clean, the shipped split (the pistol loads Darts, the armory sells Dart Packs) fails, and ammo
 * that only a later mission hands out fails.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { staticCheck } from "../static";
import { openFixture } from "./testkit";

const CODES = ["open.ammo_split", "open.ammo_unsourced"];
const arsenal = (s: GameSpec): Issue[] => staticCheck(s).issues.filter((i) => CODES.includes(i.code));

/** Saltmarrow with the pistol's rounds coming only from mission hand-outs. */
function roundsOnlyFromMissions(): GameSpec {
  const s = openFixture("open_saltmarrow");
  for (const n of s.npcs) n.shop = n.shop.filter((x) => x.item !== "pistol_item" && x.item !== "pistol_ammo");
  for (const e of s.enemies) e.drops = e.drops.filter((d) => d.item !== "pistol_ammo");
  s.open!.explore!.loot = s.open!.explore!.loot.filter((x) => x !== "pistol_ammo");
  for (const q of s.quests) q.rewards = q.rewards.filter((a) => a.ref !== "pistol_ammo");
  return s;
}

describe("arsenal: every gun the player can hold can be loaded", () => {
  it("the reference games have no findings", () => {
    expect(arsenal(openFixture("open_saltmarrow"))).toEqual([]);
    expect(arsenal(openFixture("open_sundered_vale"))).toEqual([]);
  });

  it("fails on the shipped split: the gun loads one ammo item, the shop sells another", () => {
    const s = openFixture("open_saltmarrow");
    // The shipped shape: weapons[].ammo = "darts" (nothing gives it), the armory sells pistol_ammo for the same gun.
    s.items.push({ id: "darts", name: "Darts", kind: "ammo", look: { tags: "darts" }, desc: "", ref: "pistol", n: 2 });
    s.weapons.find((w) => w.id === "pistol")!.ammo = "darts";
    const issues = arsenal(s);
    const split = issues.find((i) => i.code === "open.ammo_split")!;
    expect(split.path).toBe(`items[${s.items.findIndex((i) => i.id === "pistol_ammo")}]`);
    const wi = s.weapons.findIndex((w) => w.id === "pistol");
    expect(issues.find((i) => i.code === "open.ammo_unsourced")?.path).toBe(`weapons[${wi}].ammo`);
  });

  it("fails when a gun's only ammo comes from a mission after the one that hands out the gun", () => {
    const s = roundsOnlyFromMissions();
    s.quests.find((q) => q.id === "m3_runner")!.rewards.push({ do: "give_item", ref: "pistol_ammo", n: 2, at: "", text: "" });
    const issues = arsenal(s);
    expect(issues).toHaveLength(1);
    expect(issues[0]!.code).toBe("open.ammo_unsourced");
    expect(issues[0]!.message).toMatch(/m1_wheels hands out Pistol.*later mission \(m3_runner\)/);
  });

  it("rounds handed out with the gun, or by nothing at all, are told apart", () => {
    const withGun = roundsOnlyFromMissions();
    withGun.quests.find((q) => q.id === "m1_wheels")!.rewards.push({ do: "give_item", ref: "pistol_ammo", n: 2, at: "", text: "" });
    expect(arsenal(withGun)).toEqual([]);
    const none = arsenal(roundsOnlyFromMissions());
    expect(none.map((i) => i.code)).toEqual(["open.ammo_unsourced"]);
    expect(none[0]!.message).toMatch(/nothing gives its ammo pistol_ammo/);
  });
});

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

/**
 * The city reference game carrying Neon Heat's shipped arsenal exactly (issue #4): the Dart Pistol loads
 * Darts (no text, nothing gives them) while the armory sells the Dart Pack for it, and the Foam Blaster loads
 * Foam Canisters beside a Foam Tank for the same gun. The first story mission hands out the pistol and pays
 * with a give_money, as Hot Van did.
 */
function neonHeatArsenal(): GameSpec {
  const s = openFixture("open_saltmarrow");
  s.weapons.push(
    { id: "dart_pistol", name: "Dart Pistol", kind: "ranged_shot", look: { tags: "foam dart pistol" }, damage: 1, speed: 3, range: 3, ammo: "darts", mag: 2 } as GameSpec["weapons"][number],
    { id: "foam_blaster", name: "Foam Blaster", kind: "ranged_shot", look: { tags: "chunky foam blaster" }, damage: 1, speed: 2, range: 3, ammo: "foam_canisters", mag: 2 } as GameSpec["weapons"][number],
  );
  const item = (id: string, name: string, kind: "weapon" | "ammo", ref: string, desc = "", n?: number) =>
    ({ id, name, kind, look: { tags: name.toLowerCase() }, desc, ref, ...(n ? { n } : {}) }) as GameSpec["items"][number];
  s.items.push(
    item("dart_pistol_item", "Dart Pistol", "weapon", "dart_pistol", "Adds the Dart Pistol to your weapon wheel."),
    item("foam_blaster_item", "Foam Blaster", "weapon", "foam_blaster", "Adds the Foam Blaster to your weapon wheel."),
    item("darts", "Darts", "ammo", "dart_pistol", "", 2),
    item("dart_ammo", "Dart Pack", "ammo", "dart_pistol", "Dart Pack. Refills your Dart Pistol. Buy it at Hex's Armory.", 3),
    item("foam_canisters", "Foam Canisters", "ammo", "foam_blaster", "", 2),
    item("foam_tank", "Foam Tank", "ammo", "foam_blaster", "Refills your Foam Blaster.", 3),
  );
  // "hex.shop": [{ item: "dart_ammo", price: 20 }]
  s.npcs.find((n) => n.id === "dix_halloran")!.shop = [{ item: "dart_ammo", price: 20 }];
  const hot = s.quests.find((q) => q.id === "m1_wheels")!;
  hot.rewards = [{ do: "give_item", ref: "dart_pistol_item", n: 1, at: "", text: "" }, { do: "give_money", ref: "", n: 1, at: "", text: "" }];
  s.quests.find((q) => q.id === "m3_runner")!.rewards.push({ do: "give_item", ref: "foam_blaster_item", n: 1, at: "", text: "" });
  return s;
}

describe("arsenal: every gun the player can hold can be loaded", () => {
  it("fails on the shipped Neon Heat arsenal exactly: both guns split, and neither gun can be loaded", () => {
    const s = neonHeatArsenal();
    const issues = arsenal(s);
    const at = (id: string) => `items[${s.items.findIndex((i) => i.id === id)}]`;
    const wi = (id: string) => `weapons[${s.weapons.findIndex((w) => w.id === id)}].ammo`;
    // The Dart Pack the armory sells never loads the pistol; the Foam Tank never loads the blaster.
    expect(issues.filter((i) => i.code === "open.ammo_split").map((i) => i.path).sort()).toEqual([at("dart_ammo"), at("foam_tank")].sort());
    // The pistol (Hot Van's reward) and the blaster load ammo that nothing gives.
    expect(issues.filter((i) => i.code === "open.ammo_unsourced").map((i) => i.path).sort()).toEqual([wi("dart_pistol"), wi("foam_blaster")].sort());
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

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

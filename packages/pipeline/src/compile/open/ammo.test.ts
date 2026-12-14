/**
 * One ammo item per gun, and every gun the player can hold can be loaded (issue #4).
 * The shape is the shipped city game's: the sandbox names a gun's ammo "darts" while the
 * people part wrote "Dart Pack" for it and the armory sells the pack.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { staticCheck } from "@gen/verify";
import type { GameSpec } from "@gen/spec";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { settleAmmo } from "./ammo";

const fromFixture = (): Authoring => {
  const spec = OPEN_FIXTURES.open_saltmarrow!;
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};

const ARSENAL_CODES = ["open.ammo_split", "open.ammo_unsourced"];

describe("compile: one ammo item per gun", () => {
  it("a sandbox ammo name beside a written ammo item for the same gun leaves exactly one, the one the shop sells", () => {
    const a = fromFixture();
    // The sandbox calls the pistol's rounds "darts"; the people part wrote pistol_ammo for it (sold at the armory).
    const gun = a.open!.sandbox!.guns!.find((g) => g.weapon === "pistol")!;
    gun.ammo = "darts";
    const { spec, repairs } = compile(a);
    const ammo = spec.items.filter((i) => i.kind === "ammo" && i.ref === "pistol");
    expect(ammo.map((i) => i.id)).toEqual(["pistol_ammo"]);
    expect(spec.weapons.find((w) => w.id === "pistol")!.ammo).toBe("pistol_ammo");
    expect(spec.items.some((i) => i.id === "darts")).toBe(false);
    expect(repairs.some((r) => /merged/.test(r))).toBe(false);
  });

  it("two written ammo items for one gun are merged into the sold one, and references follow it", () => {
    const a = fromFixture();
    const items = a.skeleton!.items!;
    // A second ammo item for the pistol that a mission hands out and the weapon names.
    items.push({ ...items.find((i) => i.id === "pistol_ammo")!, id: "darts", name: "Darts" });
    a.open!.sandbox!.guns!.find((g) => g.weapon === "pistol")!.ammo = "darts";
    const first = a.open!.missions!.missions[0]!;
    first.rewards = [...(first.rewards ?? []).filter((x) => x.ref !== "pistol_ammo"), { do: "give_item", ref: "darts", n: 2 }];
    const { spec, repairs } = compile(a);
    const ammo = spec.items.filter((i) => i.kind === "ammo" && i.ref === "pistol").map((i) => i.id);
    expect(ammo).toEqual(["pistol_ammo"]);
    expect(spec.weapons.find((w) => w.id === "pistol")!.ammo).toBe("pistol_ammo");
    expect(repairs.some((r) => /ammo items darts merged into pistol_ammo/.test(r))).toBe(true);
    const handed = spec.quests.flatMap((q) => q.rewards).filter((x) => x.do === "give_item").map((x) => x.ref);
    expect(handed).not.toContain("darts");
    expect(staticCheck(spec).issues.filter((i) => ARSENAL_CODES.includes(i.code))).toEqual([]);
  });

  it("a gun a mission hands out, whose ammo nothing gives, comes with its rounds", () => {
    const a = fromFixture();
    // No shop sells the pistol or its rounds, no enemy drops them, no stage hands them out.
    for (const n of a.skeleton!.npcs!) n.shop = (n.shop ?? []).filter((x) => x.item !== "pistol_item" && x.item !== "pistol_ammo");
    for (const e of a.skeleton!.enemies!) e.drops = (e.drops ?? []).filter((d) => d.item !== "pistol_ammo");
    for (const m of a.open!.missions!.missions) m.rewards = (m.rewards ?? []).filter((x) => x.ref !== "pistol_ammo");
    const ex = a.open!.settings!.explore!;
    ex.loot = ex.loot.filter((x) => x !== "pistol_ammo");
    const { spec } = compile(a);
    const q = spec.quests.find((x) => x.rewards.some((r) => r.ref === "pistol_item"))!;
    expect(q.rewards.some((r) => r.do === "give_item" && r.ref === "pistol_ammo")).toBe(true);
    expect(staticCheck(spec).issues.filter((i) => ARSENAL_CODES.includes(i.code))).toEqual([]);
  });
});

/**
 * Neon Heat's shipped arsenal exactly, on the city reference game: the Dart Pistol loads Darts (nothing gives
 * them) while the armory sells the Dart Pack for it, and the Foam Blaster loads Foam Canisters beside a Foam
 * Tank. Hot Van hands out the pistol. (The verify side of the same shape: verify/src/open/arsenal.test.ts.)
 */
function neonHeatArsenal(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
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
  s.npcs.find((n) => n.id === "dix_halloran")!.shop = [{ item: "dart_ammo", price: 20 }];
  s.quests.find((q) => q.id === "m1_wheels")!.rewards = [{ do: "give_item", ref: "dart_pistol_item", n: 1, at: "", text: "" }, { do: "give_money", ref: "", n: 1, at: "", text: "" }];
  s.quests.find((q) => q.id === "m3_runner")!.rewards.push({ do: "give_item", ref: "foam_blaster_item", n: 1, at: "", text: "" });
  return s;
}

describe("settling the shipped Neon Heat arsenal (#4)", () => {
  it("leaves one ammo item per gun, the one the armory sells for the pistol, and every gun can be loaded", () => {
    const s = neonHeatArsenal();
    expect(staticCheck(structuredClone(s)).issues.filter((i) => ARSENAL_CODES.includes(i.code)).length).toBeGreaterThan(0);
    const fixes: string[] = [];
    settleAmmo(s, (m) => fixes.push(m));
    for (const gun of ["dart_pistol", "foam_blaster"]) expect(s.items.filter((i) => i.kind === "ammo" && i.ref === gun)).toHaveLength(1);
    expect(s.weapons.find((w) => w.id === "dart_pistol")!.ammo).toBe("dart_ammo");
    expect(s.items.some((i) => i.id === "darts")).toBe(false);
    const foam = s.weapons.find((w) => w.id === "foam_blaster")!.ammo!;
    expect(s.items.find((i) => i.id === foam)?.kind).toBe("ammo");
    expect(staticCheck(s).issues.filter((i) => ARSENAL_CODES.includes(i.code))).toEqual([]);
  });
});

// Issue #111 (ringside-couriers-20): the shop sold "Static Grenade" (the weapon) and "Static Grenades" (its ammo).
describe("compile: one name, one item", () => {
  it("ammo named like its weapon gets a name of its own; one item written twice in singular and plural is one", () => {
    const a = fromFixture();
    const items = a.skeleton!.items!;
    items.find((i) => i.id === "firebombs")!.name = "Firebomb";
    items.push({ ...items.find((i) => i.id === "firebombs")!, id: "firebomb_item", name: "Firebomb", kind: "weapon", ref: "firebomb" } as never);
    items.find((i) => i.id === "shells")!.name = "Shotguns";
    // The pistol written a second time, in the plural.
    items.push({ ...items.find((i) => i.id === "pistol_item")!, id: "pistols_item", name: "Pistols" });
    const { spec, repairs } = compile(a);
    expect(spec.items.find((i) => i.id === "firebombs")!.name).toBe("Firebomb Pack");
    expect(spec.items.find((i) => i.id === "shells")!.name).toBe("Shotgun Rounds");
    expect(spec.items.some((i) => i.id === "pistols_item")).toBe(false);
    expect(repairs.some((r) => /pistol_item and pistols_item .* merged into pistol_item/.test(r))).toBe(true);
    const names = spec.items.map((i) => i.name.toLowerCase().replace(/s$/, ""));
    expect(new Set(names).size).toBe(names.length);
  });
});

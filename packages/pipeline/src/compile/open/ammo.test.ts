/**
 * One ammo item per gun, and every gun the player can hold can be loaded (issue #4).
 * The shape is the shipped city game's: the sandbox names a gun's ammo "darts" while the
 * people part wrote "Dart Pack" for it and the armory sells the pack.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { staticCheck } from "@gen/verify";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";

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

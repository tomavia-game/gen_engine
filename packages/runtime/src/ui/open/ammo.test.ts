import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, THROWN_WEAPON_KINDS, type ArsenalView } from "@gen/spec";
import { ammoLine } from "./ammo";

/** The HUD and the sim read one list of thrown kinds (review 7b: a boomerang showed rounds). */
describe("the ammo line of a thrown weapon", () => {
  const base = parseSpec(OPEN_FIXTURES.open_saltmarrow);
  const gun = base.weapons.find((w) => w.ammo)!;
  const arsenal: ArsenalView = { weapons: [gun.id], current: 0, mag: 3, magMax: 8, reserve: { [gun.id]: 12 } } as ArsenalView;

  for (const kind of THROWN_WEAPON_KINDS) {
    it(`${kind}: says how many are left, never rounds`, () => {
      const spec = { ...base, weapons: base.weapons.map((w) => (w.id === gun.id ? { ...w, kind } : w)) } as typeof base;
      expect(ammoLine(spec, arsenal, { [gun.ammo!]: 4 }, gun.id)).toEqual({ kind: "left", n: 4, text: "4 left" });
    });
  }

  it("a gun shows rounds", () => {
    expect(ammoLine(base, arsenal, { [gun.ammo!]: 15 }, gun.id)?.kind).toBe("rounds");
  });

  it("both thrown kinds are on the list", () => {
    expect([...THROWN_WEAPON_KINDS].sort()).toEqual(["boomerang", "thrown_bomb"]);
  });
});

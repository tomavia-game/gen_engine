/** F1 first-person hands: what the player holds is read from the state. */
import { describe, expect, it } from "vitest";
import type { OpenView, SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { testState } from "../audio/testkit";
import { heldKind } from "./viewmodel";

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;

const withOpen = (open: Partial<OpenView>, inv: Record<string, number> = {}): SimState => {
  const s = testState({ open: { vehicle: null, arsenal: null, ...open } as OpenView });
  s.player.inventory = inv;
  return s;
};

describe("heldKind", () => {
  it("holds the wheel while driving", () => {
    expect(heldKind(city, withOpen({ vehicle: { entity: 9 } as OpenView["vehicle"] }), null)).toBe("wheel");
  });

  it("holds a gun when the selected arsenal weapon is ranged", () => {
    const gun = city.weapons.find((w) => /^ranged_|auto_shot/.test(w.kind));
    if (!gun) return;
    const s = withOpen({ arsenal: { weapons: [gun.id], current: 0 } as unknown as OpenView["arsenal"] });
    expect(heldKind(city, s, null)).toBe("gun");
  });

  it("holds a tool the player carries when bare-handed", () => {
    const tool = vale.items.find((i) => i.kind === "tool" && (i.ref === "pick" || i.ref === "axe" || i.ref === "shovel"));
    if (!tool) return;
    const bare = { ...vale, weapons: [], player: { ...vale.player, primary: "" } };
    expect(heldKind(bare, withOpen({}, { [tool.id]: 1 }), tool.ref ?? null)).toBe(tool.ref);
    expect(heldKind(bare, withOpen({}), null)).toBe("fists");
  });
});

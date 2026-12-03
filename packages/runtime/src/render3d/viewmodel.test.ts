/** F1 first-person hands: what the player holds is read from the state. */
import { describe, expect, it } from "vitest";
import type { OpenView, SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { testState } from "../audio/testkit";
import { actPose, heldKind, twoHanded } from "./viewmodel";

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

  const holding = (id: string, spec = city) => heldKind(spec, withOpen({ arsenal: { weapons: [id], current: 0 } as unknown as OpenView["arsenal"] }), null);

  it("tells a pistol from a long gun by the weapon's name", () => {
    expect(holding("pistol")).toBe("pistol");
    expect(holding("shotgun")).toBe("rifle");
    expect(holding("watch_carbine")).toBe("rifle");
  });

  it("holds a melee weapon, a bomb, a sling stone or bare fists by kind", () => {
    expect(holding("bat")).toBe("club");
    expect(holding("firebomb")).toBe("bomb");
    expect(holding("fists")).toBe("fists");
    expect(holding("iron_sword", vale)).toBe("blade");
    expect(holding("sling", vale)).toBe("throw");
  });

  it("holds the rod while a line is out", () => {
    const s = withOpen({ needs: { fishing: { x: 1, y: 1, state: "wait" } } as unknown as OpenView["needs"] });
    expect(heldKind(vale, s, null)).toBe("rod");
  });

  it("two hands on long guns, bows, big tools and the wheel; one on a pistol or a blade", () => {
    for (const k of ["rifle", "bow", "pick", "axe", "shovel", "wheel", "rod"] as const) expect(twoHanded(k)).toBe(true);
    for (const k of ["pistol", "blade", "club", "fists", "bomb", "throw"] as const) expect(twoHanded(k)).toBe(false);
  });

  it("holds a tool the player carries when bare-handed", () => {
    const tool = vale.items.find((i) => i.kind === "tool" && (i.ref === "pick" || i.ref === "axe" || i.ref === "shovel"));
    if (!tool) return;
    const bare = { ...vale, weapons: [], player: { ...vale.player, primary: "" } };
    expect(heldKind(bare, withOpen({}, { [tool.id]: 1 }), tool.ref ?? null)).toBe(tool.ref);
    expect(heldKind(bare, withOpen({}), null)).toBe("fists");
  });
});

describe("actPose", () => {
  it("climbs hand over hand while the height changes after a climb event, and stops when it settles", () => {
    expect(actPose("up", 0.1, 0)).toBe("climb");
    expect(actPose("down", 1, -2)).toBe("climb");
    expect(actPose("up", 1, 0)).toBe("");
    expect(actPose("up", 7, 3)).toBe("");
  });

  it("holds the handle on a zip line and pushes on a vault, briefly", () => {
    expect(actPose("zip", 0.5, -1)).toBe("zip");
    expect(actPose("vault", 0.2, 0)).toBe("vault");
    expect(actPose("vault", 0.6, 0)).toBe("");
    expect(actPose("", 0, 5)).toBe("");
  });
});

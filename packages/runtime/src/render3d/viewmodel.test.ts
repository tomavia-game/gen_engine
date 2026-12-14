/** F1 first-person hands: what the player holds is read from the state. */
import { describe, expect, it } from "vitest";
import { Flag, type OpenView, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { testState } from "../audio/testkit";
import * as THREE from "three";
import { PALETTES } from "@gen/design";
import { ViewModel, actPose, heldKind, twoHanded } from "./viewmodel";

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

describe("ViewModel motion", () => {
  const palette = PALETTES[0]!;
  const food = { id: "roast_venison" };
  const worldY = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()).y;

  it("raises the food to the mouth on an eat event, lowers the held tool, then puts the food away", () => {
    const vm = new ViewModel(vale, palette);
    const s = withOpen({}, { wood_pick: 1 });
    vm.update(1 / 60, s, [], 0, 0);
    const inner = vm as unknown as { food: THREE.Group; held: THREE.Group };
    vm.update(1 / 60, s, [{ t: "eat", item: food.id }], 0, 0);
    expect(inner.food.visible).toBe(true);
    const low = worldY(inner.food);
    for (let i = 0; i < 24; i++) vm.update(1 / 60, s, [], 0, 0);
    expect(worldY(inner.food)).toBeGreaterThan(low + 0.1);
    expect(inner.held.position.y).toBeLessThan(-0.2);
    for (let i = 0; i < 90; i++) vm.update(1 / 60, s, [], 0, 0);
    expect(inner.food.visible).toBe(false);
    expect(inner.held.position.y).toBeCloseTo(0, 6);
    vm.dispose();
  });

  it("kicks back on a shot", () => {
    const vm = new ViewModel(city, palette);
    const gun = withOpen({ arsenal: { weapons: ["pistol"], current: 0 } as unknown as OpenView["arsenal"] });
    vm.update(1 / 60, gun, [], 0, 0);
    const rig = (vm as unknown as { rig: THREE.Group }).rig;
    const z0 = rig.position.z;
    vm.update(1 / 60, gun, [{ t: "attack", id: gun.player.entity, weapon: "pistol", kind: "ranged_shot", x: 0, y: 0, dir: 0, combo: 0 }], 0, 0);
    expect(rig.position.z).toBeGreaterThan(z0 + 0.02);
    vm.dispose();
  });

  it("dips the hands on a reload, holds them down, and brings them back up when it is done", () => {
    const vm = new ViewModel(city, palette);
    const gun = withOpen({ arsenal: { weapons: ["pistol"], current: 0 } as unknown as OpenView["arsenal"] });
    vm.update(1 / 60, gun, [], 0, 0);
    const rig = (vm as unknown as { rig: THREE.Group }).rig;
    const y0 = rig.position.y;
    vm.update(1 / 60, gun, [{ t: "weapon", weapon: "pistol", state: "reload" }], 0, 0);
    for (let i = 0; i < 30; i++) vm.update(1 / 60, gun, [], 0, 0);
    expect(rig.position.y).toBeLessThan(y0 - 0.1);
    vm.update(1 / 60, gun, [{ t: "weapon", weapon: "pistol", state: "reloaded" }], 0, 0);
    for (let i = 0; i < 30; i++) vm.update(1 / 60, gun, [], 0, 0);
    expect(rig.position.y).toBeCloseTo(y0, 1);
    vm.dispose();
  });

  it("tints the screen edge for the hidden body's status in first person, and clears it after", () => {
    const vm = new ViewModel(city, palette);
    const s = withOpen({});
    const me = s.entities.find((e) => e.id === s.player.entity)!;
    vm.update(1 / 60, s, [], 0, 0);
    expect(vm.edgeTint).toBeNull();
    const seen: number[] = [];
    for (const f of [Flag.Burning, Flag.Chilled, Flag.Poisoned, Flag.Stunned]) {
      me.flags = f;
      vm.update(1 / 60, s, [], 0, 0);
      expect(vm.edgeTint?.a).toBeGreaterThan(0.1);
      seen.push(vm.edgeTint!.color);
    }
    expect(new Set(seen).size).toBe(4);
    me.flags = 0;
    vm.update(1 / 60, s, [], 0, 0);
    expect(vm.edgeTint).toBeNull();
    vm.dispose();
  });
});

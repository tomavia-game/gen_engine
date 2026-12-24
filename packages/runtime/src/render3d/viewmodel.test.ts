/** F1 first-person hands: what the player holds is read from the state. */
import { describe, expect, it } from "vitest";
import { Flag, VEHICLE_KINDS, type GameSpec, type OpenView, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { testState } from "../audio/testkit";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { PALETTES } from "@gen/design";
import { ViewModel, actPose, heldKind, seatView, twoHanded, type SeatView } from "./viewmodel";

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

  // #239: a horse is never ridden with a car's steering wheel.
  const inVehicle = (kind: string, ref = "v") => withOpen({ vehicle: { entity: 9, ref, kind, speed: 0 } as OpenView["vehicle"] });

  it("first person shows what each vehicle kind gives the rider, a wheel only in cars (#239)", () => {
    const want: Record<string, SeatView> = { car: "wheel", fast_car: "wheel", heavy: "wheel", bike: "bars", hover: "bars", mount: "reins", boat: "none", cart: "none" };
    // Every kind in the vocabulary has a decided view: a new kind must be added here on purpose.
    expect(Object.keys(VEHICLE_KINDS).sort()).toEqual(Object.keys(want).sort());
    for (const k of Object.keys(VEHICLE_KINDS)) expect(seatView(k)).toBe(want[k]);
    expect(seatView("submarine")).toBe("none");
    expect(seatView(undefined)).toBe("wheel");
    expect(heldKind(city, inVehicle("mount"), null)).toBe("reins");
    expect(heldKind(city, inVehicle("bike"), null)).toBe("bars");
    expect(heldKind(city, inVehicle("boat"), null)).toBe("seat");
    expect(heldKind(city, inVehicle("car"), null)).toBe("wheel");
    for (const k of Object.keys(VEHICLE_KINDS)) if (k !== "car" && k !== "fast_car" && k !== "heavy") expect(heldKind(city, inVehicle(k), null)).not.toBe("wheel");
  });

  it("on a mount the rider sees the animal's neck from its rear-facing art, bobbing with the gait, and no wheel (#239)", () => {
    const tex = new THREE.Texture();
    const asked: string[] = [];
    const vm = new ViewModel(city, PALETTES[0]!, () => null, (ref) => (asked.push(ref), { tex, uv: new THREE.Vector4(0.6, 0, 0.1, 1), w: 140, h: 372 }));
    const inner = vm as unknown as { neck: THREE.Mesh | null; wheel: THREE.Object3D | null; held: THREE.Group; scene: THREE.Scene };
    const s = inVehicle("mount", "dusty_mare");
    vm.update(1 / 60, s, [], 0, 0);
    expect(asked).toContain("dusty_mare");
    expect(inner.wheel).toBeNull();
    expect(inner.neck).not.toBeNull();
    expect(inner.neck!.parent).toBe(inner.scene);
    // The neck card samples the top of the frame (ears and mane), upright.
    const map = (inner.neck!.material as THREE.MeshLambertMaterial).map!;
    expect(map.repeat.y).toBeLessThan(0);
    // It stands low in the view: its top under the middle of the screen.
    inner.neck!.updateMatrixWorld();
    const top = new THREE.Box3().setFromObject(inner.neck!).max.clone().project(vm.camera);
    expect(top.y).toBeLessThan(0);
    // Riding: the head nods; parked: it holds still.
    (s.open!.vehicle as { speed: number }).speed = 6;
    const ys: number[] = [];
    for (let i = 0; i < 40; i++) {
      vm.update(1 / 60, s, [], 0, 0);
      ys.push(inner.neck!.position.y);
    }
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.02);
    // Getting into a car swaps the neck for the wheel and takes the neck out of the scene.
    const neck = inner.neck!;
    vm.update(1 / 60, inVehicle("car"), [], 0, 0);
    expect(inner.wheel).not.toBeNull();
    expect(inner.neck).toBeNull();
    expect(neck.parent).toBeNull();
    vm.dispose();
  });

  it("a mount without directional art still shows reins and no wheel; a boat shows no hands (#239)", () => {
    const vm = new ViewModel(city, PALETTES[0]!);
    const inner = vm as unknown as { neck: THREE.Mesh | null; wheel: THREE.Object3D | null; right: THREE.Group; held: THREE.Group };
    vm.update(1 / 60, inVehicle("mount"), [], 0, 0);
    expect(inner.wheel).toBeNull();
    expect(inner.neck).toBeNull();
    expect(inner.held.children[0]!.children.length).toBe(2);
    vm.update(1 / 60, inVehicle("boat"), [], 0, 0);
    expect(inner.right.children.length).toBe(0);
    expect(inner.held.children[0]!.children.length).toBe(0);
    vm.dispose();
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

  const named = (name: string, tags: string, kind = "melee_swing", id = "w") => {
    const base = city.weapons.find((w) => w.kind === "melee_swing")!;
    const spec = { ...city, weapons: [{ ...base, id, name, kind, look: { ...base.look, tags } }] } as GameSpec;
    return holding(id, spec);
  };

  it("#349: the Stone Axe of the stored game is held as an axe, whatever its look says", () => {
    const { spec } = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/palm-castaway.json", import.meta.url), "utf8")) as { spec: GameSpec };
    const axe = spec.weapons.find((w) => w.id === "stone_axe")!;
    expect(axe.look?.tags).toMatch(/blade/);
    expect(holding("stone_axe", spec)).toBe("axe");
  });

  it("#349: the name's own noun decides before the id, and the id before the look", () => {
    const blade = "chipped steel blade, wooden handle";
    const table: [string, string, string][] = [
      ["Stone Axe", "melee_swing", "axe"], ["Hand Axe", "melee_swing", "axe"], ["Hand Axe", "boomerang", "axe"], ["Hatchet", "melee_swing", "axe"], ["Woodcutter's Battleaxe", "melee_swing", "axe"],
      ["Axe of the Sword Saint", "melee_swing", "axe"], ["Ice Pick", "melee_swing", "pick"], ["Iron Pickaxe", "melee_swing", "pick"], ["Old Shovel", "melee_swing", "shovel"],
      ["War Hammer", "melee_swing", "club"], ["Driftwood Club", "melee_swing", "club"], ["Oar", "melee_swing", "club"],
      ["Bone Spear", "melee_thrust", "blade"], ["Bone Knife", "melee_swing", "blade"], ["Squire Longsword", "melee_swing", "blade"], ["Axe Knight's Sword", "melee_swing", "blade"],
      ["Brass Knuckles", "melee_swing", "fists"], ["Fists", "melee_swing", "fists"],
      ["Hunter's Bow", "ranged_shot", "bow"], ["Crossbow", "ranged_shot", "rifle"], ["Hunting Rifle", "ranged_charge", "rifle"], ["Stun Pistol", "ranged_shot", "pistol"], ["Flare Gun", "ranged_shot", "pistol"],
      ["Throwing Spear", "ranged_shot", "blade"], ["Throwing Stones", "ranged_shot", "throw"],
    ];
    for (const [name, kind, want] of table) expect(named(name, blade, kind), `${name} (${kind})`).toBe(want);
    expect(named("Harpoon Gun", "iron harpoon launcher", "ranged_charge")).toBe("rifle");
    expect(named("Old Faithful", blade, "melee_swing", "fire_axe")).toBe("axe");
    expect(named("Old Faithful", "iron hatchet with a bright blade")).toBe("axe");
    expect(named("Old Faithful", blade)).toBe("blade");
    expect(named("Old Faithful", "long wooden handle")).toBe("club");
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

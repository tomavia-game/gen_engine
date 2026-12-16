/** The arsenal: the wheel, magazines and reloads, the melee fallback, the new weapon kinds, ammo pickups and shops. */
import { describe, expect, it } from "vitest";
import { ARSENAL, Button, t5, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { giveItem, takeItem } from "../../logic/items";
import { bareSpec, game as testGame, OPEN_TOP, world } from "../../test-utils";
import { input, run, stateHash, tap } from "../../testing";
import { openTestWorld } from "../core/testworld";
import { crime } from "./data";
import { magSize } from "./arsenal";
import { hintText } from "../../guide/hints";
import { city, onRoad, put } from "./test-helpers";

const attacks = (ev: SimEvent[], weapon: string) => ev.filter((e) => e.t === "attack" && e.weapon === weapon).length;
const weaponEv = (ev: SimEvent[], state: string) => ev.filter((e) => e.t === "weapon" && e.state === state);
const pistol = (g: Game) => g.spec.weapons.find((w) => w.id === "pistol")!;
const AIM = { aimX: 1, aimY: 0 };

describe("the wheel", () => {
  it("starts with the primary; a weapon item joins the wheel and is drawn when holding melee; Next, Prev and select_weapon switch", () => {
    const g = city();
    onRoad(g, 120.5);
    run(g, 1);
    expect(g.state.open!.arsenal).toMatchObject({ weapons: ["fists"], current: 0, mag: -1 });
    giveItem(g, "pistol_item", 1);
    const ev = run(g, 1);
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol"]);
    expect(g.state.open!.arsenal!.current).toBe(1);
    expect(weaponEv(ev, "pickup").length).toBe(1);
    expect(weaponEv(ev, "switch").length).toBe(1);
    giveItem(g, "bat_item", 1);
    run(g, 1);
    // Holding a gun: the bat joins without being drawn.
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol", "bat"]);
    expect(g.state.open!.arsenal!.current).toBe(1);
    tap(g, Button.Next);
    expect(g.state.open!.arsenal!.current).toBe(2);
    expect(g.state.player.weapons.primary).toBe("bat");
    tap(g, Button.Next);
    expect(g.state.open!.arsenal!.current).toBe(0);
    tap(g, Button.Prev);
    expect(g.state.open!.arsenal!.current).toBe(2);
    g.step(input({ ui: { type: "select_weapon", weapon: "pistol" } }));
    expect(g.state.open!.arsenal!.current).toBe(1);
    // Secondary and special keep their slots.
    expect(g.state.player.weapons.special).toBe("firebomb");
  });

  it("weapon items given by an injection join the wheel, as if picked up", () => {
    const g = city();
    onRoad(g, 120.5);
    run(g, 1);
    g.inject({ items: { pistol_item: 1, pistol_ammo: 12, shotgun_item: 1 } });
    run(g, 1);
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol", "shotgun"]);
    expect(g.state.player.weapons.primary).toBe("pistol");
    // Injecting again changes nothing on the wheel.
    g.inject({ items: { pistol_item: 1, pistol_ammo: 12, shotgun_item: 1 } });
    run(g, 1);
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol", "shotgun"]);
  });

  it("a gun arrives loaded; a second copy is a magazine of its ammo", () => {
    const g = city();
    giveItem(g, "pistol_item", 1);
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol"]);
    expect(g.state.open!.arsenal!.mag).toBe(magSize(pistol(g)));
    expect(g.state.open!.arsenal!.reserve.pistol).toBe(magSize(pistol(g)));
  });

  it("the wheel holds at most ARSENAL.maxWeapons", () => {
    const g = city((s) => {
      for (let i = 0; i < ARSENAL.maxWeapons + 2; i++) {
        s.weapons.push({ ...s.weapons.find((w) => w.id === "bat")!, id: `club${i}`, name: `Club ${i}` });
        s.items.push({ ...s.items.find((x) => x.id === "bat_item")!, id: `club${i}_item`, ref: `club${i}` });
      }
    });
    for (let i = 0; i < ARSENAL.maxWeapons + 2; i++) giveItem(g, `club${i}_item`, 1);
    run(g, 1);
    expect(g.state.open!.arsenal!.weapons.length).toBe(ARSENAL.maxWeapons);
  });
});

describe("ammo", () => {
  it("magazines, reserve, automatic and manual reloads, and the melee fallback when dry", () => {
    const g = city();
    onRoad(g, 120.5);
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    // The gun arrives with a full magazine (#130); take those rounds away to test the dry gun.
    expect(g.state.open!.arsenal!.mag).toBe(magSize(pistol(g)));
    expect(g.state.player.weapons.primary).toBe("pistol");
    takeItem(g, "pistol_ammo", magSize(pistol(g)));
    run(g, 1);
    // No rounds: the primary button swings the fists.
    expect(g.state.player.weapons.primary).toBe("fists");
    let ev = run(g, 30, { buttons: Button.Attack, ...AIM });
    expect(attacks(ev, "fists")).toBeGreaterThan(0);
    run(g, 5);
    // A box of rounds: ARSENAL.pickup[n] each; the empty gun reloads by itself.
    giveItem(g, "pistol_ammo", 1);
    ev = run(g, 2);
    const per = t5(ARSENAL.pickup, 2);
    expect(weaponEv(ev, "reload").length).toBe(1);
    expect(g.state.player.weapons.primary).toBe("pistol");
    const reload = t5(ARSENAL.reload, pistol(g).speed);
    ev = run(g, Math.round(reload * 60) + 2);
    expect(weaponEv(ev, "reloaded").length).toBe(1);
    const mag = magSize(pistol(g));
    expect(g.state.open!.arsenal).toMatchObject({ mag, magMax: mag, reload: 1 });
    expect(g.state.open!.arsenal!.reserve.pistol).toBe(per - mag);
    // Three shots, then Reload tops it up from the reserve.
    let shots = 0;
    for (let i = 0; i < 3; i++) shots += attacks(tap(g, Button.Attack, AIM).concat(run(g, 30)), "pistol");
    expect(shots).toBe(3);
    expect(g.state.open!.arsenal!.mag).toBe(mag - 3);
    ev = tap(g, Button.Reload);
    expect(weaponEv(ev, "reload").length).toBe(1);
    expect(g.state.open!.arsenal!.reload).toBeLessThan(1);
    // Firing during a reload does nothing.
    expect(attacks(tap(g, Button.Attack, AIM), "pistol")).toBe(0);
    run(g, Math.round(reload * 60) + 2);
    expect(g.state.open!.arsenal!.mag).toBe(Math.min(mag, per - mag + mag - 3));
    // Hold the trigger until everything is spent: every round fires once, then the fists take over.
    const total = g.state.open!.arsenal!.mag + (g.state.open!.arsenal!.reserve.pistol ?? 0);
    ev = run(g, 60 * 12, { buttons: Button.Attack, ...AIM });
    expect(attacks(ev, "pistol")).toBe(total);
    expect(weaponEv(ev, "empty").length).toBeGreaterThan(0);
    expect(g.state.player.weapons.primary).toBe("fists");
    // In an open world held melee repeats too, so the fists already answer the held trigger; after it, a tap swings once.
    expect(attacks(ev, "fists")).toBeGreaterThan(0);
    run(g, 60);
    expect(attacks(tap(g, Button.Attack, AIM), "fists")).toBe(1);
    expect(g.state.open!.arsenal!.weapons[g.state.open!.arsenal!.current]).toBe("pistol");
  });

  it("switching away cancels a reload; the special slot uses its own ammo", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ items: { chits: 40, pistol_ammo: 30 } });
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    run(g, 1, { buttons: Button.Attack, ...AIM });
    run(g, 1);
    tap(g, Button.Reload);
    tap(g, Button.Prev);
    expect(crime(g).reload.pistol).toBeUndefined();
    // Two firebombs at the start: two throws, then an empty click.
    const ev = run(g, 60 * 6, { buttons: Button.Special, ...AIM });
    expect(attacks(ev, "firebomb")).toBe(2);
    expect(weaponEv(ev, "empty").some((e) => e.t === "weapon" && e.weapon === "firebomb")).toBe(true);
  });

  it("ranged_auto fires ARSENAL.autoRate[speed] shots a second while held", () => {
    const g = city();
    onRoad(g, 120.5);
    giveItem(g, "smg_ammo", 2);
    giveItem(g, "smg_item", 1);
    run(g, 1);
    const smg = g.spec.weapons.find((w) => w.id === "smg")!;
    const ev = run(g, 60, { buttons: Button.Attack, ...AIM });
    const rate = t5(ARSENAL.autoRate, smg.speed);
    expect(Math.abs(attacks(ev, "smg") - rate)).toBeLessThanOrEqual(1);
    expect(ev.filter((e) => e.t === "shoot" || e.t === "spawn").length).toBeGreaterThanOrEqual(0);
  });

  it("ranged_spray hurts what is in its cone and nothing behind", () => {
    const g = city((s) => {
      s.weapons.push({ id: "hose", name: "Pressure Hose", kind: "ranged_spray", look: { tags: "hose" }, damage: 3, speed: 3, range: 2, knockback: 1, element: "none", count: 1, spread: 50, pierce: 0, bounce: 0, homing: false, arc: false, ammo: "smg_ammo", mag: 3 });
      s.items.push({ id: "hose_item", name: "Hose", kind: "weapon", look: { tags: "hose" }, ref: "hose", desc: "", n: 0 });
    });
    onRoad(g, 120.5);
    giveItem(g, "smg_ammo", 1);
    giveItem(g, "hose_item", 1);
    run(g, 1);
    const front = put(g, "gull_deckhand", 122);
    const back = put(g, "gull_deckhand", 118.5);
    const hp0 = front.hp;
    const ev = run(g, 30, { buttons: Button.Attack, ...AIM });
    expect(attacks(ev, "hose")).toBeGreaterThan(2);
    expect(front.hp).toBeLessThan(hp0);
    expect(back.hp).toBe(back.maxHp);
  });
});

describe("shops and pickups", () => {
  it("buying ammo gives ARSENAL.pickup rounds and announces the money", () => {
    const g = city();
    g.state.mode = "playing";
    g.d.state.shop = { npc: "dix_halloran", items: [{ item: "pistol_ammo", price: 20, affordable: true }] };
    g.d.state.mode = "shop";
    const ev = run(g, 1);
    const ev2 = (() => {
      g.step(input({ ui: { type: "shop_buy", item: "pistol_ammo" } }));
      return g.drainEvents();
    })();
    expect(g.state.player.inventory.pistol_ammo).toBe(t5(ARSENAL.pickup, 2));
    expect(ev.concat(ev2).find((e) => e.t === "money")).toMatchObject({ n: -20, total: 20 });
  });
});

describe("without the arsenal", () => {
  it("open worlds with arsenal off keep the slot model and guns never run dry", () => {
    const g = city((s) => {
      s.open!.arsenal = false;
      s.player.primary = "pistol";
    });
    onRoad(g, 120.5);
    expect(g.state.open!.arsenal).toBeNull();
    const ev = run(g, 60 * 8, { buttons: Button.Attack, ...AIM });
    expect(attacks(ev, "pistol")).toBeGreaterThan(15);
    giveItem(g, "shotgun_item", 1);
    expect(g.state.player.weapons.secondary === "shotgun" || g.state.player.weapons.primary === "shotgun").toBe(true);
  });

  it("games without spec.open: a weapon that names ammo still never runs dry, and nothing is stored for the crime system", () => {
    const make = (ammo: boolean) => {
      const spec = bareSpec("top", (s) => {
        s.items.push({ id: "rounds", name: "Rounds", kind: "key", look: { tags: "x" }, desc: "", ref: "", n: 0 });
        s.weapons.push({ id: "gun", name: "Gun", kind: "ranged_shot", look: { tags: "x" }, damage: 3, speed: 5, range: 3, knockback: 2, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false, ...(ammo ? { ammo: "rounds", mag: 1 } : {}) });
        s.player.primary = "gun";
      });
      return testGame(spec, world({ map: OPEN_TOP }, "top"));
    };
    const a = make(true);
    const b = make(false);
    let shots = 0;
    for (let i = 0; i < 600; i++) {
      const f = input({ buttons: Button.Attack, aimX: 1 });
      a.step(f);
      b.step(f);
      shots += attacks(a.drainEvents(), "gun");
      b.drainEvents();
    }
    expect(shots).toBeGreaterThan(ARSENAL.mag[0]! * 3);
    expect(stateHash(a)).toBe(stateHash(b));
    expect(a.d.ow?.crime).toBeUndefined();
  });
});

describe("save and load", () => {
  it("a game saved mid-reload with a wanted level continues identically", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ items: { chits: 300, pistol_ammo: 40 }, wanted: 2, godMode: true });
    crime(g).spawnT = 0;
    giveItem(g, "pistol_item", 1);
    run(g, 60, { buttons: Button.Attack, ...AIM });
    tap(g, Button.Reload);
    const saved = g.save();
    const h = new Game({ spec: g.spec, world: openTestWorld(g.spec, 1, { camps: 0 }), seed: 1, autostart: true });
    h.load(saved);
    const step = (x: Game, i: number) => x.step(input({ buttons: i % 50 < 25 ? Button.Attack : 0, moveX: i % 200 < 100 ? 1 : -1, ...AIM }));
    for (let i = 0; i < 900; i++) {
      step(g, i);
      step(h, i);
    }
    expect(stateHash(h)).toBe(stateHash(g));
    expect(JSON.stringify(h.d.ow!.crime)).toBe(JSON.stringify(g.d.ow!.crime));
  });
});

describe("shared ammo", () => {
  it("two guns that load one item share its rounds: magazines and reserve add up to what is held", () => {
    const g = city((s) => (s.weapons.find((w) => w.id === "smg")!.ammo = "pistol_ammo"));
    onRoad(g, 120.5);
    g.inject({ items: { pistol_ammo: 20 } });
    giveItem(g, "pistol_item", 1);
    giveItem(g, "smg_item", 1);
    run(g, 2);
    g.step(input({ ui: { type: "select_weapon", weapon: "smg" } }));
    run(g, 2);
    const sum = () => {
      const c = crime(g);
      const held = g.state.player.inventory.pistol_ammo ?? 0;
      const reserve = g.state.open!.arsenal!.reserve;
      // Each gun's reserve is the same pile: what neither magazine holds.
      expect(reserve.pistol).toBe(reserve.smg);
      return (c.mags.pistol ?? 0) + (c.mags.smg ?? 0) + (reserve.pistol ?? 0) - held;
    };
    expect(sum()).toBe(0);
    run(g, 60, { ...AIM, buttons: Button.Attack });
    expect(sum()).toBe(0);
    g.step(input({ ui: { type: "select_weapon", weapon: "pistol" } }));
    run(g, 120, { ...AIM, buttons: Button.Reload });
    expect(sum()).toBe(0);
  });
});

/** #130 (Fog and Rye): a story revolver in the secondary slot started empty, its reward copy added nothing, the tutorial said to fire it and a new gun stayed holstered. */
describe("guns arrive loaded (#130)", () => {
  // The game's shape: a gun in the secondary slot with no rounds among the starting items.
  const fog = () => city((s) => (s.player.secondary = "pistol"));
  const mag = (g: Game) => magSize(pistol(g));
  const loaded = (g: Game) => crime(g).mags.pistol ?? 0;

  it("a starting secondary gun has a full magazine", () => {
    const g = fog();
    run(g, 1);
    expect(loaded(g)).toBe(mag(g));
    expect(g.state.player.inventory.pistol_ammo).toBe(mag(g));
  });

  it("the story's copy of an owned gun loads it to full, joins the wheel and is drawn", () => {
    const g = fog();
    run(g, 1);
    takeItem(g, "pistol_ammo", 99);
    run(g, 1);
    expect(loaded(g)).toBe(0);
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    expect(loaded(g)).toBe(mag(g));
    expect(g.state.open!.arsenal!.weapons).toEqual(["fists", "pistol"]);
    expect(g.state.open!.arsenal!.weapons[g.state.open!.arsenal!.current]).toBe("pistol");
    expect(g.state.player.weapons.primary).toBe("pistol");
    // Another copy with the magazine full: a magazine of reserve.
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    expect(g.state.open!.arsenal!.reserve.pistol).toBe(mag(g));
  });

  it("holding a gun with nothing left to fire, a new gun is drawn, loaded", () => {
    const g = fog();
    giveItem(g, "pistol_item", 1);
    run(g, 1);
    takeItem(g, "pistol_ammo", 99);
    run(g, 1);
    expect(g.state.player.weapons.primary).toBe("fists");
    giveItem(g, "smg_item", 1);
    run(g, 1);
    const a = g.state.open!.arsenal!;
    expect(a.weapons).toEqual(["fists", "pistol", "smg"]);
    expect(a.weapons[a.current]).toBe("smg");
    expect(a.mag).toBe(magSize(g.spec.weapons.find((w) => w.id === "smg")!));
    expect(g.state.player.weapons.primary).toBe("smg");
  });

  it("thrown weapons keep counting what is carried: no free bombs", () => {
    const g = city();
    run(g, 1);
    expect(g.state.player.inventory.firebombs).toBe(2);
  });

  it("the lesson for a gun with no rounds says where to get them instead of saying to fire it", () => {
    const g = fog();
    run(g, 1);
    expect(hintText(g, "secondary")).toBe("Press {secondary} to fire the Pistol.");
    takeItem(g, "pistol_ammo", 99);
    run(g, 1);
    expect(hintText(g, "secondary")).toBe("The Pistol has no rounds. Buy Pistol Rounds from Dix.");
    expect(hintText(g, "weapon:pistol")).toBe("The Pistol has no rounds. Buy Pistol Rounds from Dix.");
  });
});

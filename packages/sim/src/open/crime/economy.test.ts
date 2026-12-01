/** Money: the garage, drops in turf districts, money events, and the city loop on foot. */
import { describe, expect, it } from "vitest";
import { Button, ECONOMY, WANTED, districtAt, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import { damage } from "../../combat/damage";
import { playerDie } from "../../modes";
import { input, run, tap, until } from "../../testing";
import { live, place } from "../core/test-helpers";
import { crime } from "./data";
import { garagePrice } from "./economy";
import { reportCrime } from "./wanted";
import { city, onRoad, put } from "./test-helpers";

const garage = (g: ReturnType<typeof city>) => live(g).find((e) => e.kind === "object" && e.variant === "garage")!;

describe("garage", () => {
  it("clears the wanted level for ECONOMY.price[garage] and says so; without the money it refuses", () => {
    const g = city();
    const gar = garage(g);
    expect(gar).toBeDefined();
    place(g, gar.x, gar.y + 1);
    g.inject({ wanted: 2, items: { chits: garagePrice() - 1 } });
    run(g, 2);
    expect(gar.flags & 1024).toBeTruthy(); // Flag.Interactable: the garage offers itself while wanted
    let ev = tap(g, Button.Interact);
    expect(crime(g).stars).toBe(2);
    expect(ev.some((e) => e.t === "toast" && /costs/.test(e.text))).toBe(true);
    g.inject({ items: { chits: garagePrice() + 10 } });
    run(g, 20);
    ev = tap(g, Button.Interact);
    expect(crime(g).stars).toBe(0);
    expect(g.state.player.inventory.chits).toBe(10);
    expect(ev.find((e) => e.t === "money")).toMatchObject({ n: -garagePrice(), total: 10 });
    expect(ev.find((e) => e.t === "wanted")).toMatchObject({ level: 0, from: 2 });
    // Not wanted: nothing to offer.
    run(g, 2);
    expect(gar.flags & 1024).toBeFalsy();
  });
});

describe("money", () => {
  it("faction members defeated in a turf district drop ECONOMY.drop[toughness]; outside turf nothing", () => {
    const g = city();
    const o = g.area.open!;
    const harbor = o.districts.find((d) => d.regionId === "harbor_row")!;
    const at = { x: harbor.rect.x + 2.5, y: 33.5 };
    expect(districtAt(g.area, at.x, at.y)).toBe("harbor_row");
    place(g, at.x, at.y);
    const e = put(g, "gull_hook", at.x + 1.5, at.y);
    run(g, 1);
    damage(g, e, 9999, { source: g.player.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });
    run(g, 1);
    const drops = live(g).filter((x) => x.kind === "pickup" && x.ref === "chits" && Math.hypot(x.x - e.x, x.y - e.y) < 0.5) as Entity[];
    expect(drops.some((d) => d.obj?.n === ECONOMY.drop[3])).toBe(true);
    // Old Quarter has no turf.
    onRoad(g, 40.5);
    const f = put(g, "gull_hook", 42.5);
    run(g, 1);
    damage(g, f, 9999, { source: g.player.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });
    run(g, 1);
    // (the spec's own chance drop of one chit may still fall)
    expect(live(g).some((x) => x.kind === "pickup" && x.obj?.n === ECONOMY.drop[3] && Math.hypot(x.x - f.x, x.y - f.y) < 0.5)).toBe(false);
  });

  it("the death cost is announced once (the core's event), and the money view follows", () => {
    const g = city();
    onRoad(g, 120.5);
    g.inject({ items: { chits: 200 } });
    const ev: SimEvent[] = run(g, 1);
    playerDie(g);
    ev.push(...run(g, 3));
    g.step(input({ ui: { type: "respawn" } }));
    ev.push(...g.drainEvents(), ...run(g, 3));
    const lost = Math.floor((200 * ECONOMY.deathCost[1]!) / 100);
    expect(ev.filter((e) => e.t === "money")).toEqual([{ t: "money", n: -lost, total: 200 - lost }]);
    expect(g.state.open!.money).toBe(200 - lost);
  });
});

describe("the city on foot", () => {
  it("a theft in front of the law, an escape out of sight and the circle, then a gun bought at the armory", () => {
    const g = city();
    g.inject({ godMode: true });
    // S2 reports thefts of vehicles; on foot the crime system takes the report directly.
    onRoad(g, 120.5);
    put(g, "watch_officer", 128.5);
    run(g, 2);
    for (let i = 0; i < 3; i++) reportCrime(g, "theft", g.player.x, g.player.y);
    run(g, 1);
    expect(crime(g).stars).toBe(1);
    crime(g).spawnT = 0;
    // Run: west along the road, then south down the avenue, and keep going until the stars fade.
    const start = { x: g.player.x, y: g.player.y };
    const t = until(g, (s) => (s as typeof g).state.open!.wanted!.level === 0, 60 * 90, (s) => {
      const p = (s as typeof g).player;
      return p.x > 34 ? { moveX: -1, moveY: 0, buttons: Button.Dash } : { moveX: 0, moveY: p.y < 230 ? 1 : -1, buttons: Button.Dash };
    });
    const law = live(g).filter((e) => e.kind === "enemy" && e.alive).map((e) => [e.ref, Math.round(e.x), Math.round(e.y), !!e.ai.owPur, e.active]);
    expect(t, JSON.stringify({ c: { ...crime(g), rep: 0 }, p: [g.player.x, g.player.y], law })).toBeGreaterThan(0);
    expect(Math.hypot(g.player.x - start.x, g.player.y - start.y)).toBeGreaterThan(WANTED.searchRadius[1]!);
    // Dix sells the pistol; buying it puts it on the wheel with its first magazine empty.
    const dix = live(g).find((e) => e.kind === "npc" && e.ref === "dix_halloran")!;
    place(g, dix.x - 0.8, dix.y);
    g.inject({ items: { chits: 200 } });
    run(g, 2);
    let ev = tap(g, Button.Interact);
    for (let i = 0; i < 10 && g.state.mode !== "shop"; i++) ev = ev.concat(tap(g, Button.Interact));
    expect(g.state.mode).toBe("shop");
    g.step(input({ ui: { type: "shop_buy", item: "pistol_item" } }));
    g.step(input({ ui: { type: "shop_buy", item: "pistol_ammo" } }));
    g.step(input({ ui: { type: "close" } }));
    ev = ev.concat(g.drainEvents(), run(g, 120));
    expect(g.state.open!.arsenal!.weapons).toContain("pistol");
    expect(g.state.player.weapons.primary).toBe("pistol");
    expect(g.state.open!.arsenal!.mag).toBeGreaterThan(0);
    expect(g.state.player.inventory.chits).toBe(200 - 60 - 20);
    expect(ev.filter((e) => e.t === "money").reduce((a, e) => a + (e.t === "money" ? e.n : 0), 0)).toBe(-80);
  });
});

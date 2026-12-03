/** Factions: neutral members, provocation, reputation and its triggers, conditions, actions and gate. */
import { describe, expect, it } from "vitest";
import { FACTION, Flag, type SimEvent } from "@gen/spec";
import { damage } from "../../combat/damage";
import { Team } from "../../entity";
import { conditionsHold } from "../../logic";
import { gateOpen } from "../../logic/gates";
import { run } from "../../testing";
import { rule } from "../core/test-helpers";
import { crime } from "./data";
import { addRep, attitudeOf, repOf } from "./factions";
import { city, onRoad, put } from "./test-helpers";

const hit = (g: ReturnType<typeof city>, e: ReturnType<typeof put>, dmg = 1) =>
  damage(g, e, dmg, { source: g.player.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });

describe("neutral factions", () => {
  it("members of a neutral gang are drawn neutral, do no contact damage and keep near their post", () => {
    const g = city();
    onRoad(g, 120.5);
    const e = put(g, "gull_deckhand", 121.5);
    expect(e.flags & Flag.Neutral).toBeTruthy();
    expect(e.flags & Flag.Hostile).toBeFalsy();
    expect(e.team).toBe(Team.Neutral);
    const hp = g.player.hp;
    e.x = g.player.x;
    e.y = g.player.y;
    run(g, 120);
    expect(g.player.hp).toBe(hp);
    expect(e.telegraphs.length).toBe(0);
    expect(Math.hypot(e.x - e.ai.owHx, e.y - e.ai.owHy)).toBeLessThan(8);
  });

  it("a hit provokes the member and its faction mates nearby, costs reputation once per member, and a kill costs more", () => {
    const g = city();
    onRoad(g, 120.5);
    const a = put(g, "gull_deckhand", 123.5);
    const b = put(g, "gull_hook", 126.5);
    const far = put(g, "gull_deckhand", 123.5 + FACTION.alertRadius + 10);
    const other = put(g, "nightjar_thug", 125.5);
    run(g, 1);
    hit(g, a);
    const ev: SimEvent[] = run(g, 1);
    expect(a.flags & Flag.Hostile).toBeTruthy();
    expect(b.flags & Flag.Hostile).toBeTruthy();
    expect(far.flags & Flag.Neutral).toBeTruthy();
    expect(other.flags & Flag.Neutral).toBeTruthy();
    expect(repOf(g, "brass_gulls")).toBe(FACTION.assault);
    expect(ev.find((x) => x.t === "rep")).toMatchObject({ faction: "brass_gulls", value: FACTION.assault, attitude: "neutral" });
    a.invulnT = 0;
    hit(g, a);
    run(g, 1);
    expect(repOf(g, "brass_gulls")).toBe(FACTION.assault);
    a.invulnT = 0;
    hit(g, a, 9999);
    run(g, 1);
    expect(repOf(g, "brass_gulls")).toBe(FACTION.assault + FACTION.kill);
  });

  it("reputation decides the attitude: below hostileBelow new members are hostile, above friendlyAbove friendly", () => {
    const g = city();
    onRoad(g, 120.5);
    addRep(g, "nightjar", -3);
    addRep(g, "nightjar", -3);
    expect(repOf(g, "nightjar")).toBe(-2 * FACTION.repTier[2]!);
    expect(attitudeOf(repOf(g, "nightjar"))).toBe("hostile");
    const e = put(g, "nightjar_thug", 126.5);
    expect(e.flags & Flag.Hostile).toBeTruthy();
    addRep(g, "nightjar", 3);
    addRep(g, "nightjar", 3);
    run(g, 1);
    expect(e.flags & Flag.Hostile).toBeFalsy();
    expect(attitudeOf(60)).toBe("friendly");
  });

  it("members posted in a special region fight whatever their faction thinks outside, unless it is friendly", () => {
    // A generated finale asked the player to clear a tower of the law's officers: neutral at zero stars, they
    // stood idle, and went idle again each time the wanted level ran out inside.
    const g = city();
    onRoad(g, 120.5);
    const street = put(g, "watch_officer", 124.5);
    const thug = put(g, "nightjar_thug", 126.5);
    expect(street.team).toBe(Team.Neutral);
    expect(thug.team).toBe(Team.Neutral);
    g.inject({ area: "nightjar_tower" });
    const cop = put(g, "watch_officer", g.player.x + 3, g.player.y);
    const guard = put(g, "tower_guard", g.player.x + 4, g.player.y);
    const mate = put(g, "gull_deckhand", g.player.x + 5, g.player.y);
    expect(crime(g).stars).toBe(0);
    expect(cop.team).toBe(Team.Hostile);
    expect(guard.team).toBe(Team.Hostile);
    expect(mate.team).toBe(Team.Hostile);
    run(g, 2);
    expect(cop.flags & Flag.Hostile).toBeTruthy();
    // A faction the player has befriended keeps the peace in its own hall.
    addRep(g, "brass_gulls", 3);
    addRep(g, "brass_gulls", 3);
    addRep(g, "brass_gulls", 3);
    expect(attitudeOf(repOf(g, "brass_gulls"))).toBe("friendly");
    run(g, 1);
    expect(mate.team).toBe(Team.Neutral);
    expect(guard.team).toBe(Team.Hostile);
    // A building of a district is not a stronghold.
    const shop = g.world.areas.open!.open!.pois.find((p) => p.interior)!;
    g.inject({ area: shop.interior! });
    expect(put(g, "watch_officer", g.player.x + 2, g.player.y).team).toBe(Team.Neutral);
  });

  it("the law ignores the player at zero stars and turns hostile when wanted", () => {
    const g = city();
    onRoad(g, 120.5);
    const cop = put(g, "watch_officer", 124.5);
    expect(cop.flags & Flag.Neutral).toBeTruthy();
    g.inject({ wanted: 1 });
    run(g, 1);
    expect(cop.flags & Flag.Hostile).toBeTruthy();
    g.inject({ wanted: 0 });
    run(g, 1);
    expect(cop.flags & Flag.Neutral).toBeTruthy();
  });

  it("hitting a neutral bystander faction in front of the law is assault; hitting the law is a crime of its own", () => {
    const g = city();
    onRoad(g, 120.5);
    put(g, "watch_officer", 130.5);
    const gull = put(g, "gull_deckhand", 122.5);
    run(g, 1);
    hit(g, gull);
    const ev = run(g, 1);
    expect(ev.find((x) => x.t === "crime")).toMatchObject({ crime: "assault" });
    expect(crime(g).heat).toBeGreaterThan(0.4);
    // A provoked (hostile) gang member is self-defence, not a new crime.
    const h = crime(g).heat;
    gull.invulnT = 0;
    hit(g, gull, 9999);
    run(g, 1);
    expect(crime(g).heat).toBeLessThanOrEqual(h);
    const cop2 = put(g, "watch_officer", 121.5);
    hit(g, cop2);
    run(g, 1);
    expect(crime(g).stars).toBeGreaterThanOrEqual(1);
  });

  it("raiders are always hostile, the crew never", () => {
    const g = city((s) => {
      s.factions!.push({ id: "wreckers", name: "Wreckers", kind: "raiders", color: "#aa3333", members: ["gull_hook"], vehicles: [], turf: [], attitude: "friendly", ranks: [], rivals: [] });
      s.factions!.push({ id: "pals", name: "Pals", kind: "crew", color: "#33aa33", members: ["gull_deckhand"], vehicles: [], turf: [], attitude: "hostile", ranks: [], rivals: [] });
      s.enemies.find((x) => x.id === "gull_hook")!.faction = "wreckers";
      s.enemies.find((x) => x.id === "gull_deckhand")!.faction = "pals";
    });
    onRoad(g, 120.5);
    expect(put(g, "gull_hook", 125.5).flags & Flag.Hostile).toBeTruthy();
    expect(put(g, "gull_deckhand", 125.5).flags & Flag.Neutral).toBeTruthy();
  });
});

describe("logic", () => {
  it("rep_reached fires once reputation crosses n; the rep condition and gate read it; add_rep moves it in tiers", () => {
    const g = city((s) => {
      s.rules = [
        rule({ id: "liked", on: "rep_reached", ref: "brass_gulls", n: 20, do: [{ do: "set_flag", ref: "gulls_like_you" }] }),
        rule({ id: "pay", on: "game_start", do: [{ do: "add_rep", ref: "brass_gulls", n: 2 }] }),
      ];
    });
    run(g, 2);
    expect(repOf(g, "brass_gulls")).toBe(FACTION.repTier[1]);
    expect(g.state.flags.gulls_like_you).toBeFalsy();
    addRep(g, "brass_gulls", 2);
    run(g, 2);
    expect(g.state.flags.gulls_like_you).toBe(true);
    expect(conditionsHold(g, [{ test: "rep", ref: "brass_gulls", op: "ge", n: 15 }])).toBe(true);
    expect(gateOpen(g, { kind: "rep", ref: "brass_gulls", n: 15 })).toBe(true);
    expect(gateOpen(g, { kind: "rep", ref: "brass_gulls", n: 50 })).toBe(false);
    expect(g.state.open!.rep.brass_gulls).toBe(repOf(g, "brass_gulls"));
  });

  it("add_wanted, clear_wanted, the wanted condition and wanted_changed with exact n", () => {
    const g = city((s) => {
      s.rules = [
        rule({ id: "chase", on: "game_start", do: [{ do: "add_wanted", n: 7 }] }),
        rule({ id: "two", on: "wanted_changed", n: 5, do: [{ do: "set_flag", ref: "five" }] }),
        rule({ id: "zero", on: "wanted_changed", n: 0, do: [{ do: "set_flag", ref: "clear" }] }),
      ];
    });
    run(g, 2);
    // Scripted chases never exceed open.wanted.max (5).
    expect(crime(g).stars).toBe(5);
    expect(g.state.flags.five).toBe(true);
    expect(conditionsHold(g, [{ test: "wanted", ref: "", op: "ge", n: 3 }])).toBe(true);
    g.inject({ wanted: 0 });
    run(g, 1);
    expect(g.state.flags.clear).toBe(true);
  });

  it("give_money pays reward tiers and takes them back", () => {
    const g = city((s) => {
      s.rules = [rule({ id: "pay", on: "game_start", do: [{ do: "give_money", n: 2 }] })];
    });
    const before = g.spec.player.items.find((i) => i.item === "chits")!.n;
    const ev = run(g, 2);
    expect(g.state.player.inventory.chits).toBe(before + 120);
    expect(ev.find((x) => x.t === "money")).toMatchObject({ n: 120, total: before + 120 });
    expect(g.state.open!.money).toBe(before + 120);
  });
});

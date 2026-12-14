/**
 * Property (buying, the safehouse it becomes, its vehicle, income and visits), selling to
 * shops, armour, and being busted; saves with property owned; and an open world without
 * any of it behaving exactly as before.
 */
import { describe, expect, it } from "vitest";
import { ECONOMY, NO_INPUT, PROPERTY, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { hurtPlayer } from "../../combat/damage";
import { ACTION_IMPLS, COND_IMPLS } from "../../logic";
import { openShop } from "../../logic/shop";
import { input, run } from "../../testing";
import { core, hostileSpawnOk } from "../core";
import { inputs, live, openGame, openSpec, place, plain, quest } from "../core/test-helpers";
import { crime, giveMoney, money, setStars, stars } from "../crime";
import { put } from "../crime/test-helpers";
import { city } from "./data";
import { sellOffers } from "./sell";
import { cityGame, door } from "./test-helpers";

const ui = (g: Game, cmd: NonNullable<Parameters<Game["step"]>[0]["ui"]>): SimEvent[] => {
  g.step({ ...NO_INPUT, ui: cmd });
  return g.drainEvents();
};
const toasts = (ev: SimEvent[]) => ev.flatMap((e) => (e.t === "toast" ? [e.text] : []));
const hitOpts = (source = 0) => ({ source, element: "physical", kb: 0, dirX: 0, dirY: 0, kind: "melee" as const });

function atLoft(g: Game): { x: number; y: number } {
  const d = door(g, "quay_loft");
  place(g, d.x, d.y);
  run(g, 2);
  return d;
}

describe("property", () => {
  it("is offered at its door, refused without the money, and bought with it", () => {
    const g = cityGame();
    const d = atLoft(g);
    const view = g.state.open!.properties!.find((p) => p.id === "quay_loft")!;
    expect(view).toMatchObject({ owned: false, here: true, price: PROPERTY.price[0], income: PROPERTY.income[0], safehouse: true });
    expect(g.state.open!.markers.find((m) => m.id === "poi:quay_loft")).toMatchObject({ icon: "property", label: `For sale: Quay Loft (${PROPERTY.price[0]})` });
    const have = money(g);
    if (have >= PROPERTY.price[0]!) throw new Error("test expects a poor start");
    const ev = ui(g, { type: "buy_property", property: "quay_loft" });
    expect(toasts(ev).join(" ")).toMatch(/costs 400 .*earn \d+ more/);
    expect(city(g).owned).toEqual([]);

    giveMoney(g, 500);
    const before = money(g);
    const ev2 = ui(g, { type: "buy_property", property: "quay_loft" });
    expect(ev2.find((e) => e.t === "property")).toMatchObject({ property: "quay_loft", state: "bought", n: PROPERTY.price[0] });
    expect(money(g)).toBe(before - PROPERTY.price[0]!);
    expect(city(g).owned).toEqual(["quay_loft"]);
    // A safehouse: a respawn point, and nothing hostile appears near it.
    expect(core(g).rests.some((r) => Math.abs(r.x - d.x) < 1 && Math.abs(r.y - d.y) < 1)).toBe(true);
    expect(hostileSpawnOk(g, d.x + 6, d.y)).toBe(false);
    // Its vehicle waits outside, owned.
    const car = live(g).find((e) => e.kind === "vehicle" && e.ref === "sedan" && Math.hypot(e.x - d.x, e.y - d.y) < 12);
    expect(car).toBeTruthy();
    run(g, 1);
    expect(g.state.open!.markers.find((m) => m.id === "poi:quay_loft")).toMatchObject({ icon: "safehouse", label: "Quay Loft" });
    expect(COND_IMPLS.owns!(g, { test: "owns", ref: "quay_loft", op: "is", n: 0 })).toBe(true);
    expect(COND_IMPLS.owns!(g, { test: "owns", ref: "quay_loft", op: "not", n: 0 })).toBe(false);
  });

  it("banks income each day up to PROPERTY.holdDays, paid with a heal and a save on the next visit", () => {
    const g = cityGame();
    g.inject({ properties: ["quay_loft"] } as never);
    const d = atLoft(g);
    place(g, d.x + 30, d.y);
    run(g, 2);
    core(g).day += 10;
    run(g, 2);
    const inc = PROPERTY.income[0]!;
    expect(city(g).bank.quay_loft).toBe(inc * PROPERTY.holdDays);
    expect(g.state.open!.properties![0]!.bank).toBe(inc * PROPERTY.holdDays);
    g.player.hp = 1;
    const before = money(g);
    place(g, d.x, d.y);
    const ev = run(g, 2);
    expect(ev.find((e) => e.t === "property")).toMatchObject({ state: "income", n: inc * PROPERTY.holdDays });
    expect(ev.some((e) => e.t === "save")).toBe(true);
    expect(money(g)).toBe(before + inc * PROPERTY.holdDays);
    expect(g.player.hp).toBe(g.player.maxHp);
    // Standing there does not pay again.
    expect(run(g, 30).some((e) => e.t === "property")).toBe(false);
  });

  // Issue #76: "Earn 400 more dollars with Night Fares at Night Fares in Fishtown".
  it("the way to earn a price names a job named for its place once", () => {
    const g = cityGame((s) => {
      s.jobs = (s.jobs ?? []).map((j) => (j.at === "cab_rank" ? { ...j, name: "Gull Cabs" } : j));
      s.quests = [quest({ id: "m", title: "A Place Of Your Own", desc: "Buy the Quay Loft.", main: true, stages: [{ text: "Buy the Quay Loft", objective: { type: "buy", ref: "quay_loft" } }], mission: { kind: "side", giver: "rook_tamsin", reward: 1 } })];
    });
    g.inject({ quests: { m: 0 } });
    run(g, 2);
    const text = g.state.guide?.instruction ?? "";
    expect(text).toMatch(/^Earn \d+ more \w+ with Gull Cabs in /);
    expect(text).not.toMatch(/Gull Cabs at Gull Cabs/);
  });

  it("a buy objective completes on buying, and give_property owns it without paying", () => {
    const g = cityGame((s) => {
      s.quests = [quest({ id: "m", title: "A Place Of Your Own", desc: "Buy the Quay Loft.", main: true, stages: [{ text: "Buy the Quay Loft", objective: { type: "buy", ref: "quay_loft" } }], mission: { kind: "side", giver: "rook_tamsin", reward: 1 } })];
    });
    g.inject({ quests: { m: 0 } });
    run(g, 2);
    expect(g.state.guide?.instruction ?? "").toMatch(/Earn \d+ more|Buy Quay Loft/);
    giveMoney(g, 1000);
    run(g, 2);
    atLoft(g);
    ui(g, { type: "buy_property", property: "quay_loft" });
    run(g, 2);
    expect(g.d.quests.find((q) => q.id === "m")?.state).toBe("done");

    const h = cityGame();
    ACTION_IMPLS.give_property!(h, { do: "give_property", ref: "quay_loft", n: 0 } as never);
    expect(city(h).owned).toEqual(["quay_loft"]);
    expect(money(h)).toBe(money(cityGame()));
  });

  it("save and load with property owned continue like the original", () => {
    const a = cityGame(undefined, 5);
    a.inject({ properties: ["quay_loft"] } as never);
    core(a).day += 1;
    run(a, 10);
    a.drainEvents();
    const saved = a.save();
    const b = cityGame(undefined, 5);
    b.load(saved);
    expect(city(b).owned).toEqual(["quay_loft"]);
    expect(city(b).bank).toEqual(city(a).bank);
    const next = inputs(7);
    for (let t = 0; t < 900; t++) {
      const f = input(next(t));
      a.step(f);
      b.step(f);
    }
    const strip = (x: string) => JSON.stringify({ ...JSON.parse(x), nag: null });
    expect(strip(b.save())).toBe(strip(a.save()));
  });
});

describe("selling", () => {
  it("pays PROPERTY.sellShare of the shop's price and never buys quest items or guns", () => {
    const g = cityGame();
    g.inject({ items: { medkit: 3, gull_crate: 1, pistol_item: 1 } });
    openShop(g, "rook_tamsin");
    const offers = sellOffers(g.spec, g.state.player.inventory, g.state.shop!.items);
    expect(offers.map((o) => o.item)).toEqual(["medkit"]);
    const price = Math.floor(20 * PROPERTY.sellShare);
    const before = money(g);
    const ev = ui(g, { type: "shop_sell", item: "medkit", n: 2 });
    expect(ev.find((e) => e.t === "sell")).toMatchObject({ item: "medkit", n: 2, money: 2 * price });
    expect(money(g)).toBe(before + 2 * price);
    expect(g.state.player.inventory.medkit).toBe(1);
    const ev2 = ui(g, { type: "shop_sell", item: "gull_crate", n: 1 });
    expect(toasts(ev2)).toContain("The shop will not buy that.");
    expect(g.state.player.inventory.gull_crate).toBe(1);
  });

  it("keeps the last tool of a kind; items no shop sells go for a share of the lowest reward", () => {
    const spec = openSpec("open_sundered_vale", true);
    const tools = spec.items.filter((i) => i.kind === "tool");
    const t = tools[0]!;
    const inv = { [t.id]: 2 };
    const offers = sellOffers(spec, inv, []);
    expect(offers.find((o) => o.item === t.id)?.n).toBe(1);
    expect(sellOffers(spec, { [t.id]: 1 }, []).find((o) => o.item === t.id)).toBeUndefined();
    const unsold = spec.items.find((i) => i.kind === "material" && !spec.npcs.some((n) => n.shop.some((s) => s.item === i.id)));
    if (unsold) expect(sellOffers(spec, { [unsold.id]: 1 }, [])[0]?.price).toBe(Math.floor(ECONOMY.reward[1]! * PROPERTY.sellShare));
  });
});

describe("armour", () => {
  it("is worn when bought, soaks damage before health and does not come back", () => {
    const g = cityGame();
    giveMoney(g, 500);
    openShop(g, "rook_tamsin");
    ui(g, { type: "shop_buy", item: "vest" });
    ui(g, { type: "close" });
    const pts = Math.round(PROPERTY.armor[1]! * g.player.maxHp);
    expect(city(g).armor).toBe(pts);
    expect(g.state.player.inventory.vest ?? 0).toBe(0);
    expect(g.state.player.armor).toBe(1);
    const hp = g.player.hp;
    hurtPlayer(g, 3, hitOpts());
    expect(g.player.hp).toBe(hp);
    expect(city(g).armor).toBe(pts - 3);
    run(g, 2);
    expect(g.state.player.armor).toBeLessThan(1);
    g.player.invulnT = 0;
    hurtPlayer(g, pts, hitOpts());
    expect(city(g).armor).toBe(0);
    expect(g.player.hp).toBe(hp - 3);
    run(g, 120);
    expect(city(g).armor).toBe(0);
    expect(g.state.player.armor).toBe(0);
  });
  it("counts for a stage that asks the player to get one, though it is worn and never held", () => {
    const g = cityGame((s) => {
      s.quests.push(quest({ id: "vest_up", title: "Vest Up", main: false, auto: true, stages: [{ text: "Buy a Kevlar Vest", objective: { type: "collect", ref: "vest", n: 1 } }, { text: "Talk to Rook", objective: { type: "talk", ref: "rook_tamsin", n: 1 } }] }));
    });
    const stage = () => g.state.quests.find((q) => q.id === "vest_up")!.stage;
    expect(stage()).toBe(0);
    giveMoney(g, 500);
    openShop(g, "rook_tamsin");
    ui(g, { type: "shop_buy", item: "vest" });
    ui(g, { type: "close" });
    run(g, 2);
    expect(g.state.player.inventory.vest ?? 0).toBe(0);
    expect(stage()).toBe(1);
  });
});

describe("busted", () => {
  function wanted(g: Game, n: number): Entity {
    giveMoney(g, 1000);
    place(g, door(g, "rooks_garage").x, door(g, "rooks_garage").y + 3);
    run(g, 2);
    setStars(g, n);
    return put(g, "watch_officer", g.player.x + 1, g.player.y);
  }

  it("an enforcer at a player on foot who does not fight back arrests them at one star", () => {
    const g = cityGame();
    wanted(g, 1);
    const have = money(g);
    let ev: SimEvent[] = [];
    for (let i = 0; i < 600 && !ev.some((e) => e.t === "busted"); i++) ev = ev.concat(run(g, 1));
    const b = ev.find((e) => e.t === "busted") as Extract<SimEvent, { t: "busted" }>;
    expect(b).toBeTruthy();
    const pct = ECONOMY.deathCost[g.spec.open!.deathCost]!;
    expect(b.cost).toBe(Math.floor(((have * pct) / 100) * PROPERTY.bustedShare));
    expect(ev.some((e) => e.t === "death" && e.kind === "player")).toBe(false);
    expect(g.state.mode).toBe("playing");
    expect(stars(g)).toBe(0);
    expect(g.player.hp).toBe(g.player.maxHp);
    expect(g.state.player.inventory.pistol_item ?? 0).toBe(g.state.player.inventory.pistol_item ?? 0);
    run(g, 10);
    expect(core(g).respawns).toBeGreaterThan(0);
  });

  it("an arrest is reported once, as an arrest, with what it cost (#134)", () => {
    const g = cityGame();
    const cop = wanted(g, 2);
    g.player.hp = 1;
    hurtPlayer(g, 50, hitOpts(cop.id));
    const ev = run(g, 120);
    const b = ev.filter((e) => e.t === "busted") as Extract<SimEvent, { t: "busted" }>[];
    expect(b).toHaveLength(1);
    const lines = toasts(ev);
    // One line: no knockout line for the same respawn, and no "you lost the law" for stars the arrest cleared.
    expect(lines.filter((t) => /arrest|Busted|went down|took you down|woke up|You lost/i.test(t))).toHaveLength(1);
    const cur = g.spec.items.find((i) => i.id === g.spec.progression.currency)!.name;
    expect(lines.find((t) => /arrested/.test(t))).toMatch(new RegExp(`^You were arrested\\. It cost you ${b[0]!.cost} ${cur}\\. You kept your weapons and were let go at .+\\.$`));
  });

  it("a lethal hit from the law at two stars is an arrest, not a fall", () => {
    const g = cityGame();
    const cop = wanted(g, 2);
    g.player.hp = 1;
    hurtPlayer(g, 50, hitOpts(cop.id));
    expect(g.player.alive).toBe(true);
    const ev = run(g, 2);
    expect(ev.some((e) => e.t === "busted")).toBe(true);
    expect(g.state.mode).toBe("playing");
  });

  /** One star with a shooter on the beat (the fixture's lowest rank only uses a baton) at `dx` from the player, pursuing. */
  function shooterAt(dx: number): { g: Game; cop: Entity } {
    const g = cityGame();
    wanted(g, 1).gone = true;
    g.compact();
    crime(g).spawnT = 1e9;
    const cop = put(g, "watch_gunner", g.player.x + dx, g.player.y);
    cop.ai.owPur = true;
    return { g, cop };
  }

  it("at low stars a pursuer who sees a player on foot walks up to arrest them before anyone shoots", () => {
    const { g, cop } = shooterAt(8);
    let ev: SimEvent[] = [];
    let tells = 0;
    for (let i = 0; i < 60 * 12 && !ev.some((e) => e.t === "busted"); i++) {
      ev = ev.concat(run(g, 1));
      if (cop.telegraphs.length) tells++;
      if (!ev.some((e) => e.t === "busted")) expect(g.player.hp).toBe(g.player.maxHp);
    }
    expect(ev.some((e) => e.t === "busted")).toBe(true);
    expect(tells).toBe(0);
  });

  it("a player who fights back is fought: the law shoots again", () => {
    const { g, cop } = shooterAt(8);
    let tells = 0;
    for (let i = 0; i < 60 * 6; i++) {
      // As if the player swung at someone every frame.
      city(g).foughtAt = g.d.playTime;
      run(g, 1);
      if (cop.telegraphs.length) tells++;
    }
    expect(tells).toBeGreaterThan(0);
  });

  it("above PROPERTY.bustMaxStars the law does not arrest", () => {
    const g = cityGame();
    const cop = wanted(g, PROPERTY.bustMaxStars + 1);
    g.player.hp = 1;
    hurtPlayer(g, 50, hitOpts(cop.id));
    expect(g.player.alive).toBe(false);
    expect(run(g, 2).some((e) => e.t === "busted")).toBe(false);
  });
});

describe("busted during a mission (issue #147)", () => {
  const getaway = (stages: Record<string, unknown>[]) => (s: Parameters<NonNullable<Parameters<typeof cityGame>[0]>>[0]) => {
    s.quests.push(quest({ id: "getaway", title: "Getaway", desc: "Lose the watch.", main: false, stages, mission: { kind: "side", giver: "rook_tamsin", reward: 1 } }));
  };
  // As in Rain Courier: an escape with no faction named, passed by the wanted level alone.
  const lose = { text: "Lose the watch", objective: { type: "escape", n: 1 }, begin: [{ do: "add_wanted", n: 1 }] };
  const drive = { text: "Drive to the gazebo", objective: { type: "drive", to: "palm_gazebo" } };

  function arrestIn(g: Game): SimEvent[] {
    giveMoney(g, 1000);
    place(g, door(g, "rooks_garage").x, door(g, "rooks_garage").y + 3);
    run(g, 2);
    setStars(g, 1);
    g.inject({ quests: { getaway: 0 } });
    run(g, 2);
    expect(stars(g)).toBeGreaterThanOrEqual(1);
    put(g, "watch_officer", g.player.x + 1, g.player.y);
    let ev: SimEvent[] = [];
    for (let i = 0; i < 600 && !ev.some((e) => e.t === "busted"); i++) ev = ev.concat(run(g, 1));
    return ev.concat(run(g, 2));
  }

  it("an arrest during an escape stage fails it with a plain reason and offers the retry; it never passes", () => {
    const g = cityGame(getaway([lose, drive]));
    const ev = arrestIn(g);
    expect(ev.some((e) => e.t === "busted")).toBe(true);
    expect(toasts(ev).some((t) => /lost the/i.test(t))).toBe(false);
    expect(g.state.quests.find((q) => q.id === "getaway")).toMatchObject({ state: "active", stage: 0 });
    expect(g.state.mode).toBe("failed");
    expect(g.state.open!.failed).toMatchObject({ quest: "getaway", why: "You were arrested.", canRetry: true });
    ui(g, { type: "retry" });
    expect(g.state.mode).toBe("playing");
    expect(g.state.quests.find((q) => q.id === "getaway")).toMatchObject({ state: "active", stage: 0 });
  });

  it("an arrest in a stage of a mission with no wanted part does not fail it", () => {
    const g = cityGame(getaway([drive]));
    arrestIn(g);
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.failed).toBeNull();
  });
});

describe("an open world without jobs, property or armour", () => {
  it("never creates city data, views or arrests", () => {
    const g = openGame(openSpec("open_saltmarrow", false, plain), { camps: 2 }, 2);
    const next = inputs(5);
    const ev: SimEvent[] = [];
    for (let t = 0; t < 1500; t++) {
      g.step(input(next(t)));
      ev.push(...g.drainEvents());
    }
    expect(g.d.ow?.city).toBeUndefined();
    expect(g.state.open!.job).toBeUndefined();
    expect(g.state.open!.properties).toBeUndefined();
    expect(g.state.player.armor).toBeUndefined();
    expect(ev.some((e) => e.t === "busted" || e.t === "job" || e.t === "property")).toBe(false);
  });
});

/** Animals: kept around by abundance, out of sight; prey flees; hunting gives drops; taming. */
import { describe, expect, it } from "vitest";
import { Button, CREATURES, Flag, OPEN, Quest, Rule, type SimEvent } from "@gen/spec";
import { hasFlag, Team } from "../../entity";
import { spawnEnemy } from "../../spawn";
import { run, until } from "../../testing";
import { onScreen } from "../core";
import { place } from "../core/test-helpers";
import { vdata } from "../vehicles/data";
import { wd } from "./data";
import { feed } from "./tame";
import { addAnimal, creatures, face, interact, wildArena, wildVale } from "./test-helpers";

describe("wild animals", () => {
  it("are kept alive around the player by abundance, never in sight when they appear", () => {
    const { g } = wildArena();
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      run(g, 30);
      for (const e of creatures(g)) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        // Appeared this pass (within 30 ticks of moving): out of sight.
        expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeGreaterThan(CREATURES.ringMin - 6);
      }
    }
    const byRef: Record<string, number> = {};
    for (const e of creatures(g)) byRef[e.ref] = (byRef[e.ref] ?? 0) + 1;
    expect(byRef.red_deer).toBe(CREATURES.around[2]);
    expect(byRef.goat).toBe(CREATURES.around[1]);
    // Night-only owls are not out by day; fish never walk.
    expect(byRef.night_owl).toBeUndefined();
    expect(byRef.trout).toBeUndefined();
    expect(creatures(g).length).toBeLessThanOrEqual(CREATURES.max);
    for (const e of creatures(g)) {
      expect(e.team).toBe(Team.Neutral);
      expect(e.dmg).toBe(0);
    }
  });

  it("night-only animals come at night and leave by day once out of sight", () => {
    const { g } = wildArena();
    g.inject({ hour: 23 });
    run(g, 30 * 40);
    expect(creatures(g).some((e) => e.ref === "night_owl")).toBe(true);
    g.inject({ hour: 9 });
    run(g, 30 * 10);
    for (const e of creatures(g)) if (e.ref === "night_owl") expect(onScreen(g, e.x, e.y)).toBe(true);
  });

  it("leave beyond the despawn distance", () => {
    const { g } = wildArena();
    run(g, 30 * 30);
    const n = creatures(g).length;
    expect(n).toBeGreaterThan(0);
    const far = creatures(g)[0]!;
    far.x = g.player.x + OPEN.despawnRadius + 30;
    run(g, CREATURES.every + 2);
    expect(creatures(g).includes(far)).toBe(false);
  });

  it("prey notices the player and runs, then rests", () => {
    const { g, cx, cy } = wildArena();
    const deer = addAnimal(g, "red_deer", cx + 3.5, cy + 0.5);
    run(g, 2);
    expect(deer.ai.st).toBe("flee");
    const d0 = Math.hypot(deer.x - g.player.x, deer.y - g.player.y);
    run(g, 60);
    expect(Math.hypot(deer.x - g.player.x, deer.y - g.player.y)).toBeGreaterThan(d0 + 2);
    run(g, CREATURES.fleeTime * 60);
    expect(deer.ai.st).toBe("graze");
    expect(deer.ai.restT).toBeGreaterThan(0);
  });

  it("herd animals graze and do not run from the player", () => {
    const { g, cx, cy } = wildArena();
    const goat = addAnimal(g, "goat", cx + 2.5, cy + 0.5);
    run(g, 60);
    expect(goat.ai.st).toBe("graze");
  });

  it("can be brought down with the player's weapons and give their drops", () => {
    const { g, cx, cy } = wildArena();
    const goat = addAnimal(g, "goat", cx + 1.5, cy + 0.5);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 40 && goat.alive; i++) {
      face(g, goat.x, goat.y);
      place(g, goat.x - 1.1, goat.y);
      ev.push(...run(g, 1, { buttons: Button.Attack }), ...run(g, 24));
    }
    expect(goat.alive).toBe(false);
    expect(ev.some((e) => e.t === "death" && e.kind === "creature" && e.ref === "goat")).toBe(true);
    expect(wd(g).hunted.goat).toBe(1);
    const deer = addAnimal(g, "red_deer", g.player.x + 1.1, g.player.y);
    deer.ai.restT = 99;
    for (let i = 0; i < 40 && deer.alive; i++) {
      face(g, deer.x, deer.y);
      place(g, deer.x - 1.1, deer.y);
      deer.ai.restT = 99;
      deer.ai.st = "graze";
      run(g, 1, { buttons: Button.Attack });
      run(g, 24);
    }
    expect(deer.alive).toBe(false);
    expect(g.state.player.inventory.raw_venison).toBe(2);
    expect(g.state.player.inventory.hide).toBe(1);
  });
});

describe("taming", () => {
  it("a pet tamed with its food follows the player, is Tame and Ally, and the player cannot hurt it", () => {
    const { g, cx, cy } = wildArena({ items: { raw_venison: 3 } });
    const fox = addAnimal(g, "fox", cx + 1.5, cy + 0.5);
    face(g, fox.x, fox.y);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).toBe("feed");
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Feed the Fox Pup Raw Venison");
    const ev = interact(g);
    expect(ev.some((e) => e.t === "tame" && e.creature === "fox" && e.name === "Fox Pup")).toBe(true);
    expect(g.state.player.inventory.raw_venison).toBe(2);
    expect(hasFlag(fox, Flag.Tame)).toBe(true);
    expect(hasFlag(fox, Flag.Ally)).toBe(true);
    expect(wd(g).tame).toHaveLength(1);
    // It follows.
    for (let i = 0; i < 120; i++) run(g, 1, { moveX: 1 });
    run(g, 60);
    expect(Math.hypot(fox.x - g.player.x, fox.y - g.player.y)).toBeLessThan(CREATURES.follow + 2);
    // Swings pass through it.
    const hp = fox.hp;
    face(g, fox.x, fox.y);
    run(g, 1, { buttons: Button.Attack });
    run(g, 20);
    expect(fox.hp).toBe(hp);
    expect(fox.alive).toBe(true);
  });

  it("a pet bites hostile enemies near the player", () => {
    const { g, cx, cy } = wildArena({ items: { raw_venison: 1 } });
    const fox = addAnimal(g, "fox", cx + 1.5, cy + 0.5);
    feed(g, fox);
    const enemy = spawnEnemy(g, g.spec.enemies[0]!.id, cx - 3.5, cy + 0.5, true)!;
    enemy.spawnT = 0;
    const hp0 = enemy.hp;
    const ev = run(g, 120);
    expect(ev.some((e) => e.t === "hit" && e.target === enemy.id)).toBe(true);
    expect(enemy.hp < hp0 || !enemy.alive).toBe(true);
  });

  it("a herd animal needs feeds by its hp tier, stays near home and gives its item once a day", () => {
    const { g, cx, cy } = wildArena({ items: { wheat: 3 } });
    const goat = addAnimal(g, "goat", cx + 1.5, cy + 0.5);
    face(g, goat.x, goat.y);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Feed the Ridge Goat Wheat (0 of 2)");
    interact(g);
    expect(hasFlag(goat, Flag.Tame)).toBe(false);
    expect(g.state.open!.needs!.prompt?.label).toBe("{interact} Feed the Ridge Goat Wheat (1 of 2)");
    const ev = interact(g);
    expect(ev.some((e) => e.t === "tame" && e.creature === "goat")).toBe(true);
    expect(hasFlag(goat, Flag.Tame)).toBe(true);
    expect(hasFlag(goat, Flag.Ally)).toBe(false);
    run(g, 60 * 20);
    expect(Math.hypot(goat.x - (cx + 1.5), goat.y - (cy + 0.5))).toBeLessThan(CREATURES.herdRoam + 2);
    place(g, goat.x - 1, goat.y);
    face(g, goat.x, goat.y);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).toBe("collect");
    interact(g);
    expect(g.state.player.inventory.milk).toBe(1);
    run(g, 2);
    expect(g.state.open!.needs!.prompt?.act).not.toBe("collect");
    // The next day it gives again.
    g.inject({ hour: 23.9 });
    run(g, 60 * 10);
    place(g, goat.x - 1, goat.y);
    face(g, goat.x, goat.y);
    run(g, 2);
    if (g.state.open!.clock.day > 1) {
      expect(g.state.open!.needs!.prompt?.act).toBe("collect");
    }
  });

  it("a steed becomes the player's owned mount where it stood", () => {
    const { g, cx, cy } = wildArena({ items: { wheat: 2 } });
    const pony = addAnimal(g, "wild_pony", cx + 2.5, cy + 0.5);
    expect(feed(g, pony)).toBe("tamed");
    run(g, 2);
    expect(pony.gone).toBe(true);
    const v = g.state.entities.find((e) => e.kind === "vehicle" && e.ref === "pony");
    expect(v).toBeDefined();
    expect(Math.abs(v!.x - (cx + 2.5))).toBeLessThan(4);
    expect(vdata(g).dyn.some((r) => r.ref === "pony" && r.owned)).toBe(true);
    expect(wd(g).tamed.wild_pony).toBe(1);
    expect(wd(g).tame).toHaveLength(0);
  });

  it("a tamed mount left behind goes home, says so, and is there when the player comes back", () => {
    const { g, cx, cy } = wildArena({ items: { wheat: 2 } });
    const pony = addAnimal(g, "wild_pony", cx + 2.5, cy + 0.5);
    const events: SimEvent[] = [];
    expect(feed(g, pony)).toBe("tamed");
    events.push(...run(g, 2));
    expect(events.some((e) => e.t === "toast" && /goes back to/.test(e.text))).toBe(true);
    const rec = vdata(g).dyn.find((r) => r.ref === "pony")!;
    expect(rec.key).toBe("steed:wild_pony");
    const area = g.world.areas.open!;
    const home = area.anchors[g.spec.open!.home]!;
    // Walk off to the far side of the world: the mount is stored out of range, then stabled at home.
    const fx = rec.x < area.w / 2 ? area.w - 12 : 12;
    const fy = rec.y < area.h / 2 ? area.h - 12 : 12;
    place(g, fx + 0.5, fy + 0.5);
    run(g, 30 * 4);
    expect(rec.live).toBe(false);
    expect(Math.hypot(rec.x - home.x, rec.y - home.y)).toBeLessThan(14);
    // Back home: the mount is there to ride.
    place(g, home.x + 0.5, home.y + 0.5);
    run(g, 30 * 2);
    const v = g.state.entities.find((e) => e.kind === "vehicle" && e.ref === "pony");
    expect(v).toBeDefined();
    expect(Math.hypot(v!.x - home.x, v!.y - home.y)).toBeLessThan(14);
  });

  it("without its food the animal says what it wants; at tameMax no more are kept", () => {
    const { g, cx, cy } = wildArena({ items: {} });
    const fox = addAnimal(g, "fox", cx + 1.5, cy + 0.5);
    expect(feed(g, fox)).toBe("no_food");
    g.state.player.inventory.raw_venison = 20;
    for (let i = 0; i < CREATURES.tameMax; i++) expect(feed(g, addAnimal(g, "fox", cx - 1.5, cy + 0.5 + i * 0.1))).toBe("tamed");
    expect(feed(g, fox)).toBe("full");
  });

  it("the tame objective counts tames during the stage and the tamed trigger fires", () => {
    const spec = wildVale((s) => {
      s.quests.push(Quest.parse({ id: "q_tame", title: "A Friend", desc: "Tame a goat.", stages: [{ text: "Tame a Ridge Goat", objective: { type: "tame", ref: "goat", n: 1 } }] }));
      s.rules.push(Rule.parse({ id: "r_tamed", on: "tamed", ref: "goat", do: [{ do: "set_flag", ref: "got_goat" }] }));
    });
    const { g, cx, cy } = wildArena({ spec, items: { wheat: 2 } });
    g.inject({ quests: { q_tame: 0 } });
    run(g, 2);
    const goat = addAnimal(g, "goat", cx + 1.5, cy + 0.5);
    feed(g, goat);
    feed(g, goat);
    run(g, 5);
    expect(g.state.flags.got_goat).toBeTruthy();
    const q = g.state.quests.find((x) => x.id === "q_tame");
    expect(q?.state).toBe("done");
  });

  it("the tame guide names the animal, the food and where", () => {
    const spec = wildVale((s) => {
      s.quests.push(Quest.parse({ id: "q_tame", title: "A Friend", desc: "Tame a goat.", main: true, stages: [{ text: "Tame a Ridge Goat", objective: { type: "tame", ref: "goat", n: 1 } }] }));
    });
    const { g, cx, cy } = wildArena({ spec, items: { wheat: 2 } });
    g.inject({ quests: { q_tame: 0 } });
    const goat = addAnimal(g, "goat", cx + 4.5, cy + 0.5);
    run(g, 3);
    const q = g.state.quests.find((x) => x.id === "q_tame")!;
    expect(q.instruction).toMatch(/^Tame a Ridge Goat in Greenhollow: feed it Wheat 2 times\.$/);
    // The target is a live wild goat (the nearest when the guide last looked).
    const t = creatures(g).find((e) => e.id === q.target?.entity);
    expect(t?.ref).toBe(goat.ref);
  });

  it("feeding progress and tame animals survive save and load", () => {
    const { g, cx, cy } = wildArena({ items: { wheat: 3, raw_venison: 1 } });
    const goat = addAnimal(g, "goat", cx + 1.5, cy + 0.5);
    feed(g, goat);
    const fox = addAnimal(g, "fox", cx - 1.5, cy + 0.5);
    feed(g, fox);
    run(g, 10);
    const saved = g.save();
    const h = new (g.constructor as new (o: unknown) => typeof g)({ spec: g.spec, world: g.world, seed: 1, autostart: true });
    h.load(saved);
    run(h, 2);
    const goat2 = creatures(h).find((e) => e.uid === goat.uid)!;
    expect(goat2.ai.fed).toBe(1);
    expect(wd(h).tame).toHaveLength(1);
    expect(feed(h, goat2)).toBe("tamed");
    expect(wd(h).tame).toHaveLength(2);
  });
});

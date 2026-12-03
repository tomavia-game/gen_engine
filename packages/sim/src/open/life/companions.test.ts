/** Companions: follow, ride, fight without crimes, go down and get up, regroup, orders, recruiting (L1). */
import { describe, expect, it } from "vitest";
import { Button, Flag, LIFE, type Cond, type GameSpec, type SimEvent } from "@gen/spec";
import { Game } from "../../game";
import { COND_IMPLS } from "../../logic";
import { spawnNpc } from "../../spawn";
import { onScreen } from "../core";
import { crime } from "../crime/data";
import { exitVehicle } from "../vehicles/player";
import { rideAt } from "../vehicles/testkit";
import { companionMaxHp } from "./companions";
import { life } from "./data";
import { ROAD_Y, act, hostile, lifeGame, lifeSpec, secs, stand, step } from "./testkit";

const X = 100;

const withComps = (comps: { npc: string; role?: "fighter" | "medic" | "gunner"; weapon?: string; after?: string }[]): GameSpec =>
  lifeSpec({ companions: comps.map((c) => ({ role: "fighter" as const, weapon: "", after: "", ...c })) });

function joined(spec: GameSpec, god = false): { g: Game; comp: () => ReturnType<Game["get"]> } {
  const g = lifeGame(spec, 1, god);
  stand(g, X, ROAD_Y, 0);
  g.inject({ companions: [spec.open!.life!.companions[0]!.npc] });
  step(g, 1);
  const id = life(g).comps[0]!.id;
  return { g, comp: () => g.get(id) };
}

const crimes = (ev: SimEvent[]) => ev.filter((x) => x.t === "crime");

describe("companions", () => {
  it("join through the injection, carry the Ally flag and show in the view", () => {
    const spec = withComps([{ npc: "rook_tamsin", weapon: "bat" }]);
    const g = lifeGame(spec);
    stand(g, X, ROAD_Y, 0);
    g.inject({ companions: ["rook_tamsin"] });
    const ev = step(g, 1);
    const e = g.get(life(g).comps[0]!.id)!;
    expect(e.kind).toBe("npc");
    expect(e.flags & Flag.Ally).toBeTruthy();
    expect(e.maxHp).toBe(companionMaxHp());
    const v = g.state.open!.companions!;
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ npc: "rook_tamsin", name: "Rook", entity: e.id, state: "follow" });
    expect(COND_IMPLS.has_companion!(g, { test: "has_companion", ref: "rook_tamsin", op: "is", n: 0 } as Cond)).toBe(true);
    expect(COND_IMPLS.has_companion!(g, { test: "has_companion", ref: "", op: "is", n: 0 } as Cond)).toBe(true);
    expect(COND_IMPLS.has_companion!(g, { test: "has_companion", ref: "dix_halloran", op: "not", n: 0 } as Cond)).toBe(true);
    void ev;
  });

  it("follow the player and catch up", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    stand(g, X + 18, ROAD_Y, 0);
    step(g, secs(6));
    const e = comp()!;
    expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeLessThan(LIFE.follow + 1);
  });

  it("left beyond LIFE.regroup, come back out of the player's sight and run in", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    stand(g, X + 100, ROAD_Y, 0);
    step(g, 2);
    const e = comp()!;
    const d = Math.hypot(e.x - g.player.x, e.y - g.player.y);
    expect(d).toBeLessThan(LIFE.regroup);
    expect(onScreen(g, e.x, e.y)).toBe(false);
    step(g, secs(8));
    expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeLessThan(LIFE.follow + 1);
  });

  it("the player's swing never hits them and nothing is blamed on the player", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    const e = comp()!;
    e.x = X + 1;
    e.y = ROAD_Y;
    const hp = e.hp;
    const ev = step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 }).concat(step(g, 20));
    expect(e.hp).toBe(hp);
    expect(crimes(ev)).toHaveLength(0);
  });

  it("fight hostiles near the player, and that is no crime", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin", weapon: "bat" }]), true);
    const h = hostile(g, "gull_deckhand", X + 5, ROAD_Y);
    const hp = h.hp;
    const ev = step(g, secs(4));
    const e = comp()!;
    expect(ev.some((x) => x.t === "attack" && x.id === e.id)).toBe(true);
    expect(h.hp < hp || !h.alive).toBe(true);
    expect(crimes(ev)).toHaveLength(0);
    expect(crime(g).stars).toBe(0);
  });

  it("go down instead of dying, get up after LIFE.downSeconds out of combat, or at once when helped", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    const e = comp()!;
    e.hp = 0;
    let ev = step(g, 1);
    expect(ev.some((x) => x.t === "companion" && x.state === "down")).toBe(true);
    expect(ev.some((x) => x.t === "death")).toBe(false);
    expect(g.state.open!.companions![0]!.state).toBe("down");
    expect(e.gone).toBeFalsy();
    ev = step(g, secs(LIFE.downSeconds) + 2);
    expect(ev.some((x) => x.t === "companion" && x.state === "up")).toBe(true);
    expect(e.alive).toBe(true);
    expect(e.hp).toBeGreaterThan(0);

    // Down again: the player helps them up at once (the nearby prompt's first act).
    e.hp = 0;
    step(g, 1);
    stand(g, e.x - 1.2, e.y, 0);
    step(g, 1);
    const nb = g.state.open!.nearby!;
    expect(nb.acts[0]).toEqual({ id: "revive", label: "Help Rook up" });
    ev = step(g, 1, { buttons: Button.Interact });
    expect(ev.some((x) => x.t === "companion" && x.state === "up")).toBe(true);
  });

  it("ride in the player's vehicle and get out with them", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    const e = comp()!;
    rideAt(g, "sedan", e.x + 1, e.y, 0);
    step(g, 2);
    expect(e.flags & Flag.Hidden).toBeTruthy();
    expect(g.state.open!.companions![0]!.state).toBe("riding");
    step(g, secs(2), { moveX: 1 });
    expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeLessThan(0.01);
    g.player.vx = g.player.vy = 0;
    exitVehicle(g, true);
    step(g, 2);
    expect(e.flags & Flag.Hidden).toBeFalsy();
    expect(g.state.open!.companions![0]!.state).not.toBe("riding");
  });

  it("the gunner shoots from the passenger seat", () => {
    const { g, comp } = joined(withComps([{ npc: "benny_quill", role: "gunner", weapon: "pistol" }]), true);
    const e = comp()!;
    rideAt(g, "sedan", e.x, e.y, 0);
    step(g, 2);
    const h = hostile(g, "gull_deckhand", g.player.x + 4, ROAD_Y);
    const hp = h.hp;
    const ev = step(g, secs(3));
    expect(ev.some((x) => x.t === "shoot" && x.id === e.id)).toBe(true);
    expect(h.hp < hp || !h.alive).toBe(true);
  });

  it("the medic heals the player out of combat", () => {
    const { g } = joined(withComps([{ npc: "ines_larkspur", role: "medic" }]));
    g.player.hp = g.player.maxHp / 2;
    const before = g.player.hp;
    step(g, secs(5));
    expect(g.player.hp).toBeGreaterThan(before);
  });

  it("the act command: wait, follow and dismiss, in front of them or for everyone", () => {
    const { g, comp } = joined(withComps([{ npc: "rook_tamsin" }]));
    const e = comp()!;
    // Nobody in front: the order goes to every companion.
    stand(g, X, ROAD_Y, Math.PI);
    e.x = X + 3;
    e.y = ROAD_Y;
    act(g, "wait");
    expect(life(g).comps[0]!.state).toBe("wait");
    stand(g, X + 20, ROAD_Y, 0);
    step(g, secs(3));
    expect(Math.hypot(e.x - (X + 3), e.y - ROAD_Y)).toBeLessThan(1.5);
    expect(g.state.open!.companions![0]!.state).toBe("wait");
    // In front of them: the prompt offers follow and part ways.
    stand(g, e.x - 1.2, e.y, 0);
    step(g, 1);
    expect(g.state.open!.nearby!.acts.map((a) => a.id)).toEqual(["talk", "follow", "dismiss"]);
    act(g, "follow");
    expect(life(g).comps[0]!.state).toBe("follow");
    const ev = act(g, "dismiss");
    expect(ev.some((x) => x.t === "companion" && x.state === "left")).toBe(true);
    expect(life(g).comps).toHaveLength(0);
    expect(e.flags & Flag.Ally).toBeFalsy();
    expect(COND_IMPLS.has_companion!(g, { test: "has_companion", ref: "", op: "is", n: 0 } as Cond)).toBe(false);
  });

  it("can be asked to come along once Companion.after is done, through an engine-added act", () => {
    const spec = withComps([{ npc: "rook_tamsin", after: "q_meet" }]);
    const g = lifeGame(spec);
    stand(g, X, ROAD_Y, 0);
    spawnNpc(g, "rook_tamsin", X + 1.4, ROAD_Y);
    step(g, 1);
    expect(g.state.open!.nearby).toBeNull();
    g.d.quests.push({ id: "q_meet", state: "done", stage: 0, progress: 0, timer: 0, base: 0 } as (typeof g.d.quests)[number]);
    step(g, 1);
    const nb = g.state.open!.nearby!;
    expect(nb.acts.map((a) => a.id)).toEqual(["talk", "recruit"]);
    expect(nb.acts[1]!.label).toBe("Ask Rook to come along");
    const ev = act(g, "recruit");
    expect(ev.some((x) => x.t === "companion" && x.state === "joined")).toBe(true);
    expect(life(g).comps.map((c) => c.npc)).toEqual(["rook_tamsin"]);
  });

  it("survive a save and load", () => {
    const spec = withComps([{ npc: "rook_tamsin" }]);
    const { g } = joined(spec);
    act(g, "wait");
    step(g, 10);
    const saved = g.save();
    const h = lifeGame(spec);
    h.load(saved);
    step(h, 1);
    expect(h.state.open!.companions!.map((c) => [c.npc, c.state])).toEqual([["rook_tamsin", "wait"]]);
    step(g, 31);
    step(h, 30);
    expect(h.save()).toBe(g.save());
  });
});

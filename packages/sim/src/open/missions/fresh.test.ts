/**
 * A mission's collect of something spent or used up counts copies gained after the stage began
 * (fresh.ts), and a deliver stage takes only hand-ins made while it runs. Each case is a shape the
 * stored open worlds of Milestone 2 still shipped unplayed: "Find the cash" for a player who had
 * cash, "Collect 3 Pelts" for one who had pelts, a hand-over that happened in the talk of the stage
 * before. Where the world cannot give more (nothing renews the item, the stage puts none down), the
 * stage keeps counting what is held, so it can always be finished.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Button, type GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { giveItem, takeItem } from "../../logic/items";
import { run } from "../../testing";
import { giveMoney } from "../crime/economy";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { missions } from "./data";
import { setMissionDeps } from "./deps";
import { freshFrom, renewable, spentItem } from "./fresh";

let restore: (() => void) | null = null;
beforeEach(() => {
  restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const CITY = "open_saltmarrow";
const SURV = "open_sundered_vale";

function game(id: string, quests: Record<string, unknown>[], mut?: (s: GameSpec) => void): Game {
  return openGame(openSpec(id, true, (s) => {
    s.quests = quests.map((q) => quest(q));
    // A material nothing in the world makes, drops or sells: only what lies about.
    s.items.push({ id: "brass_bolt", name: "Brass Bolt", kind: "material", look: { tags: "a brass bolt" }, desc: "", ref: "", n: 0 });
    s.items.push({ id: "parcel", name: "Parcel", kind: "quest", look: { tags: "a parcel" }, desc: "", ref: "", n: 0 });
    mut?.(s);
  }));
}

const mission = (id: string, stages: Record<string, unknown>[]) => ({
  id, title: "Test Job", desc: "A job for the test.", main: true, stages, mission: { kind: "story", giver: "rook_tamsin", reward: 1 },
});
const collect = (ref: string, n: number, begin?: Record<string, unknown>[]) => ({ text: "x", objective: { type: "collect", ref, n }, ...(begin ? { begin } : {}) });

const qstate = (g: Game, id: string) => g.d.quests.find((q) => q.id === id)!;
const view = (g: Game, id: string) => g.state.quests.find((q) => q.id === id)!;

function start(g: Game, id: string): void {
  g.inject({ quests: { [id]: 0 } });
  run(g, 1);
}

describe("which collect stages count fresh copies", () => {
  it("decides from the spec: kind, drops and recipes make an item spent; sources that come back make it renewable", () => {
    const city = openSpec(CITY);
    expect(spentItem(city, "chits")).toBe(true);
    expect(spentItem(city, "racer_title")).toBe(false);
    // Chits drop from gang members of the districts' mixes.
    expect(renewable(city, "chits")).toBe(true);
    const vale = openSpec(SURV);
    const mined = (vale.blocks ?? []).find((b) => b.kind === "rock" && b.abundance > 0 && b.drops.length)!.drops[0]!.item;
    expect(spentItem(vale, mined)).toBe(true);
    expect(renewable(vale, mined)).toBe(true);
    expect(freshFrom({ ...city, open: undefined }, "x", 0)).toBe("");
  });

  it("a stage that puts down enough of the item itself counts fresh copies even when nothing renews it", () => {
    const g = game(CITY, [mission("m", [collect("brass_bolt", 2, [{ do: "spawn_item", ref: "brass_bolt", n: 2, at: "glass_plaza" }])])]);
    expect(freshFrom(g.spec, "m", 0)).toBe("begin");
    const h = game(CITY, [mission("m", [collect("brass_bolt", 2)])]);
    expect(freshFrom(h.spec, "m", 0)).toBe("");
    expect(freshFrom(h.spec, quest(mission("p", [collect("parcel", 1)])), 0)).toBe("");
  });
});

describe("money in a mission stage", () => {
  it("cash held before the stage began does not count; cash gained after it does", () => {
    const g = game(CITY, [mission("m", [collect("chits", 50)])]);
    giveItem(g, "chits", 200);
    start(g, "m");
    run(g, 5);
    expect(qstate(g, "m").state).toBe("active");
    expect(view(g, "m").instruction).toMatch(/^Collect 50 more Chits/);
    giveMoney(g, 30);
    run(g, 2);
    expect(qstate(g, "m")).toMatchObject({ state: "active", progress: 30 });
    expect(view(g, "m").instruction).toMatch(/Collect 20 more Chits \(30 of 50\)/);
    // The next step is where more come from, with the stage's own count.
    expect(g.state.guide).toMatchObject({ progress: { n: 30, of: 50 } });
    expect(g.state.guide?.instruction).toMatch(/drop Chits/);
    // Spending during the stage does not take back what was gained.
    takeItem(g, "chits", 150);
    run(g, 2);
    expect(qstate(g, "m").progress).toBe(30);
    giveItem(g, "chits", 20);
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("a player who holds none is asked plainly, without 'more'", () => {
    const g = game(CITY, [mission("m", [collect("chits", 50)])]);
    takeItem(g, "chits", 100000);
    start(g, "m");
    run(g, 2);
    expect(view(g, "m").instruction).toMatch(/^Collect 50 Chits/);
  });

  it("a retry counts from zero again", () => {
    const g = game(CITY, [mission("m", [collect("chits", 50)])]);
    start(g, "m");
    giveMoney(g, 30);
    run(g, 2);
    expect(qstate(g, "m").progress).toBe(30);
    g.inject({ failQuest: "m" });
    run(g, 1);
    expect(g.state.mode).toBe("failed");
    run(g, 1, { ui: { type: "retry" } });
    run(g, 5);
    expect(missions(g).stages.m?.c.got).toBe(0);
    expect(qstate(g, "m")).toMatchObject({ state: "active", progress: 0 });
  });

  it("a save in the middle of the stage keeps the count", () => {
    const g = game(CITY, [mission("m", [collect("chits", 50)])]);
    giveItem(g, "chits", 200);
    start(g, "m");
    giveMoney(g, 30);
    run(g, 2);
    const h = game(CITY, [mission("m", [collect("chits", 50)])]);
    h.load(g.save());
    run(h, 2);
    expect(qstate(h, "m")).toMatchObject({ state: "active", progress: 30 });
    giveMoney(h, 20);
    run(h, 2);
    expect(qstate(h, "m").state).toBe("done");
  });

  it("a stage saved before the rule (no fresh mark on its record) counts what is held", () => {
    const g = game(CITY, [mission("m", [collect("chits", 500)])]);
    start(g, "m");
    const save = JSON.parse(g.save()) as { ow: { missions: { stages: Record<string, { c: Record<string, number> }> } } };
    delete save.ow.missions.stages.m!.c.fresh;
    const h = game(CITY, [mission("m", [collect("chits", 500)])]);
    h.load(JSON.stringify(save));
    giveItem(h, "chits", 600);
    run(h, 2);
    expect(qstate(h, "m").state).toBe("done");
  });

  it("a quest without mission metadata keeps counting what is held", () => {
    const g = game(CITY, [{ id: "q", title: "Plain", desc: "A plain quest.", main: true, stages: [collect("chits", 50)] }]);
    giveItem(g, "chits", 200);
    start(g, "q");
    run(g, 2);
    expect(qstate(g, "q").state).toBe("done");
  });
});

describe("what the world cannot give again", () => {
  it("a collect of something nothing renews and the stage does not put down counts what is held, so it can be finished", () => {
    const g = game(CITY, [mission("m", [collect("brass_bolt", 3)])]);
    giveItem(g, "brass_bolt", 3);
    start(g, "m");
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });

  it("copies the stage itself puts down are the ones it asks for", () => {
    const g = game(CITY, [mission("m", [collect("brass_bolt", 2, [{ do: "spawn_item", ref: "brass_bolt", n: 2 }])])]);
    giveItem(g, "brass_bolt", 5);
    start(g, "m");
    run(g, 5);
    expect(qstate(g, "m").state).toBe("active");
    const drop = live(g).find((e) => e.kind === "pickup" && e.ref === "brass_bolt")!;
    expect(drop).toBeDefined();
    place(g, drop.x, drop.y);
    run(g, 30);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("materials in a survival mission", () => {
  it("stone mined before the stage does not count; stone mined after it does", () => {
    const vale = openSpec(SURV);
    const mined = (vale.blocks ?? []).find((b) => b.kind === "rock" && b.abundance > 0 && b.drops.length)!.drops[0]!.item;
    const g = game(SURV, [{ ...mission("m", [collect(mined, 3)]), mission: { kind: "story", giver: "", at: "", reward: 1 } }]);
    giveItem(g, mined, 10);
    start(g, "m");
    run(g, 2);
    expect(qstate(g, "m").state).toBe("active");
    // The line says how many more and where they come from.
    expect(view(g, "m").instruction).toMatch(/^Collect 3 more \w+ \(0 of 3\)\. Mine /);
    giveItem(g, mined, 3);
    run(g, 2);
    expect(qstate(g, "m").state).toBe("done");
  });
});

describe("a hand-over in a mission", () => {
  /** Walk up to Benny at the depot and talk to him (he has no dialogue or shop: he nods). */
  function talkToBenny(g: Game): void {
    const b = live(g).find((e) => e.kind === "npc" && e.ref === "benny_quill")!;
    expect(b).toBeDefined();
    place(g, b.x + 0.8, b.y);
    run(g, 2);
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
  }

  const stages = [
    { text: "x", objective: { type: "talk", ref: "benny_quill" } },
    { text: "y", objective: { type: "deliver", ref: "parcel", to: "benny_quill", n: 1 } },
  ];

  it("a talk with the person in the stage before is not the hand-over: the deliver stage asks for its own", () => {
    const g = game(CITY, [mission("m", stages)]);
    giveItem(g, "parcel", 1);
    start(g, "m");
    talkToBenny(g);
    expect(qstate(g, "m")).toMatchObject({ state: "active", stage: 1 });
    expect(g.d.state.player.inventory.parcel).toBe(1);
    expect(view(g, "m").instruction).toMatch(/Benny Quill/);
    talkToBenny(g);
    expect(qstate(g, "m").state).toBe("done");
    expect(g.d.state.player.inventory.parcel ?? 0).toBe(0);
  });

  it("a quest without mission metadata still takes the item early", () => {
    const g = game(CITY, [{ id: "q", title: "Plain", desc: "A plain quest.", main: true, stages }]);
    giveItem(g, "parcel", 1);
    start(g, "q");
    talkToBenny(g);
    expect(qstate(g, "q").state).toBe("done");
  });
});

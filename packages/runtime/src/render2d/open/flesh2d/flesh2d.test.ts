import { describe, expect, it } from "vitest";
import { Flag, type EntityView, type SimEvent } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { mockOpenState, mockOpenWorld } from "../mock";
import { COL, blockTone, fleshEvent, type FleshFx } from "./events";
import { ROOF_LIFT, SNEAK_ALPHA, liftOf, topLook, topLookInit } from "./look";
import { addFleshMock, mockFleshEvents } from "./mock";
import { MAX_BUBBLES, cropLook, emptyPlan, fanPoints, planFlesh } from "./plan";

const city = OPEN_FIXTURES.open_saltmarrow!;
const vale = OPEN_FIXTURES.open_sundered_vale!;
const cityWorld = mockOpenWorld(city);
const valeWorld = mockOpenWorld(vale);

function recorder(): FleshFx & { calls: string[] } {
  const calls: string[] = [];
  const rec = (name: string) => (...args: unknown[]) => void calls.push(`${name}:${args.slice(2, 3).join("")}`);
  return {
    calls, lights: [],
    dust: rec("dust"), sparks: rec("sparks"), ring: rec("ring"), glow: rec("glow"), stars: rec("stars"),
    debris: rec("debris"), droplets: rec("droplets"), handle: (ev: SimEvent) => void calls.push(`handle:${ev.t}`),
  };
}

describe("top-view look of raised and sneaking entities", () => {
  it("is the identity without the flags, so regional top-view games draw as before", () => {
    const l = topLook(0, 0.8, topLookInit());
    expect(l).toEqual({ z: 0.8, scale: 1, alpha: 1, squash: 0, shadowDx: 0, shadowDy: 0, shadowAlpha: 1, sort: 0 });
  });

  it("puts a raised body on its flat roof with a small lift and a south-east shadow, not its height up the screen", () => {
    const l = topLook(Flag.Raised, 5.8, topLookInit());
    expect(l.z).toBeCloseTo(ROOF_LIFT);
    expect(l.scale).toBeGreaterThan(1);
    expect(l.shadowDx).toBeGreaterThan(0);
    expect(l.shadowDy).toBeGreaterThan(0);
    expect(l.sort).toBeGreaterThan(0);
    // Climbing: the lift grows with the height.
    expect(topLook(Flag.Raised, 0.5, topLookInit()).z).toBeLessThan(l.z);
    expect(liftOf(Flag.Raised, 5.8)).toBeCloseTo(ROOF_LIFT);
    expect(liftOf(0, 0.6)).toBe(0.6);
  });

  it("dims and crouches a sneaking body", () => {
    const l = topLook(Flag.Sneaking, 0, topLookInit());
    expect(l.alpha).toBe(SNEAK_ALPHA);
    expect(l.squash).toBeLessThan(0);
    expect(l.scale).toBeLessThan(1);
  });
});

describe("the flesh plan", () => {
  it("plans bubbles, badges, cones, alerts, the beacon and the tail marker for the city mock", () => {
    const s = addFleshMock(city, cityWorld, mockOpenState(city, cityWorld, 12));
    const p = planFlesh(s, emptyPlan());
    expect(p.nBubbles).toBeGreaterThanOrEqual(2);
    expect(p.nBubbles).toBeLessThanOrEqual(MAX_BUBBLES);
    const texts = p.bubbles.slice(0, p.nBubbles).map((b) => b.text);
    expect(texts).toContain(city.peds![0]!.lines![0]);
    const kinds = p.badges.slice(0, p.nBadges).map((b) => b.kind).sort();
    expect(kinds).toEqual(["ally", "down"]);
    expect(p.nCones).toBe(2);
    expect(p.cones.slice(0, 2).map((c) => c.alert)).toEqual(["noticed", "spotted"]);
    expect(p.beacon.on).toBe(true);
    expect(p.tail.on && p.tail.warn).toBe(true);
    expect(p.line.on).toBe(false);
  });

  it("plans the pet's heart, crops by stage and the fishing line for the survival mock", () => {
    const w = mockOpenWorld(vale);
    w.areas.open!.anchors.start = { x: 60, y: 50 };
    const s = addFleshMock(vale, w, mockOpenState(vale, w, 10));
    const p = planFlesh(s, emptyPlan());
    expect(p.badges.slice(0, p.nBadges).map((b) => b.kind).sort()).toEqual(["ally", "tame"]);
    expect(p.crops.length).toBe(16);
    expect(p.line.on).toBe(true);
    expect(p.line.bite).toBe(true);
    expect(p.nCones).toBe(0);
  });

  it("keeps its objects between frames and drops what the state no longer has", () => {
    const s = addFleshMock(city, cityWorld, mockOpenState(city, cityWorld, 12));
    const plan = emptyPlan();
    planFlesh(s, plan);
    const first = plan.bubbles[0];
    planFlesh(s, plan);
    expect(plan.bubbles[0]).toBe(first);
    s.open!.event = null;
    s.open!.stealth = null;
    for (const e of s.entities) delete (e as EntityView).say;
    planFlesh(s, plan);
    expect([plan.nBubbles, plan.nCones, plan.beacon.on]).toEqual([0, 0, false]);
  });

  it("does not draw the player's own line while driving, nor hidden speakers", () => {
    const s = mockOpenState(city, cityWorld, 12, { drive: true });
    (s.entities[0] as EntityView).say = "Hold on.";
    expect(planFlesh(s, emptyPlan()).nBubbles).toBe(0);
  });

  it("builds fans and crop stages", () => {
    const pts = fanPoints(6, 60);
    expect(pts.slice(0, 2)).toEqual([0, 0]);
    for (let i = 2; i < pts.length; i += 2) expect(Math.hypot(pts[i]!, pts[i + 1]!)).toBeCloseTo(6);
    expect(cropLook(1, 3)).toMatchObject({ heads: false, ripe: false });
    expect(cropLook(2, 3)).toMatchObject({ heads: true, ripe: false });
    expect(cropLook(3, 3)).toMatchObject({ heads: true, ripe: true });
    expect(cropLook(3, 3).h).toBeGreaterThan(cropLook(1, 3).h);
  });
});

describe("flesh event effects", () => {
  it("fires an effect for every event of the mock set", () => {
    for (const [spec, world] of [[city, cityWorld], [vale, valeWorld]] as const) {
      const s = addFleshMock(spec, world, mockOpenState(spec, world, 12));
      for (const ev of mockFleshEvents(spec, world, s)) {
        const fx = recorder();
        expect(fleshEvent(fx, ev, { state: s, spec, water: 0x2f7f9a, bobber: null }), `${spec.meta.title} ${ev.t}`).toBeGreaterThan(0);
      }
    }
  });

  it("chips and debris take the block's colour; mining shakes; other events are ignored", () => {
    const s = mockOpenState(vale, valeWorld, 10);
    const tone = blockTone(vale, "iron_rock");
    expect(tone).not.toBe(blockTone(vale, "stone_rock"));
    const fx = recorder();
    fleshEvent(fx, { t: "block", state: "mined", block: "iron_rock", x: 3, y: 4, progress: 1 }, { state: s, spec: vale, water: 0, bobber: null });
    expect(fx.calls).toContain(`debris:${tone}`);
    expect(fx.calls).toContain("handle:shake");
    expect(fleshEvent(recorder(), { t: "toast", text: "x" }, { state: s, spec: vale, water: 0, bobber: null })).toBe(0);
  });

  it("places a catch at the last bobber when the line is gone, and a tame burst at the tamed animal", () => {
    const s = mockOpenState(vale, valeWorld, 10);
    const fx = recorder();
    fleshEvent(fx, { t: "fish", state: "catch", item: "trout" }, { state: s, spec: vale, water: 0, bobber: { x: 9, y: 9 } });
    expect(fx.calls.some((c) => c.startsWith("droplets"))).toBe(true);
    const pet: EntityView = { ...s.entities[0]!, id: 77, kind: "creature", ref: "fox_pup", x: 20, y: 20, flags: Flag.Tame };
    (s.entities as EntityView[]).push(pet);
    const fx2 = recorder();
    fleshEvent(fx2, { t: "tame", creature: "fox_pup", name: "Fox Pup" }, { state: s, spec: vale, water: 0, bobber: null });
    expect(fx2.calls).toContain(`stars:${COL.tame}`);
  });
});

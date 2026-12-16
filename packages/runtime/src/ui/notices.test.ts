import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { LANES, Notices, cardRank, cardsWait } from "./notices";
import type { OpenView } from "@gen/spec";
import { cropCss, portraitCrop, resolveSlot } from "./assets";

function clock() {
  let t = 1000;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

describe("notices", () => {
  it("shows one banner at a time and queues the rest", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.push("major", { title: "One" });
    n.push("major", { title: "Two" });
    expect(n.visible("major").map((x) => x.title)).toEqual(["One"]);
    expect(n.queuedCount("major")).toBe(1);
    c.advance(LANES.major.min + 1);
    n.tick();
    expect(n.visible("major").map((x) => x.title)).toEqual(["Two"]);
  });

  it("a full card queue drops its least important card, not the mission-passed card that came first", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.push("major", { title: "Showing" });
    n.push("major", { key: "mission:m1", title: "Dock Run", sub: "Mission passed", tone: "good", body: "+$400" });
    for (const t of ["Harbor Row", "Old Quarter", "Wave 2", "The Heights"]) n.push("major", { title: t });
    expect(n.queuedCount("major")).toBe(LANES.major.queue);
    const order: string[] = [];
    for (let i = 0; i < 8; i++) {
      c.advance(LANES.major.max + 1);
      n.tick();
      const v = n.visible("major")[0];
      if (v && order[order.length - 1] !== v.title) order.push(v.title);
    }
    // The oldest plain banner went; the reward card is shown in its turn.
    expect(order).toEqual(["Dock Run", "Old Quarter", "Wave 2", "The Heights"]);
  });

  it("with only cards of one rank the oldest goes, as before", () => {
    const n = new Notices(clock().now);
    for (const t of ["A", "B", "C", "D", "E", "F"]) n.push("major", { title: t });
    expect(n.queuedCount("major")).toBe(LANES.major.queue);
    expect(cardRank({ key: "x", tone: "good" })).toBeGreaterThan(cardRank({ key: "x", kind: "objective" }));
    expect(cardRank({ key: "x", kind: "objective" })).toBeGreaterThan(cardRank({ key: "x" }));
  });

  it("a briefing hidden behind a panel does not take the key; on screen it does", () => {
    const n = new Notices(clock().now);
    n.brief();
    n.setHeld(true);
    expect(n.dismissSeenBriefing()).toBe(false);
    expect(n.visible("major").some((x) => x.kind === "briefing")).toBe(true);
    n.setHeld(false);
    expect(n.dismissSeenBriefing()).toBe(true);
    expect(n.visible("major").some((x) => x.kind === "briefing")).toBe(false);
    expect(n.dismissSeenBriefing()).toBe(false);
  });

  it("merges repeated toasts instead of stacking them", () => {
    const n = new Notices(clock().now);
    n.push("minor", { title: "Checkpoint" });
    n.push("minor", { title: "Checkpoint" });
    n.push("minor", { title: "Checkpoint" });
    expect(n.visible("minor")).toHaveLength(1);
    expect(n.visible("minor")[0]!.count).toBe(3);
  });

  it("never shows more toasts than the lane allows and bounds the queue", () => {
    const n = new Notices(clock().now);
    for (let i = 0; i < 30; i++) n.push("minor", { title: `T${i}` });
    expect(n.visible("minor").length).toBe(LANES.minor.visible);
    expect(n.queuedCount("minor")).toBe(LANES.minor.queue);
  });

  it("drains a backlog at the readable minimum pace", () => {
    const c = clock();
    const n = new Notices(c.now);
    for (let i = 0; i < 3; i++) n.push("major", { title: `B${i} with a fairly long line of text in it` });
    c.advance(LANES.major.min + 5);
    n.tick();
    expect(n.visible("major")[0]!.title).toMatch(/^B1/);
    c.advance(LANES.major.min + 5);
    n.tick();
    expect(n.visible("major")[0]!.title).toMatch(/^B2/);
  });

  it("freezes while paused", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.push("hint", { title: "Jump with space" });
    n.setPaused(true);
    c.advance(60_000);
    n.tick();
    n.setPaused(false);
    n.tick();
    expect(n.visible("hint")).toHaveLength(1);
  });

  it("replaces barks", () => {
    const n = new Notices(clock().now);
    n.push("bark", { title: "First" });
    n.push("bark", { title: "Second" });
    expect(n.visible("bark").map((x) => x.title)).toEqual(["Second"]);
  });

  it("#208: a boss's first-phase line shows when the fight opens, once, and not when it repeats the intro", () => {
    const base = FIXTURES.side_emberwake!;
    const withBark = (bark: string, intro?: string) => ({ ...base, bosses: base.bosses.map((b) => (b.id === "rime_warden" ? { ...b, intro: intro ?? b.intro, phases: b.phases.map((p, i) => (i === 0 ? { ...p, bark } : p)) } : b)) }) as typeof base;
    const open = (spec: typeof base) => {
      const n = new Notices(clock().now);
      n.handle([{ t: "boss", ref: "rime_warden", state: "intro", phase: 0, bark: "" }], spec);
      return n.visible("bark").map((x) => x.title);
    };
    expect(open(withBark("You will not relight it."))).toEqual(["You will not relight it."]);
    expect(open(withBark(""))).toEqual([]);
    expect(open(withBark("Same line.", "Same line."))).toEqual([]);
  });

  it("maps sim events to lanes with names from the spec", () => {
    const spec = FIXTURES.side_emberwake!;
    const n = new Notices(clock().now);
    n.handle([
      { t: "boss", ref: "rime_warden", state: "intro", phase: 0, bark: "" },
      { t: "quest", quest: "old_flames", state: "started", text: "Gather ember shards" },
      { t: "pickup", item: "heart_berry", n: 1, x: 0, y: 0 },
      { t: "pickup", item: "heart_berry", n: 1, x: 0, y: 0 },
      { t: "pickup", item: "ember_shard", n: 1, x: 0, y: 0 },
      { t: "end", result: "won", text: "Done." },
    ], spec);
    expect(n.visible("major")[0]).toMatchObject({ title: "The Rime Warden", sub: "Keeper of the Long Night", tone: "boss" });
    // Objective changes are cards in the same lane, queued behind the boss banner.
    expect(n.queuedCount("major")).toBe(1);
    expect(n.visible("minor")).toHaveLength(1);
    expect(n.visible("minor")[0]!.count).toBe(2);
    expect(n.bump.ember_shard).toBeDefined();
    expect(n.endText).toBe("Done.");
  });
});

describe("asset slots", () => {
  const assets = {
    base: "https://cdn.example/lib/",
    slots: { "npc:old_tamsin": { asset: "a1" }, titlecard: { asset: "x", url: "https://gen.example/t.webp" } },
    assets: {
      a1: {
        id: "a1", kind: "character" as const, name: "", tags: [], desc: "", biomes: [], file: "chars/a1.webp", w: 400, h: 200,
        frames: { idle: [{ x: 200, y: 0, w: 100, h: 200, px: 50, py: 200 }] }, tiles: 1, facing: "right" as const, hue: 0, hueShare: 0,
        colors: [], roles: [], source: { model: "", sheet: "", batch: "" },
      },
    },
  };
  it("joins base and file and finds the idle frame", () => {
    const img = resolveSlot(assets, "npc:old_tamsin")!;
    expect(img.url).toBe("https://cdn.example/lib/chars/a1.webp");
    expect(img.frame).toEqual({ x: 200, y: 0, w: 100, h: 200 });
    expect(resolveSlot(assets, "titlecard")!.url).toBe("https://gen.example/t.webp");
    expect(resolveSlot(assets, "npc:nobody")).toBeNull();
  });
  it("crops a square portrait from the top of the frame", () => {
    const r = portraitCrop({ x: 200, y: 0, w: 100, h: 200 });
    expect(r.w).toBe(r.h);
    expect(r.w).toBeLessThanOrEqual(104);
    expect(r.y).toBeLessThan(20);
  });
  it("produces background size and position for a crop", () => {
    const img = resolveSlot(assets, "npc:old_tamsin")!;
    const css = cropCss(img, { x: 200, y: 0, w: 100, h: 200 });
    expect(css.backgroundSize).toBe("400% 100%");
    expect(css.backgroundPosition).toBe("66.667% 0%");
  });
});

describe("cards queue behind an open world's call (#140)", () => {
  const call = { from: "rook", name: "Rook", text: "Come by the garage.", t: 6 };
  const open = (c: typeof call | null) => ({ call: c }) as unknown as OpenView;

  it("cardsWait: panels and a call on screen hold the card lane; play without one does not", () => {
    expect(cardsWait({ mode: "playing" })).toBe(false);
    expect(cardsWait({ mode: "playing", open: open(null) })).toBe(false);
    expect(cardsWait({ mode: "playing", open: open(call) })).toBe(true);
    for (const mode of ["dialogue", "shop", "levelup"] as const) expect(cardsWait({ mode })).toBe(true);
  });

  it("an Objective complete card that comes during a call shows when the call ends, for its full time", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.observe({ mode: "playing", open: open(call) });
    n.push("major", { title: "Hot Crates", sub: "Objective complete", kind: "objective" });
    // Held: the card is queued or hidden, and its clock does not run.
    expect(n.held).toBe(true);
    c.advance(LANES.major.max * 2);
    n.tick();
    n.observe({ mode: "playing", open: open(null) });
    expect(n.held).toBe(false);
    n.tick();
    expect(n.visible("major").map((x) => x.title)).toEqual(["Hot Crates"]);
    c.advance(LANES.major.min);
    n.tick();
    expect(n.visible("major")).toHaveLength(1);
  });
});

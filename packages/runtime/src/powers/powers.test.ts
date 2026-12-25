import { describe, expect, it } from "vitest";
import { Phase, STUFF_LIVE, Stuff, Tile, type Area, type PowerView, type SimEvent, type Site, type StuffLink, type StuffView } from "@gen/spec";
import { LiveGround, looseCells, phaseCells, siteKey } from "./live";
import { areaMarks } from "./marks";
import { MOOD, PowerMood } from "./mood";
import { powerReaction, stuffReaction, type Strokes } from "./reactions";
import { newReading, readCell, smokeAlpha, StuffPlan } from "./stuffPlan";

const W = 12, H = 8;

function room(view: "side" | "top", over: Partial<Area> = {}): Area {
  const tiles = Array.from({ length: W * H }, (_, i) => (i % W === 0 || i % W === W - 1 || i < W || i >= W * (H - 1) ? Tile.Solid : Tile.Empty));
  return { id: "yard", view, w: W, h: H, tiles, materials: [], spawns: [], decor: [], rooms: [], biome: "ruins", lighting: "day", weather: "none", ...over } as unknown as Area;
}

const site = (over: Partial<Site> = {}): Site => ({ id: "gate", kind: "bridge", power: "world_swap", role: "teach", required: true, rect: { x: 3, y: 2, w: 3, h: 4 }, goal: { x: 4, y: 2 }, plan: [], cells: [[4 * W + 4, Tile.Solid, Phase.First], [4 * W + 5, Tile.Hazard, 0]], ...over }) as Site;
const view = (over: Partial<PowerView> = {}): PowerView => ({ name: "Swap", power: "world_swap", use: "toggle", limit: "free", on: false, state: "ready", ready: true, fill: 1, ...over }) as PowerView;

function stuffOf(a: Area, set: (v: Record<string, number[]>) => void, links: StuffLink[] = []): StuffView {
  const n = a.w * a.h, zero = () => new Array<number>(n).fill(0);
  const v = { kind: [...(a.stuff ?? zero())], fire: zero(), charge: zero(), smoke: zero(), level: zero(), amount: zero(), under: zero(), tiles: [...a.tiles], shape: zero(), wires: links.map(() => 0), hung: links.map(() => -1) };
  set(v);
  return { rev: 1, w: a.w, h: a.h, links, ...v } as unknown as StuffView;
}

describe("the ground a power changes", () => {
  it("leaves phase cells out of the fixed ground and puts the solved place back", () => {
    const a = room("top", { sites: [site()] }), live = new LiveGround(a);
    expect(phaseCells(a)).toEqual([{ x: 4, y: 4, tile: Tile.Solid, phase: 1, site: "yard/gate" }]);
    expect([live.tiles[4 * W + 4], live.tiles[4 * W + 5]]).toEqual([Tile.Empty, Tile.Hazard]);
    expect([...looseCells(a, live)].sort()).toEqual([4 * W + 4, 4 * W + 5]);
    expect(live.follow(view())).toEqual([]);
    expect(live.follow(view({ passed: [siteKey(a, site())] }))).toEqual([{ x: 5, y: 4, tile: Tile.Empty }]);
    expect(live.follow(view({ passed: [siteKey(a, site())] }))).toEqual([]);
  });

  it("keeps the posts of places that touch from piling up", () => {
    const one = areaMarks(room("top", { sites: [site()] }), room("top").tiles)[0]!, two = areaMarks(room("top", { sites: [site(), site({ id: "next" })] }), room("top").tiles);
    expect(one.posts.length).toBeGreaterThan(0);
    expect(two[0]!.posts).toEqual(one.posts);
    expect(two[1]!.posts).toEqual([]);
  });
});

describe("the mood of the picture", () => {
  const on: SimEvent = { t: "power", power: "world_swap", state: "on", x: 1, y: 1 };
  const run = (calm: boolean) => {
    const m = new PowerMood(() => calm), rings: number[] = [], waves: number[] = [];
    m.step({ power: view() }, [], 1 / 60);
    m.step({ power: view({ on: true }) }, [on], 1 / 60);
    for (let i = 0; i < 60; i++) {
      rings.push(m.ring);
      waves.push(m.wave);
      m.step({ power: view({ on: true }) }, [], 1 / 60);
    }
    return { m, ring: Math.max(...rings), waves };
  };
  it("sweeps across the picture and settles", () => {
    const { m, ring, waves } = run(false);
    expect(ring).toBeLessThanOrEqual(MOOD.ringMost);
    expect(waves[0]).toBeLessThan(0.4);
    expect(m.strength()).toBeGreaterThan(0.9);
    expect(m.span()[0]).toBe(0);
  });
  it("fades with no sweep, no roll and a faint ring for a player who asked for less motion", () => {
    const { m, ring, waves } = run(true);
    expect(ring).toBeLessThanOrEqual(MOOD.ringCalm);
    expect(Math.min(...waves)).toBeGreaterThan(MOOD.reach);
    expect(m.roll).toBe(0);
    expect(m.strength()).toBeGreaterThan(0.9);
  });
  it("warns before the power runs out, and shows that it cannot be used", () => {
    const m = new PowerMood();
    m.step({ power: view({ limit: "meter", on: true, fill: 0.1 }) }, [], 1 / 60);
    expect(m.warn).toBeGreaterThan(0.5);
    m.step({ power: view({ ready: false }) }, [{ t: "power", power: "world_swap", state: "empty", x: 1, y: 1 }], 1 / 60);
    expect([m.halo.usable, m.halo.jolt > 0]).toEqual([false, true]);
  });
});

describe("what a substance looks like", () => {
  const brush = () => room("side", { stuff: Array.from({ length: W * H }, (_, i) => (i === 3 * W + 3 || i === 3 * W + 4 ? Stuff.Timber : i === 5 * W + 5 ? Stuff.Oil : i === 6 * W + 2 ? Stuff.Metal : 0)) });

  it("shows a cell about to catch, a cell that burns and the neighbour it will reach", () => {
    const a = brush(), v = stuffOf(a, (s) => (s.fire![3 * W + 3] = STUFF_LIVE + 40)), r = newReading();
    expect(readCell(v, 3 * W + 3, r).burning).toBeGreaterThan(0.4);
    expect(readCell(v, 3 * W + 4, r).near).toBe(true);
    const w = stuffOf(a, (s) => (s.fire![3 * W + 4] = STUFF_LIVE / 2));
    expect(readCell(w, 3 * W + 4, r).catching).toBe(0.5);
    expect(readCell(w, 3 * W + 4, r).burning).toBe(0);
  });
  it("says wet, hot, warned and live apart", () => {
    const a = brush(), r = newReading(), v = stuffOf(a, (s) => {
      s.level![3 * W + 3] = 60;
      s.level![6 * W + 2] = 60;
      s.charge![6 * W + 2] = 20;
      s.charge![6 * W + 3] = STUFF_LIVE;
    });
    expect(readCell(v, 3 * W + 3, r).wet).toBe(1);
    expect(readCell(v, 6 * W + 2, r)).toMatchObject({ heat: 1, live: 0 });
    expect(r.warning).toBeGreaterThan(0);
    expect(readCell(v, 6 * W + 3, r).live).toBe(1);
  });
  it("draws burning and gated ground itself, so the fixed ground leaves it out", () => {
    const links: StuffLink[] = [{ kind: "wire", from: [6 * W + 2], cells: [4 * W + 8] }, { kind: "over", cells: [5 * W + 9], tile: Tile.Pit }];
    const base = brush(), tiles = [...base.tiles];
    tiles[3 * W + 3] = tiles[4 * W + 8] = Tile.Solid;
    const a = { ...base, tiles, links }, plan = new StuffPlan(a), ground = plan.ground(a.tiles);
    expect([ground[3 * W + 3], ground[4 * W + 8], ground[5 * W + 9]]).toEqual([Tile.Empty, Tile.Empty, Tile.Pit]);
    const v = stuffOf(a, () => undefined, links);
    expect(plan.look(v, 3 * W + 3)).toMatchObject({ kind: Stuff.Timber, shape: "block" });
    expect(plan.look(v, 4 * W + 8)).toMatchObject({ kind: Stuff.None, shape: "gate" });
    expect(plan.fluid(v, 5 * W + 5)).toBe(0);
  });
  it("thickens smoke until it hides what is behind it", () => {
    expect(smokeAlpha(0)).toBe(0);
    expect(smokeAlpha(60)).toBeGreaterThan(0.6);
  });
});

describe("reactions", () => {
  const counted = () => {
    const n: Record<string, number> = {};
    const s = new Proxy({} as Strokes, { get: (_, k: string) => (...a: number[]) => void (n[k] = (n[k] ?? 0) + (k === "shake" ? a[0]! : 1)) });
    return { n, s };
  };
  it("shows every change of a substance and every state of a power", () => {
    for (const what of ["ignite", "douse", "freeze", "melt", "charge", "socket", "collapse", "smoke"] as const) {
      const { n, s } = counted();
      stuffReaction({ t: "stuff", what, x: 1, y: 1, n: 3 }, s);
      expect(Object.keys(n).length, what).toBeGreaterThan(0);
      expect(n.shake ?? 0, what).toBeLessThan(0.45);
    }
    for (const state of ["on", "use", "off", "empty", "ready", "beat"] as const) {
      const { n, s } = counted();
      powerReaction({ t: "power", power: "recall", state, x: 1, y: 1 }, s);
      expect(Object.keys(n).length, state).toBeGreaterThan(0);
    }
  });
});
